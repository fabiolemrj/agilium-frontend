import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { ABOUT_VIEW_TAG, AboutInfo, formatBuildDate } from './about.models';
import { AboutService } from './about.service';

type PageState = 'loading' | 'ready' | 'forbidden' | 'error';

@Component({
  selector: 'app-about-page',
  imports: [RouterLink],
  templateUrl: './about-page.component.html',
  styleUrls: ['../shared/directory-page.scss', './about-page.component.scss'],
})
export class AboutPageComponent implements OnInit {
  private readonly service = inject(AboutService);
  private readonly auth = inject(AuthService);

  protected readonly state = signal<PageState>('loading');
  protected readonly info = signal<AboutInfo | null>(null);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly canView = computed(() => this.hasPermission(ABOUT_VIEW_TAG));

  ngOnInit(): void {
    if (!this.canView()) {
      this.state.set('forbidden');
      return;
    }

    this.load();
  }

  protected reload(): void {
    this.errorMessage.set(null);
    this.load();
  }

  protected buildDate(): string {
    return formatBuildDate(this.info()?.buildDateUtc ?? null);
  }

  protected licenseLabel(): string {
    return this.info()?.license.registered ? 'Licença registrada' : 'Sem licença registrada';
  }

  private load(): void {
    this.state.set('loading');
    this.service.get().subscribe({
      next: (info) => {
        this.info.set(info);
        this.state.set('ready');
      },
      error: (error: unknown) => {
        this.errorMessage.set(
          this.describeError(error, 'Não foi possível carregar as informações do sistema.'),
        );
        this.state.set(
          error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
        );
      },
    });
  }

  private describeError(error: unknown, fallback: string): string {
    if (!(error instanceof HttpErrorResponse)) {
      return fallback;
    }

    if (error.status === 0) {
      return 'Não foi possível conectar à API do Manager.';
    }

    if (error.status === 503) {
      return 'A API do Manager está temporariamente indisponível.';
    }

    return fallback;
  }

  private hasPermission(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }
}
