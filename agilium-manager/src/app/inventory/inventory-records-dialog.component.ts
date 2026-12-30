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
  INVENTORY_RECORD_PAGE_SIZE,
  InventoryComposition,
  InventoryMovement,
  InventoryProduct,
  InventoryRecordKind,
  inventoryMovementTypeLabel,
} from './inventory-directory.models';
import { InventoryDirectoryService } from './inventory-directory.service';

type DialogState = 'loading' | 'ready' | 'empty' | 'error' | 'forbidden';

interface RecordPage<T> {
  items: T[];
  state: DialogState;
  page: number;
  totalCount: number;
}

function emptyPage<T>(): RecordPage<T> {
  return { items: [], state: 'loading', page: 1, totalCount: 0 };
}

@Component({
  selector: 'app-inventory-records-dialog',
  templateUrl: './inventory-records-dialog.component.html',
  styleUrls: ['../shared/form-dialog.scss', './inventory-records-dialog.component.scss'],
})
export class InventoryRecordsDialogComponent implements OnInit {
  private readonly directory = inject(InventoryDirectoryService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');
  private readonly loadedTabs = new Set<InventoryRecordKind>();

  readonly stockId = input.required<string>();
  readonly stockLabel = input<string>('');
  readonly initialKind = input<InventoryRecordKind>('products');
  readonly cancelled = output<void>();

  protected readonly pageSize = INVENTORY_RECORD_PAGE_SIZE;
  protected readonly activeTab = signal<InventoryRecordKind>('products');
  protected readonly searchText = signal('');
  protected readonly productPage = signal<RecordPage<InventoryProduct>>(emptyPage());
  protected readonly movementPage = signal<RecordPage<InventoryMovement>>(emptyPage());
  protected readonly compositionPage = signal<RecordPage<InventoryComposition>>(emptyPage());

  protected readonly movementTypeLabel = inventoryMovementTypeLabel;

  ngOnInit(): void {
    const initial = this.initialKind();
    this.activeTab.set(initial);
    this.load(initial, 1, true);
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

  protected selectTab(tab: InventoryRecordKind): void {
    this.activeTab.set(tab);
    this.load(tab, this.pageFor(tab).page, false);
  }

  protected updateSearch(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.searchText.set(input.value);
    }
  }

  protected submitSearch(event: Event): void {
    event.preventDefault();
    this.load('products', 1, true);
  }

  protected retry(): void {
    const tab = this.activeTab();
    this.load(tab, this.pageFor(tab).page, true);
  }

  protected previousPage(): void {
    const tab = this.activeTab();
    const page = this.pageFor(tab).page;
    if (page > 1) {
      this.load(tab, page - 1, true);
    }
  }

  protected nextPage(): void {
    const tab = this.activeTab();
    const page = this.pageFor(tab).page;
    if (page < this.pageCountFor(tab)) {
      this.load(tab, page + 1, true);
    }
  }

  protected pageCountFor(tab: InventoryRecordKind): number {
    const current = this.pageFor(tab);
    return Math.max(1, Math.ceil(current.totalCount / this.pageSize));
  }

  protected formatPrice(value: number): string {
    return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  protected formatQuantity(value: number): string {
    return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 3 });
  }

  protected formatDateTime(value: string | null): string {
    if (!value) {
      return '—';
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleString('pt-BR');
  }

  private pageFor(tab: InventoryRecordKind): { page: number; totalCount: number } {
    switch (tab) {
      case 'products':
        return this.productPage();
      case 'movements':
        return this.movementPage();
      default:
        return this.compositionPage();
    }
  }

  private load(tab: InventoryRecordKind, page: number, force: boolean): void {
    if (!force && this.loadedTabs.has(tab)) {
      return;
    }

    const stockId = this.stockId();
    switch (tab) {
      case 'products':
        this.productPage.update((current) => ({ ...current, state: 'loading', page }));
        this.directory.getProducts(stockId, this.searchText(), page, this.pageSize).subscribe({
          next: (result) => {
            this.loadedTabs.add('products');
            this.productPage.set({
              items: result.items,
              page: result.page,
              totalCount: result.totalCount,
              state: result.items.length === 0 ? 'empty' : 'ready',
            });
          },
          error: (error: unknown) =>
            this.productPage.update((current) => ({ ...current, state: this.failState(error) })),
        });
        return;
      case 'movements':
        this.movementPage.update((current) => ({ ...current, state: 'loading', page }));
        this.directory.getMovements(stockId, page, this.pageSize).subscribe({
          next: (result) => {
            this.loadedTabs.add('movements');
            this.movementPage.set({
              items: result.items,
              page: result.page,
              totalCount: result.totalCount,
              state: result.items.length === 0 ? 'empty' : 'ready',
            });
          },
          error: (error: unknown) =>
            this.movementPage.update((current) => ({ ...current, state: this.failState(error) })),
        });
        return;
      default:
        this.compositionPage.update((current) => ({ ...current, state: 'loading', page }));
        this.directory.getComposition(stockId, page, this.pageSize).subscribe({
          next: (result) => {
            this.loadedTabs.add('composition');
            this.compositionPage.set({
              items: result.items,
              page: result.page,
              totalCount: result.totalCount,
              state: result.items.length === 0 ? 'empty' : 'ready',
            });
          },
          error: (error: unknown) =>
            this.compositionPage.update((current) => ({
              ...current,
              state: this.failState(error),
            })),
        });
    }
  }

  private failState(error: unknown): DialogState {
    return error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error';
  }
}
