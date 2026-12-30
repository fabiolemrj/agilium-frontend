import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { ProductClassificationFormDialogComponent } from './product-classification-form-dialog.component';
import {
  ProductClassificationConfig,
  ProductClassificationItem,
  ProductClassificationKind,
  productClassificationConfig,
  productClassificationStatusLabel,
} from './product-classification.models';
import { ProductClassificationService } from './product-classification.service';

type DirectoryState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';
type StatusFilter = 'all' | '0' | '1';

@Component({
  selector: 'app-product-classification-page',
  imports: [RouterLink, ProductClassificationFormDialogComponent],
  templateUrl: './product-classification-page.component.html',
  styleUrls: ['../shared/directory-page.scss', './product-classification-page.component.scss'],
})
export class ProductClassificationPageComponent implements OnInit {
  private readonly directory = inject(ProductClassificationService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);

  protected readonly kind = signal<ProductClassificationKind>('departments');
  protected readonly config = computed<ProductClassificationConfig>(() =>
    productClassificationConfig(this.kind()),
  );
  protected readonly items = signal<ProductClassificationItem[]>([]);
  protected readonly searchText = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly state = signal<DirectoryState>('loading');
  protected readonly page = signal(1);
  protected readonly pageSize = 20;
  protected readonly totalCount = signal(0);
  protected readonly pageCount = () => Math.max(1, Math.ceil(this.totalCount() / this.pageSize));
  protected readonly formTarget = signal<{ itemId: string | null } | null>(null);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly deletingId = signal<string | null>(null);
  protected readonly canCreate = computed(() => this.hasTag(this.config().createTag));
  protected readonly canUpdate = computed(() => this.hasTag(this.config().updateTag));
  protected readonly canDelete = computed(() => this.hasTag(this.config().deleteTag));
  protected readonly canManage = computed(() => this.canUpdate() || this.canDelete());

  protected readonly statusLabel = productClassificationStatusLabel;

  ngOnInit(): void {
    const kind = this.route.snapshot.data['kind'];
    this.kind.set(kind === 'brands' ? 'brands' : 'departments');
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

  protected openCreate(): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formTarget.set({ itemId: null });
  }

  protected openEdit(item: ProductClassificationItem): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formTarget.set({ itemId: item.id });
  }

  protected closeForm(): void {
    this.formTarget.set(null);
  }

  protected onItemSaved(created: boolean): void {
    const config = this.config();
    this.formTarget.set(null);
    this.actionMessage.set(
      created
        ? `${this.capitalize(config.singular)} incluído(a) com sucesso.`
        : `${this.capitalize(config.singular)} atualizado(a) com sucesso.`,
    );
    this.loadPage(created ? 1 : this.page());
  }

  protected deleteItem(item: ProductClassificationItem): void {
    const config = this.config();
    const question = `Deseja excluir ${config.singular} ${item.code} — ${item.name}?`;
    if (!window.confirm(question)) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.deletingId.set(item.id);
    this.directory.delete(this.kind(), item.id).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.actionMessage.set(`${this.capitalize(config.singular)} excluído(a) com sucesso.`);
        const targetPage =
          this.items().length === 1 && this.page() > 1 ? this.page() - 1 : this.page();
        this.loadPage(targetPage);
      },
      error: (error: unknown) => {
        this.deletingId.set(null);
        this.actionError.set(this.deleteErrorMessage(error));
      },
    });
  }

  private deleteErrorMessage(error: unknown): string {
    const config = this.config();
    if (error instanceof HttpErrorResponse) {
      const code = (error.error as { error?: string } | null)?.error;
      if (error.status === 403) {
        return `Sem permissão para excluir ${config.plural}.`;
      }

      if (error.status === 404) {
        return `${this.capitalize(config.singular)} não encontrado(a).`;
      }

      if (error.status === 409 && code === config.inUseError) {
        return config.inUseMessage;
      }
    }

    return `Não foi possível excluir ${config.singular}. Tente novamente.`;
  }

  private capitalize(text: string): string {
    return text.length === 0 ? text : text[0].toUpperCase() + text.slice(1);
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }

  private loadPage(page: number): void {
    this.state.set('loading');
    const status = this.statusFilter();
    this.directory
      .getPage(
        this.kind(),
        this.searchText(),
        page,
        this.pageSize,
        status === 'all' ? undefined : Number(status),
      )
      .subscribe({
        next: (result) => {
          this.items.set(result.items);
          this.page.set(result.page);
          this.totalCount.set(result.totalCount);
          this.state.set(result.items.length === 0 ? 'empty' : 'ready');
        },
        error: (error: unknown) => {
          this.items.set([]);
          this.state.set(
            error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
          );
        },
      });
  }
}
