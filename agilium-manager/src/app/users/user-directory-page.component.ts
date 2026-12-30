import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { ProfileSummary } from '../profiles/profile-directory.models';
import { ProfileDirectoryService } from '../profiles/profile-directory.service';
import { UserEditDialogComponent } from './user-edit-dialog.component';
import { UserDirectoryEntry, UserDirectoryFilters } from './user-directory.models';
import { UserDirectoryService } from './user-directory.service';

type DirectoryState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';
type StatusFilter = 'all' | 'active' | 'inactive';

const UPDATE_USER_TAG = 'TAG:1004';
const SET_USER_ACTIVE_TAG = 'TAG:1003';

@Component({
  selector: 'app-user-directory-page',
  imports: [RouterLink, UserEditDialogComponent],
  templateUrl: './user-directory-page.component.html',
  styleUrl: './user-directory-page.component.scss',
})
export class UserDirectoryPageComponent implements OnInit {
  private readonly directory = inject(UserDirectoryService);
  private readonly profilesDirectory = inject(ProfileDirectoryService);
  private readonly auth = inject(AuthService);

  protected readonly users = signal<UserDirectoryEntry[]>([]);
  protected readonly profiles = signal<ProfileSummary[]>([]);
  protected readonly searchText = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly profileIdFilter = signal('');
  protected readonly state = signal<DirectoryState>('loading');
  protected readonly page = signal(1);
  protected readonly pageSize = 20;
  protected readonly totalCount = signal(0);
  protected readonly pageCount = () =>
    Math.max(1, Math.ceil(this.totalCount() / this.pageSize));
  protected readonly editingUser = signal<UserDirectoryEntry | null>(null);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly activeBusyId = signal<string | null>(null);
  protected readonly canUpdate = computed(() => this.hasTag(UPDATE_USER_TAG));
  protected readonly canSetActive = computed(() => this.hasTag(SET_USER_ACTIVE_TAG));
  protected readonly canManage = computed(() => this.canUpdate() || this.canSetActive());

  ngOnInit(): void {
    this.loadProfiles();
    this.loadPage(1);
  }

  protected updateSearch(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.searchText.set(input.value);
    }
  }

  protected updateStatusFilter(event: Event): void {
    const select = event.target;
    if (select instanceof HTMLSelectElement) {
      this.statusFilter.set(select.value as StatusFilter);
      this.loadPage(1);
    }
  }

  protected updateProfileFilter(event: Event): void {
    const select = event.target;
    if (select instanceof HTMLSelectElement) {
      this.profileIdFilter.set(select.value);
      this.loadPage(1);
    }
  }

  protected submitSearch(event: Event): void {
    event.preventDefault();
    this.loadPage(1);
  }

  protected previousPage(): void {
    if (this.page() > 1) {
      this.loadPage(this.page() - 1);
    }
  }

  protected nextPage(): void {
    if (this.page() < this.pageCount()) {
      this.loadPage(this.page() + 1);
    }
  }

  protected retry(): void {
    this.loadPage(this.page());
  }

  protected openEdit(user: UserDirectoryEntry): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.editingUser.set(user);
  }

  protected closeEdit(): void {
    this.editingUser.set(null);
  }

  protected onUserSaved(): void {
    this.editingUser.set(null);
    this.actionMessage.set('Usuário atualizado com sucesso.');
    this.loadPage(this.page());
  }

  protected toggleActive(user: UserDirectoryEntry): void {
    const activating = !user.active;
    const question = activating
      ? 'Deseja reativar o usuário selecionado?'
      : 'Deseja desativar o usuário selecionado?';
    if (!window.confirm(question)) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.activeBusyId.set(user.userId);
    this.directory.setActive(user.userId, activating).subscribe({
      next: () => {
        this.activeBusyId.set(null);
        this.actionMessage.set(
          activating ? 'Usuário reativado com sucesso.' : 'Usuário desativado com sucesso.',
        );
        const targetPage =
          this.users().length === 1 && this.page() > 1 ? this.page() - 1 : this.page();
        this.loadPage(targetPage);
      },
      error: (error: unknown) => {
        this.activeBusyId.set(null);
        this.actionError.set(this.activeErrorMessage(error, activating));
      },
    });
  }

  private activeErrorMessage(error: unknown, activating: boolean): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 403) {
        return 'Sem permissão para alterar a situação do usuário.';
      }
      if (error.status === 404) {
        return 'Usuário não encontrado.';
      }
    }

    return activating
      ? 'Não foi possível reativar o usuário. Tente novamente.'
      : 'Não foi possível desativar o usuário. Tente novamente.';
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }

  private currentFilters(): UserDirectoryFilters {
    const status = this.statusFilter();
    return {
      active: status === 'all' ? undefined : status === 'active',
      profileId: this.profileIdFilter() || undefined,
    };
  }

  private loadProfiles(): void {
    this.profilesDirectory.list().subscribe({
      next: (profiles) => this.profiles.set(profiles),
      error: () => this.profiles.set([]),
    });
  }

  private loadPage(page: number): void {
    this.state.set('loading');
    this.directory
      .getPage(this.searchText(), page, this.pageSize, this.currentFilters())
      .subscribe({
        next: (result) => {
          this.users.set(result.items);
          this.page.set(result.page);
          this.totalCount.set(result.totalCount);
          this.state.set(result.items.length === 0 ? 'empty' : 'ready');
        },
        error: (error: unknown) => {
          this.users.set([]);
          this.state.set(
            error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
          );
        },
      });
  }
}
