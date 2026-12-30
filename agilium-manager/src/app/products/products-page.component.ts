import { HttpErrorResponse } from '@angular/common/http';
import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { ProductBarcodesDialogComponent } from './product-barcodes-dialog.component';
import { ProductFormDialogComponent } from './product-form-dialog.component';
import { ProductPhotosDialogComponent } from './product-photos-dialog.component';
import {
  ProductRecordKind,
  ProductRecordsDialogComponent,
} from './product-records-dialog.component';
import {
  ProductListItem,
  productClassificationLabel,
  productStatusLabel,
  productTypeLabel,
} from './product-directory.models';
import { ProductDirectoryService } from './product-directory.service';

type DirectoryState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';
type StatusFilter = 'all' | '0' | '1' | '2';

const CREATE_PRODUCT_TAG = 'TAG:2057';
const UPDATE_PRODUCT_TAG = 'TAG:2059';
const DELETE_PRODUCT_TAG = 'TAG:2058';

@Component({
  selector: 'app-products-page',
  imports: [
    RouterLink,
    ProductFormDialogComponent,
    ProductBarcodesDialogComponent,
    ProductPhotosDialogComponent,
    ProductRecordsDialogComponent,
  ],
  templateUrl: './products-page.component.html',
  styleUrls: ['../shared/directory-page.scss', './products-page.component.scss'],
})
export class ProductsPageComponent implements OnInit {
  private readonly directory = inject(ProductDirectoryService);
  private readonly auth = inject(AuthService);

  protected readonly products = signal<ProductListItem[]>([]);
  protected readonly searchText = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly state = signal<DirectoryState>('loading');
  protected readonly page = signal(1);
  protected readonly pageSize = 20;
  protected readonly totalCount = signal(0);
  protected readonly pageCount = () => Math.max(1, Math.ceil(this.totalCount() / this.pageSize));
  protected readonly formTarget = signal<{ productId: string | null } | null>(null);
  protected readonly sublistTarget = signal<{
    kind: 'barcodes' | 'photos' | ProductRecordKind;
    productId: string;
    label: string;
    price: number;
  } | null>(null);
  protected readonly actionsMenu = signal<{
    product: ProductListItem;
    top: number;
    left: number;
  } | null>(null);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly deletingId = signal<string | null>(null);
  protected readonly canCreate = computed(() => this.hasTag(CREATE_PRODUCT_TAG));
  protected readonly canUpdate = computed(() => this.hasTag(UPDATE_PRODUCT_TAG));
  protected readonly canDelete = computed(() => this.hasTag(DELETE_PRODUCT_TAG));
  protected readonly canManage = computed(() => this.canUpdate() || this.canDelete());

  protected readonly classificationLabel = productClassificationLabel;
  protected readonly typeLabel = productTypeLabel;
  protected readonly statusLabel = productStatusLabel;

  ngOnInit(): void {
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

  protected formatPrice(value: number): string {
    return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  protected openCreate(): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formTarget.set({ productId: null });
  }

  protected openEdit(product: ProductListItem): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formTarget.set({ productId: product.productId });
  }

  protected closeForm(): void {
    this.formTarget.set(null);
  }

  protected openSublist(
    kind: 'barcodes' | 'photos' | ProductRecordKind,
    product: ProductListItem,
  ): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.sublistTarget.set({
      kind,
      productId: product.productId,
      label: `${product.code} — ${product.name}`,
      price: product.price,
    });
  }

  protected closeSublist(): void {
    this.sublistTarget.set(null);
  }

  protected toggleActions(product: ProductListItem, event: MouseEvent): void {
    if (this.actionsMenu()?.product.productId === product.productId) {
      this.actionsMenu.set(null);
      return;
    }

    const trigger = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    const rect = trigger?.getBoundingClientRect();
    const menuWidth = 232;
    const menuHeight = 240;
    const viewportHeight = typeof window === 'undefined' ? 0 : window.innerHeight;
    const fitsBelow = !rect || rect.bottom + 4 + menuHeight <= viewportHeight;
    this.actionsMenu.set({
      product,
      top: rect ? (fitsBelow ? rect.bottom + 4 : Math.max(8, rect.top - menuHeight - 4)) : 0,
      left: Math.max(8, (rect?.right ?? menuWidth) - menuWidth),
    });
  }

  protected openSublistFromMenu(
    kind: 'barcodes' | 'photos' | ProductRecordKind,
    product: ProductListItem,
  ): void {
    this.actionsMenu.set(null);
    this.openSublist(kind, product);
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    if (this.actionsMenu() === null) {
      return;
    }

    const target = event.target;
    if (
      target instanceof Element
      && (target.closest('[data-actions-menu]') || target.closest('[data-actions-trigger]'))
    ) {
      return;
    }

    this.actionsMenu.set(null);
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.actionsMenu.set(null);
  }

  @HostListener('window:scroll')
  @HostListener('window:resize')
  protected onViewportChange(): void {
    this.actionsMenu.set(null);
  }

  protected onProductSaved(created: boolean): void {
    this.formTarget.set(null);
    this.actionMessage.set(
      created ? 'Produto incluído com sucesso.' : 'Produto atualizado com sucesso.',
    );
    this.loadPage(created ? 1 : this.page());
  }

  protected deleteProduct(product: ProductListItem): void {
    const question = `Deseja excluir o produto ${product.code} — ${product.name}?`;
    if (!window.confirm(question)) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.deletingId.set(product.productId);
    this.directory.delete(product.productId).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.actionMessage.set('Produto excluído com sucesso.');
        const targetPage =
          this.products().length === 1 && this.page() > 1 ? this.page() - 1 : this.page();
        this.loadPage(targetPage);
      },
      error: (error: unknown) => {
        this.deletingId.set(null);
        this.actionError.set(this.deleteErrorMessage(error));
      },
    });
  }

  private deleteErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const code = (error.error as { error?: string } | null)?.error;
      if (error.status === 403) {
        return 'Sem permissão para excluir produtos.';
      }

      if (error.status === 404) {
        return 'Produto não encontrado.';
      }

      if (error.status === 409 && code === 'PRODUCT_IN_USE') {
        return 'Não é possível excluir: o produto possui vínculos (estoque, composição ou movimentos).';
      }
    }

    return 'Não foi possível excluir o produto. Tente novamente.';
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }

  private loadPage(page: number): void {
    this.actionsMenu.set(null);
    this.state.set('loading');
    const status = this.statusFilter();
    this.directory
      .getPage(this.searchText(), page, this.pageSize, {
        status: status === 'all' ? undefined : Number(status),
      })
      .subscribe({
        next: (result) => {
          this.products.set(result.items);
          this.page.set(result.page);
          this.totalCount.set(result.totalCount);
          this.state.set(result.items.length === 0 ? 'empty' : 'ready');
        },
        error: (error: unknown) => {
          this.products.set([]);
          this.state.set(
            error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
          );
        },
      });
  }
}
