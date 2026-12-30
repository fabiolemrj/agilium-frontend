import { HttpErrorResponse } from '@angular/common/http';
import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { AuthService } from '../auth.service';
import { PurchaseFormDialogComponent } from './purchase-form-dialog.component';
import { PurchaseNFeImportDialogComponent } from './purchase-nfe-import-dialog.component';
import { PurchaseRecordsDialogComponent } from './purchase-records-dialog.component';
import {
  PURCHASE_STATUS_CANCELLED,
  PURCHASE_STATUS_OPEN,
  PURCHASE_STATUS_REALIZED,
  PurchaseListItem,
  purchaseDocumentTypeLabel,
  purchaseStatusLabel,
} from './purchase-directory.models';
import { PurchaseDirectoryService } from './purchase-directory.service';

type DirectoryState = 'loading' | 'ready' | 'empty' | 'forbidden' | 'error';
type StatusFilter = 'all' | '1' | '2' | '3';
type PurchaseAction = 'efetivar' | 'cancelar' | 'produtos';

const CREATE_PURCHASE_TAG = 'TAG:2067';
const UPDATE_PURCHASE_TAG = 'TAG:2070';
const CANCEL_PURCHASE_TAG = 'TAG:2068';
const REALIZE_PURCHASE_TAG = 'TAG:2072';
const MENU_WIDTH = 252;
const MENU_HEIGHT = 116;

interface PurchaseActionsMenu {
  purchase: PurchaseListItem;
  top: number;
  left: number;
}

@Component({
  selector: 'app-purchases-page',
  imports: [
    RouterLink,
    PurchaseFormDialogComponent,
    PurchaseNFeImportDialogComponent,
    PurchaseRecordsDialogComponent,
  ],
  templateUrl: './purchases-page.component.html',
  styleUrls: ['../shared/directory-page.scss', './purchases-page.component.scss'],
})
export class PurchasesPageComponent implements OnInit {
  private readonly directory = inject(PurchaseDirectoryService);
  private readonly auth = inject(AuthService);

  protected readonly purchases = signal<PurchaseListItem[]>([]);
  protected readonly searchText = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly state = signal<DirectoryState>('loading');
  protected readonly page = signal(1);
  protected readonly pageSize = 20;
  protected readonly totalCount = signal(0);
  protected readonly pageCount = () => Math.max(1, Math.ceil(this.totalCount() / this.pageSize));
  protected readonly formTarget = signal<{ purchaseId: string | null } | null>(null);
  protected readonly recordsTarget = signal<{ purchaseId: string; label: string } | null>(null);
  protected readonly importOpen = signal(false);
  protected readonly actionsMenu = signal<PurchaseActionsMenu | null>(null);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly busyId = signal<string | null>(null);
  protected readonly canCreate = computed(() => this.hasTag(CREATE_PURCHASE_TAG));
  protected readonly canUpdate = computed(() => this.hasTag(UPDATE_PURCHASE_TAG));
  protected readonly canCancel = computed(() => this.hasTag(CANCEL_PURCHASE_TAG));
  protected readonly canRealize = computed(() => this.hasTag(REALIZE_PURCHASE_TAG));
  protected readonly canManage = computed(
    () => this.canUpdate() || this.canCancel() || this.canRealize(),
  );

  protected readonly statusLabel = purchaseStatusLabel;
  protected readonly documentTypeLabel = purchaseDocumentTypeLabel;
  protected readonly openStatus = PURCHASE_STATUS_OPEN;
  protected readonly realizedStatus = PURCHASE_STATUS_REALIZED;
  protected readonly cancelledStatus = PURCHASE_STATUS_CANCELLED;

  ngOnInit(): void {
    this.loadPage(1);
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    if (this.actionsMenu() === null) {
      return;
    }

    const target = event.target;
    if (
      target instanceof Element
      && (target.closest('[data-actions-menu]') || target.closest('[data-purchase-actions-trigger]'))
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
    this.formTarget.set({ purchaseId: null });
  }

  protected openEdit(row: PurchaseListItem): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.formTarget.set({ purchaseId: row.purchaseId });
  }

  protected closeForm(): void {
    this.formTarget.set(null);
  }

