import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { MACHINE_NAME_STORAGE_KEY } from '../operations/operator.models';
import {
  PdvSettingItem,
  PdvSettings,
  SETTINGS_TAG,
  settingKindLabel,
} from './settings.models';
import { SettingsService } from './settings.service';

type PageState = 'loading' | 'ready' | 'forbidden' | 'error';

@Component({
  selector: 'app-settings-page',
  imports: [RouterLink],
  templateUrl: './settings-page.component.html',
  styleUrl: './settings-page.component.scss',
})
export class SettingsPageComponent implements OnInit {
  private readonly service = inject(SettingsService);
  private readonly auth = inject(AuthService);

  protected readonly state = signal<PageState>('loading');
  protected readonly settings = signal<PdvSettings | null>(null);
  protected readonly machineName = signal(readStoredMachineName());
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly activeGroupId = signal<string | null>(null);

  protected readonly canViewSettings = computed(() => this.hasPermission(SETTINGS_TAG));
  protected readonly totalItems = computed(
    () =>
      this.settings()?.groups.reduce((total, group) => total + group.items.length, 0) ?? 0,
  );
  protected readonly definedItems = computed(
    () =>
      this.settings()?.groups.reduce(
        (total, group) => total + group.items.filter((item) => item.isSet).length,
        0,
      ) ?? 0,
  );
  protected readonly missingItems = computed(() => this.totalItems() - this.definedItems());

  ngOnInit(): void {
    if (!this.canViewSettings()) {
      this.state.set('forbidden');
      return;
    }

    this.load();
  }

  protected reload(): void {
    this.errorMessage.set(null);
    this.load();
  }

  protected selectGroup(groupId: string): void {
    this.activeGroupId.set(groupId);
  }

  protected isActiveGroup(groupId: string): boolean {
    return this.activeGroupId() === groupId;
  }

  protected kindLabel(item: PdvSettingItem): string {
    return settingKindLabel(item);
  }

  private load(): void {
    this.state.set('loading');
    this.service.getSettings(this.machineName()).subscribe({
      next: (settings) => {
        this.settings.set(settings);
        const groups = settings.groups;
        if (groups.length > 0 && !groups.some((group) => group.id === this.activeGroupId())) {
          this.activeGroupId.set(groups[0].id);
        }
        this.state.set('ready');
      },
      error: (error: unknown) => {
        this.errorMessage.set(this.describeError(error));
        this.state.set(
          error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
        );
      },
    });
  }

  private describeError(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) {
      return 'Não foi possível carregar as configurações. Tente novamente.';
    }
    if (error.status === 0) {
      return 'Não foi possível conectar à API do PDV.';
    }
    if (error.status === 503) {
      return 'A API do PDV está temporariamente indisponível.';
    }
    return 'Não foi possível carregar as configurações. Tente novamente.';
  }

  private hasPermission(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }
}

function readStoredMachineName(): string {
  try {
    return globalThis.localStorage?.getItem(MACHINE_NAME_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}
