import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import {
  HELP_SEARCH_MAX_LENGTH,
  HELP_VIEW_TAG,
  HelpArticle,
  HelpArticleSummary,
  helpKeywords,
} from './help.models';
import { HelpService } from './help.service';

type PageState = 'loading' | 'ready' | 'forbidden' | 'error';

@Component({
  selector: 'app-help-page',
  imports: [RouterLink],
  templateUrl: './help-page.component.html',
  styleUrls: ['../shared/directory-page.scss', './help-page.component.scss'],
})
export class HelpPageComponent implements OnInit {
  private readonly service = inject(HelpService);
  private readonly auth = inject(AuthService);

  protected readonly state = signal<PageState>('loading');
  protected readonly searchText = signal('');
  protected readonly appliedSearch = signal('');
  protected readonly articles = signal<HelpArticleSummary[]>([]);
  protected readonly selectedId = signal<number | null>(null);
  protected readonly article = signal<HelpArticle | null>(null);
  protected readonly articleLoading = signal(false);
  protected readonly articleError = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly maxSearchLength = HELP_SEARCH_MAX_LENGTH;
  protected readonly canView = computed(() => this.hasPermission(HELP_VIEW_TAG));
  protected readonly hasArticles = computed(() => this.articles().length > 0);

  ngOnInit(): void {
    if (!this.canView()) {
      this.state.set('forbidden');
      return;
    }

    this.loadList();
  }

  protected updateSearch(event: Event): void {
    this.searchText.set((event.target as HTMLInputElement | null)?.value ?? '');
  }

  protected submitSearch(event?: Event): void {
    event?.preventDefault();
    this.appliedSearch.set(this.searchText().trim());
    this.selectedId.set(null);
    this.article.set(null);
    this.articleError.set(null);
    this.errorMessage.set(null);
    this.loadList();
  }

  protected clearSearch(): void {
    this.searchText.set('');
    this.appliedSearch.set('');
    this.selectedId.set(null);
    this.article.set(null);
    this.articleError.set(null);
    this.errorMessage.set(null);
    this.loadList();
  }

  protected reload(): void {
    this.errorMessage.set(null);
    this.loadList();
  }

  protected selectArticle(id: number): void {
    this.selectedId.set(id);
    this.article.set(null);
    this.articleError.set(null);
    this.articleLoading.set(true);
    this.service.get(id).subscribe({
      next: (article) => {
        this.article.set(article);
        this.articleLoading.set(false);
      },
      error: (error: unknown) => {
        this.articleError.set(
          this.describeError(error, 'Não foi possível carregar o artigo de ajuda.'),
        );
        this.articleLoading.set(false);
      },
    });
  }

  protected keywords(summary: HelpArticleSummary): string[] {
    return helpKeywords(summary.keywords);
  }

  protected articleKeywords(): string[] {
    return helpKeywords(this.article()?.keywords ?? null);
  }

  private loadList(): void {
    this.state.set('loading');
    this.service.list(this.appliedSearch()).subscribe({
      next: (articles) => {
        this.articles.set(articles);
        this.state.set('ready');
        if (articles.length > 0 && this.selectedId() === null) {
          this.selectArticle(articles[0].id);
        }
      },
      error: (error: unknown) => {
        this.errorMessage.set(
          this.describeError(error, 'Não foi possível carregar a ajuda. Tente novamente.'),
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
