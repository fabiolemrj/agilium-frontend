import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  ElementRef,
  HostListener,
  OnInit,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  ReturnItem,
  ReturnRecordKind,
  ReturnSaleItem,
  ReturnVoucherInfo,
  returnSaleItemStatusLabel,
  returnVoucherStatusLabel,
  returnVoucherTypeLabel,
} from './return-directory.models';
import { ReturnDirectoryService } from './return-directory.service';

type DialogState = 'loading' | 'ready' | 'empty' | 'error' | 'forbidden';

@Component({
  selector: 'app-return-records-dialog',
  templateUrl: './return-records-dialog.component.html',
  styleUrls: ['../shared/form-dialog.scss', './return-records-dialog.component.scss'],
})
export class ReturnRecordsDialogComponent implements OnInit {
  private readonly directory = inject(ReturnDirectoryService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');
  private readonly loadedTabs = new Set<ReturnRecordKind>();

  readonly returnId = input.required<string>();
  readonly returnLabel = input<string>('');
  readonly cancelled = output<void>();

  protected readonly activeTab = signal<ReturnRecordKind>('items');
  protected readonly itemsState = signal<DialogState>('loading');
  protected readonly saleItemsState = signal<DialogState>('loading');
  protected readonly voucherState = signal<DialogState>('loading');
  protected readonly items = signal<ReturnItem[]>([]);
  protected readonly saleItems = signal<ReturnSaleItem[]>([]);
  protected readonly voucher = signal<ReturnVoucherInfo | null>(null);

  protected readonly saleItemStatusLabel = returnSaleItemStatusLabel;
  protected readonly voucherTypeLabel = returnVoucherTypeLabel;
  protected readonly voucherStatusLabel = returnVoucherStatusLabel;

  ngOnInit(): void {
    this.load('items');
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

  protected selectTab(tab: ReturnRecordKind): void {
    this.activeTab.set(tab);
    this.load(tab);
  }

  protected retry(): void {
    this.load(this.activeTab(), true);
  }

  protected formatPrice(value: number): string {
    return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  protected formatQuantity(value: number): string {
    return value.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 3 });
  }

  protected formatDateTime(value: string | null): string {
    if (!value) {
      return '—';
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleString('pt-BR');
  }

  private load(tab: ReturnRecordKind, force = false): void {
    if (!force && this.loadedTabs.has(tab)) {
      return;
    }

    const returnId = this.returnId();
    switch (tab) {
      case 'items':
        this.itemsState.set('loading');
        this.directory.getItems(returnId).subscribe({
          next: (rows) => {
            this.loadedTabs.add('items');
            this.items.set(rows);
            this.itemsState.set(rows.length === 0 ? 'empty' : 'ready');
          },
          error: (error: unknown) => this.itemsState.set(this.failState(error)),
        });
        return;
      case 'sale-items':
        this.saleItemsState.set('loading');
        this.directory.getSaleItemList(returnId).subscribe({
          next: (rows) => {
            this.loadedTabs.add('sale-items');
            this.saleItems.set(rows);
            this.saleItemsState.set(rows.length === 0 ? 'empty' : 'ready');
          },
          error: (error: unknown) => this.saleItemsState.set(this.failState(error)),
        });
        return;
      default:
        this.voucherState.set('loading');
        this.directory.getVoucher(returnId).subscribe({
          next: (info) => {
            this.loadedTabs.add('voucher');
            this.voucher.set(info);
            this.voucherState.set(info.generated ? 'ready' : 'empty');
          },
          error: (error: unknown) => this.voucherState.set(this.failState(error)),
        });
    }
  }

  private failState(error: unknown): DialogState {
    return error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error';
  }
}
