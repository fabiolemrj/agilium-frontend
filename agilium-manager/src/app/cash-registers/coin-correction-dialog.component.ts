import { CurrencyPipe } from '@angular/common';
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
  COIN_CORRECTION_MAX_AMOUNT,
  CashCoinItem,
  coinCorrectionErrorMessage,
  formatCashDateTime,
} from './cash-register.models';
import { CashRegisterService } from './cash-register.service';

function parseAmount(text: string): number | null {
  const normalized = text.trim().replace(',', '.');
  if (normalized.length === 0 || !/^-?\d+(\.\d+)?$/.test(normalized)) {
    return null;
  }

  return Number(normalized);
}

@Component({
  selector: 'app-coin-correction-dialog',
  imports: [CurrencyPipe],
  templateUrl: './coin-correction-dialog.component.html',
  styleUrls: ['../shared/form-dialog.scss', './coin-correction-dialog.component.scss'],
})
export class CoinCorrectionDialogComponent implements OnInit {
  private readonly directory = inject(CashRegisterService);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  readonly cashRegisterId = input.required<string>();
  readonly coin = input.required<CashCoinItem>();
  readonly corrected = output<CashCoinItem>();
  readonly cancelled = output<void>();

  protected readonly amount = signal('');
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly amountError = signal<string | null>(null);
  protected readonly maxAmount = COIN_CORRECTION_MAX_AMOUNT;
  protected readonly formatDateTime = formatCashDateTime;

  ngOnInit(): void {
    const correctedAmount = this.coin().correctedAmount;
    this.amount.set(correctedAmount === null ? '' : correctedAmount.toFixed(2).replace('.', ','));
    queueMicrotask(() => this.dialog()?.nativeElement.focus());
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (!this.saving()) {
      this.cancel();
    }
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget && !this.saving()) {
      this.cancel();
    }
  }

  protected cancel(): void {
    this.cancelled.emit();
  }

  protected updateAmount(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.amount.set(target.value);
    }

    this.amountError.set(null);
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const parsed = parseAmount(this.amount());
    if (parsed === null) {
      this.amountError.set('Informe o valor correto do fechamento.');
      return;
    }

    if (parsed < 0) {
      this.amountError.set('O valor correto não pode ser negativo.');
      return;
    }

    if (parsed > COIN_CORRECTION_MAX_AMOUNT) {
      this.amountError.set('O valor correto informado é muito alto.');
      return;
    }

    this.saving.set(true);
    this.formError.set(null);
    this.directory.correctCoin(this.cashRegisterId(), this.coin().id, parsed).subscribe({
      next: (updated) => {
        this.saving.set(false);
        this.corrected.emit(updated);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.formError.set(describeError(error));
      },
    });
  }
}

function describeError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const body = error.error as { error?: string } | null;
    return coinCorrectionErrorMessage(error.status, body?.error);
  }

  return coinCorrectionErrorMessage(0);
}
