import { CurrencyPipe } from '@angular/common';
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
import { CoinCorrectionDialogComponent } from './coin-correction-dialog.component';
import {
  CASH_REGISTER_RECORD_PAGE_SIZE,
  COIN_CORRECTION_TAG,
  CashCoinItem,
  CashMovementItem,
  CashRegisterRecordKind,
  CashRegisterStatus,
  CashSaleItem,
  cashMovementStatusLabel,
  cashMovementTypeLabel,
  cashSaleStatusLabel,
  formatCashDateTime,
} from './cash-register.models';
import { CashRegisterService } from './cash-register.service';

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
  selector: 'app-cash-register-records-dialog',
  imports: [CurrencyPipe, CoinCorrectionDialogComponent],
  templateUrl: './cash-register-records-dialog.component.html',
  styleUrls: ['../shared/form-dialog.scss', './cash-register-records-dialog.component.scss'],
})
export class CashRegisterRecordsDialogComponent implements OnInit {
  private readonly directory = inject(CashRegisterService);
  private readonly auth = inject(AuthService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');
  private readonly loadedTabs = new Set<CashRegisterRecordKind>();

  readonly cashRegisterId = input.required<string>();
  readonly cashRegisterLabel = input<string>('');
  readonly initialKind = input<CashRegisterRecordKind>('sales');
  readonly cashRegisterStatus = input<CashRegisterStatus>('closed');
  readonly cancelled = output<void>();

  protected readonly pageSize = CASH_REGISTER_RECORD_PAGE_SIZE;
  protected readonly activeTab = signal<CashRegisterRecordKind>('sales');
  protected readonly salesPage = signal<RecordPage<CashSaleItem>>(emptyPage());
  protected readonly movementsPage = signal<RecordPage<CashMovementItem>>(emptyPage());
  protected readonly coinsPage = signal<RecordPage<CashCoinItem>>(emptyPage());
  protected readonly selectedCoinId = signal<string | null>(null);
  protected readonly correctionTarget = signal<CashCoinItem | null>(null);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly canCorrectCoins = computed(() => this.hasTag(COIN_CORRECTION_TAG));
  protected readonly canOpenCorrection = computed(
    () => this.canCorrectCoins() && this.selectedCoinId() !== null,
  );

  protected readonly saleStatusLabel = cashSaleStatusLabel;
  protected readonly movementTypeLabel = cashMovementTypeLabel;
  protected readonly movementStatusLabel = cashMovementStatusLabel;
  protected readonly formatDateTime = formatCashDateTime;

  ngOnInit(): void {
    const initial = this.initialKind();
    this.activeTab.set(initial);
    this.load(initial, 1, true);
    queueMicrotask(() => this.dialog()?.nativeElement.focus());
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.correctionTarget() === null) {
      this.cancel();
    }
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget && this.correctionTarget() === null) {
      this.cancel();
    }
  }

  protected cancel(): void {
    this.cancelled.emit();
  }

  protected selectTab(tab: CashRegisterRecordKind): void {
    this.activeTab.set(tab);
    this.selectedCoinId.set(null);
    this.actionMessage.set(null);
    this.load(tab, this.pageFor(tab).page, false);
  }

  protected selectCoin(coin: CashCoinItem): void {
    this.selectedCoinId.set(coin.id);
  }

  protected requestCorrection(): void {
    const coin = this.coinsPage().items.find((item) => item.id === this.selectedCoinId());
    if (coin) {
      this.actionMessage.set(null);
      this.correctionTarget.set(coin);
    }
  }

  protected onCoinCorrected(updated: CashCoinItem): void {
    this.correctionTarget.set(null);
    this.coinsPage.update((current) => ({
      ...current,
      items: current.items.map((item) => (item.id === updated.id ? updated : item)),
    }));
    this.actionMessage.set('Correção de moeda realizada com sucesso.');
  }

  protected cancelCorrection(): void {
    this.correctionTarget.set(null);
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

  protected pageCountFor(tab: CashRegisterRecordKind): number {
    const current = this.pageFor(tab);
    return Math.max(1, Math.ceil(current.totalCount / this.pageSize));
  }

  protected currentPage(): number {
    return this.pageFor(this.activeTab()).page;
  }

  protected currentState(): DialogState {
    return this.pageFor(this.activeTab()).state;
  }

  protected currentTotalCount(): number {
    return this.pageFor(this.activeTab()).totalCount;
  }

  protected emptyMessage(): string {
    const tab = this.activeTab();
    if (tab === 'sales') {
      return 'Nenhuma venda registrada neste caixa.';
    }

    if (tab === 'movements') {
      return 'Nenhuma sangria ou suprimento registrado neste caixa.';
    }

    return this.cashRegisterStatus() === 'open'
      ? 'As moedas do caixa são geradas no fechamento. Este caixa está aberto, então ainda não há moedas registradas.'
      : 'Nenhuma moeda registrada no fechamento deste caixa.';
  }

  private pageFor(tab: CashRegisterRecordKind): RecordPage<unknown> {
    if (tab === 'sales') {
      return this.salesPage();
    }

    return tab === 'movements' ? this.movementsPage() : this.coinsPage();
  }

  private hasTag(tag: string): boolean {
    return this.auth.currentUser()?.permissions?.includes(tag) ?? false;
  }

  private load(tab: CashRegisterRecordKind, page: number, force: boolean): void {
    if (!force && this.loadedTabs.has(tab)) {
      return;
    }

    if (tab === 'coins') {
      this.selectedCoinId.set(null);
    }

    const id = this.cashRegisterId();
    const apply = <T>(result: { items: T[]; page: number; totalCount: number }): RecordPage<T> => {
      this.loadedTabs.add(tab);
      return {
        items: result.items,
        state: result.items.length === 0 ? 'empty' : 'ready',
        page: result.page,
        totalCount: result.totalCount,
      };
    };
    const fail = <T>(error: unknown): RecordPage<T> => ({
      items: [],
      state: error instanceof HttpErrorResponse && error.status === 403 ? 'forbidden' : 'error',
      page,
      totalCount: 0,
    });

    if (tab === 'sales') {
      this.salesPage.update((current) => ({ ...current, state: 'loading', page }));
      this.directory.getSales(id, page, this.pageSize).subscribe({
        next: (result) => this.salesPage.set(apply(result)),
        error: (error: unknown) => this.salesPage.set(fail<CashSaleItem>(error)),
      });
      return;
    }

    if (tab === 'movements') {
      this.movementsPage.update((current) => ({ ...current, state: 'loading', page }));
      this.directory.getMovements(id, page, this.pageSize).subscribe({
        next: (result) => this.movementsPage.set(apply(result)),
        error: (error: unknown) => this.movementsPage.set(fail<CashMovementItem>(error)),
      });
      return;
    }

    this.coinsPage.update((current) => ({ ...current, state: 'loading', page }));
    this.directory.getCoins(id, page, this.pageSize).subscribe({
      next: (result) => this.coinsPage.set(apply(result)),
      error: (error: unknown) => this.coinsPage.set(fail<CashCoinItem>(error)),
    });
  }
}
