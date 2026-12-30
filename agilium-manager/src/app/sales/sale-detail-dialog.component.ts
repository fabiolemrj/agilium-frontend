import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  ElementRef,
  HostListener,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { AuthService } from '../auth.service';
import {
  SALE_ITEM_PAGE_SIZE,
  SALE_RECEIPT_TAG,
  SALE_STATUS_ACTIVE,
  SaleDetail,
  SaleFiscalInfo,
  SaleItem,
  SalePayment,
  saleDocumentTypeLabel,
  saleEmissionLabel,
  saleFiscalStatusLabel,
  saleItemStatusLabel,
  saleOriginLabel,
  saleRegisterStatusLabel,
  saleStatusLabel,
} from './sale.models';
import { SaleService } from './sale.service';

type DialogState = 'loading' | 'ready' | 'empty' | 'error' | 'forbidden';
type DetailTab = 'items' | 'payments' | 'fiscal' | 'receipt';

interface ItemPageState {
  items: SaleItem[];
  state: DialogState;
  page: number;
  totalCount: number;
}

const initialItemPage: ItemPageState = { items: [], state: 'loading', page: 1, totalCount: 0 };

@Component({
  selector: 'app-sale-detail-dialog',
  templateUrl: './sale-detail-dialog.component.html',
  styleUrls: ['../shared/form-dialog.scss', './sale-detail-dialog.component.scss'],
})
export class SaleDetailDialogComponent implements OnInit {
  private readonly service = inject(SaleService);
  private readonly auth = inject(AuthService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');
  private readonly loaded = new Set<DetailTab>(['items']);

  readonly saleId = input.required<string>();
  readonly saleLabel = input<string>('');
  readonly cancelled = output<void>();

  protected readonly itemPageSize = SALE_ITEM_PAGE_SIZE;
  protected readonly activeTab = signal<DetailTab>('items');
  protected readonly detail = signal<SaleDetail | null>(null);
  protected readonly detailState = signal<DialogState>('loading');
  protected readonly itemPage = signal<ItemPageState>(initialItemPage);
  protected readonly itemsSearch = signal('');
  protected readonly payments = signal<SalePayment[]>([]);
  protected readonly paymentsState = signal<DialogState>('loading');
  protected readonly fiscal = signal<SaleFiscalInfo | null>(null);
  protected readonly fiscalState = signal<DialogState>('loading');
  protected readonly receipt = signal<string | null>(null);
  protected readonly receiptState = signal<DialogState>('loading');

  protected readonly canViewReceipt = computed(() => this.hasTag(SALE_RECEIPT_TAG));
  protected readonly visibleTabs = computed<readonly { key: DetailTab; label: string }[]>(() => {
    const tabs: { key: DetailTab; label: string }[] = [
      { key: 'items', label: 'Itens da venda' },
      { key: 'payments', label: 'Pagamentos' },
      { key: 'fiscal', label: 'Fiscal' },
    ];
    if (this.canViewReceipt()) {
      tabs.push({ key: 'receipt', label: 'Espelho' });
    }

    return tabs;
  });

  protected readonly activeStatus = SALE_STATUS_ACTIVE;
  protected readonly statusLabel = saleStatusLabel;
  protected readonly emissionLabel = saleEmissionLabel;
  protected readonly documentTypeLabel = saleDocumentTypeLabel;
  protected readonly registerStatusLabel = saleRegisterStatusLabel;
  protected readonly itemStatusLabel = saleItemStatusLabel;
  protected readonly originLabel = saleOriginLabel;
  protected readonly fiscalStatusLabel = saleFiscalStatusLabel;

  ngOnInit(): void {
    this.loadDetail();
    this.loadItems(1);
    queueMicrotask(() => this.dialog()?.nativeElement.focus());
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.cancel();
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.cancel();
    }
  }

  protected cancel(): void {
    this.cancelled.emit();
  }

  protected selectTab(tab: DetailTab): void {
    this.activeTab.set(tab);
    if (this.loaded.has(tab)) {
      return;
    }

    this.loaded.add(tab);
    if (tab === 'payments') {
      this.loadPayments();
    } else if (tab === 'fiscal') {
      this.loadFiscal();
    } else if (tab === 'receipt') {
      this.loadReceipt();
    }
  }

  protected updateItemsSearch(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.itemsSearch.set(input.value);
    }
  }

  protected submitItemsSearch(event: Event): void {
    event.preventDefault();
    this.loadItems(1);
  }

  protected previousPage(): void {
    if (this.itemPage().page > 1) {
      this.loadItems(this.itemPage().page - 1);
    }
  }

  protected nextPage(): void {
    const page = this.itemPage();
    if (page.page < this.pageCount()) {
      this.loadItems(page.page + 1);
    }
  }

  protected pageCount(): number {
    return Math.max(1, Math.ceil(this.itemPage().totalCount / this.itemPageSize));
  }

  protected retryItems(): void {
    this.loadItems(this.itemPage().page);
  }

  protected retryDetail(): void {
    this.loadDetail();
  }

  protected formatDateTime(value: string | null): string {
    if (!value) {
      return '—';
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleString('pt-BR');
  }

  protected formatPrice(value: number | null): string {
    if (value === null) {
      return '—';
    }

    return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  protected formatQuantity(value: number): string {
    return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 3 });
  }

  private loadDetail(): void {
    this.detailState.set('loading');
    this.service.getById(this.saleId()).subscribe({
      next: (detail) => {
        this.detail.set(detail);
        this.detailState.set('ready');
      },
      error: (error: unknown) => {
        this.detailState.set(
          error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
        );
      },
    });
  }

  private loadItems(page: number): void {
    this.itemPage.update((current) => ({ ...current, state: 'loading', page }));
    this.service
      .getItems(this.saleId(), this.itemsSearch(), page, this.itemPageSize)
      .subscribe({
        next: (result) => {
          this.itemPage.set({
            items: result.items,
            page: result.page,
            totalCount: result.totalCount,
            state: result.items.length === 0 ? 'empty' : 'ready',
          });
        },
        error: (error: unknown) => {
          this.itemPage.update((current) => ({ ...current, state: this.failState(error) }));
        },
      });
  }

  private loadPayments(): void {
    this.paymentsState.set('loading');
    this.service.getPayments(this.saleId()).subscribe({
      next: (payments) => {
        this.payments.set(payments);
        this.paymentsState.set(payments.length === 0 ? 'empty' : 'ready');
      },
      error: (error: unknown) => this.paymentsState.set(this.failState(error)),
    });
  }

  private loadFiscal(): void {
    this.fiscalState.set('loading');
    this.service.getFiscal(this.saleId()).subscribe({
      next: (fiscal) => {
        this.fiscal.set(fiscal);
        this.fiscalState.set(fiscal.documentType === null ? 'empty' : 'ready');
      },
      error: (error: unknown) => this.fiscalState.set(this.failState(error)),
    });
  }

  private loadReceipt(): void {
    this.receiptState.set('loading');
    this.service.getReceipt(this.saleId()).subscribe({
      next: (receipt) => {
        this.receipt.set(receipt.text);
        this.receiptState.set(receipt.text ? 'ready' : 'empty');
      },
      error: (error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 404) {
          this.receiptState.set('empty');
          return;
        }

        this.receiptState.set(this.failState(error));
      },
    });
  }

  private failState(error: unknown): DialogState {
    return error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error';
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }
}