  protected openRecords(row: PurchaseListItem): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.actionsMenu.set(null);
    this.recordsTarget.set({
      purchaseId: row.purchaseId,
      label: `${row.code} — ${row.supplierName ?? 'compra'}`,
    });
  }

  protected closeRecords(): void {
    this.recordsTarget.set(null);
  }

  protected openImport(): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.importOpen.set(true);
  }

  protected closeImport(): void {
    this.importOpen.set(false);
  }

  protected onNFeImported(): void {
    this.importOpen.set(false);
    this.actionMessage.set('Compra importada com sucesso.');
    this.loadPage(1);
  }

  protected onPurchaseSaved(created: boolean): void {
    this.formTarget.set(null);
    this.actionMessage.set(
      created ? 'Compra incluída com sucesso.' : 'Compra atualizada com sucesso.',
    );
    this.loadPage(created ? 1 : this.page());
  }

  protected canEdit(row: PurchaseListItem): boolean {
    return row.status === PURCHASE_STATUS_OPEN && !row.imported && this.canUpdate();
  }

  protected canRealizeRow(row: PurchaseListItem): boolean {
    return row.status === PURCHASE_STATUS_OPEN && this.canRealize();
  }

  protected canRegisterProducts(row: PurchaseListItem): boolean {
    return (
      row.status === PURCHASE_STATUS_OPEN && row.pendingItemsCount > 0 && this.canUpdate()
    );
  }

  protected canCancelRow(row: PurchaseListItem): boolean {
    return (
      (row.status === PURCHASE_STATUS_OPEN || row.status === PURCHASE_STATUS_REALIZED) &&
      this.canCancel()
    );
  }

  protected hasMenuActions(row: PurchaseListItem): boolean {
    return this.canRealizeRow(row) || this.canRegisterProducts(row);
  }

  protected toggleActions(row: PurchaseListItem, event: MouseEvent): void {
    if (this.actionsMenu()?.purchase.purchaseId === row.purchaseId) {
      this.actionsMenu.set(null);
      return;
    }

    const trigger = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    const rect = trigger?.getBoundingClientRect();
    const viewportHeight = typeof window === 'undefined' ? 0 : window.innerHeight;
    const fitsBelow = !rect || rect.bottom + 4 + MENU_HEIGHT <= viewportHeight;
    this.actionsMenu.set({
      purchase: row,
      top: rect ? (fitsBelow ? rect.bottom + 4 : Math.max(8, rect.top - MENU_HEIGHT - 4)) : 0,
      left: Math.max(8, (rect?.right ?? MENU_WIDTH) - MENU_WIDTH),
    });
  }

  protected realize(row: PurchaseListItem): void {
    this.actionsMenu.set(null);
    if (
      !window.confirm(
        `Confirma a efetivação da compra ${row.code}? A entrada em estoque e a atualização de custos serão realizadas.`,
      )
    ) {
      return;
    }

    this.runAction(
      row,
      'efetivar',
      this.directory.realize(row.purchaseId),
      'Compra efetivada com sucesso.',
    );
  }

  protected registerPendingProducts(row: PurchaseListItem): void {
    this.actionsMenu.set(null);
    if (
      !window.confirm(
        `Cadastrar automaticamente ${row.pendingItemsCount} produto(s) pendente(s) da compra ${row.code}?`,
      )
    ) {
      return;
    }

    this.actionError.set(null);
    this.actionMessage.set(null);
    this.busyId.set(row.purchaseId);
    this.directory.registerPendingProducts(row.purchaseId).subscribe({
      next: (result) => {
        this.busyId.set(null);
        this.actionMessage.set(
          `${result.linkedItems} produto(s) pendente(s) cadastrado(s) na compra ${row.code}.`,
        );
        this.loadPage(this.page());
      },
      error: (error: unknown) => {
        this.busyId.set(null);
        this.actionError.set(this.actionErrorMessage(error, 'produtos'));
      },
    });
  }

  protected cancelPurchase(row: PurchaseListItem): void {
    const warning =
      row.status === PURCHASE_STATUS_REALIZED
        ? `Confirma o cancelamento da compra ${row.code}? A entrada em estoque realizada pela efetivação será estornada.`
        : `Confirma o cancelamento da compra ${row.code}?`;
    if (!window.confirm(warning)) {
      return;
    }

    this.runAction(
      row,
      'cancelar',
      this.directory.cancel(row.purchaseId),
      'Compra cancelada com sucesso.',
    );
  }

  protected formatPrice(value: number): string {
    return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  protected formatDate(value: string | null): string {
    if (!value) {
      return '—';
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleDateString('pt-BR');
  }

  protected shiftLabel(row: PurchaseListItem): string {
    const date = row.shiftDate ? this.formatDate(row.shiftDate) : '—';
    const number = row.shiftNumber ?? '—';
    return `${date} · Nº ${number}`;
  }

  protected invoiceLabel(row: PurchaseListItem): string {
    const number = row.invoiceNumber ?? '—';
    const serie = row.invoiceSerie ?? '—';
    return `Nº ${number} · Série ${serie}`;
  }

  private runAction(
    row: PurchaseListItem,
    action: PurchaseAction,
    request$: Observable<unknown>,
    successMessage: string,
  ): void {
    this.actionError.set(null);
    this.actionMessage.set(null);
    this.busyId.set(row.purchaseId);
    request$.subscribe({
      next: () => {
        this.busyId.set(null);
        this.actionMessage.set(successMessage);
        this.loadPage(this.page());
      },
      error: (error: unknown) => {
        this.busyId.set(null);
        this.actionError.set(this.actionErrorMessage(error, action));
      },
    });
  }

  private actionErrorMessage(error: unknown, action: PurchaseAction): string {
    const verbs: Record<PurchaseAction, string> = {
      efetivar: 'efetivar',
      cancelar: 'cancelar',
      produtos: 'cadastrar os produtos pendentes da',
    };

    if (error instanceof HttpErrorResponse) {
      const body = error.error as
        | { error?: string; errors?: Record<string, string[]> }
        | null;
      const code = body?.error;
      if (error.status === 403) {
        return `Sem permissão para ${verbs[action]} compra.`;
      }

      if (error.status === 404) {
        return 'Compra não encontrada.';
      }

      if (error.status === 409) {
        if (code === 'PURCHASE_NOT_OPEN') {
          return action === 'produtos'
            ? 'Somente compras com status ABERTA permitem cadastrar produtos pendentes.'
            : 'Somente compras com status ABERTA podem ser efetivadas.';
        }

        if (code === 'PURCHASE_NOT_CANCELLABLE') {
          return 'Somente compras com status ABERTA ou EFETIVADA podem ser canceladas.';
        }

        if (code === 'PURCHASE_WITHOUT_ITEMS') {
          return 'Não foi possível efetivar: a compra não possui itens.';
        }

        if (code === 'PURCHASE_ITEM_WITHOUT_PRODUCT') {
          return 'Não foi possível efetivar: existem itens sem produto vinculado. Use "Cadastrar produtos pendentes" antes de efetivar.';
        }

        if (code === 'PURCHASE_PRODUCT_NOT_ACTIVE') {
          return 'Não foi possível efetivar: existe produto inativo nos itens da compra.';
        }

        if (code === 'PURCHASE_HAS_ACCOUNTING_ENTRY') {
          return 'Não foi possível cancelar: a compra efetivada possui lançamento contábil vinculado.';
        }
      }

      if (error.status === 400 && body?.errors?.['items']) {
        return 'Não foi possível efetivar: verifique os produtos, estoques e quantidades dos itens.';
      }

      if (error.status === 400 && body?.errors?.['value']) {
        return `Não foi possível ${verbs[action]} a compra: um valor informado excede o tamanho permitido.`;
      }

      if (error.status === 503) {
        return `Não foi possível ${verbs[action]} a compra: serviço indisponível no momento.`;
      }
    }

    return `Não foi possível ${verbs[action]} a compra. Tente novamente.`;
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }

  private loadPage(page: number): void {
    this.state.set('loading');
    const status = this.statusFilter();
    this.directory
      .getPage(this.searchText(), page, this.pageSize, {
        status: status === 'all' ? undefined : Number(status),
      })
      .subscribe({
        next: (result) => {
          this.purchases.set(result.items);
          this.page.set(result.page);
          this.totalCount.set(result.totalCount);
          this.state.set(result.items.length === 0 ? 'empty' : 'ready');
        },
        error: (error: unknown) => {
          this.purchases.set([]);
          this.state.set(
            error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
          );
        },
      });
  }
}
