import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { addShortcutListener, normalizeShortcut } from '../shared/shortcuts';
import {
  CURRENCY_TYPE_VOUCHER,
  MAXIMUM_AMOUNT,
  MAXIMUM_INSTALLMENTS,
  MAXIMUM_NSU_LENGTH,
  MAXIMUM_VOUCHER_CODE_LENGTH,
  SaleCurrency,
  SalePaymentLine,
  VOUCHER_STATUS_ACTIVE,
  currencyButtonColor,
  currencyFontColor,
  currencyUsesInstallments,
  currencyUsesNsu,
  currencyUsesVoucher,
  formatMoney,
  parseDecimalInput,
  roundMoney,
} from './sale.models';
import { SaleService } from './sale.service';

export type PaymentAdjustKind = 'increase' | 'discount';

@Component({
  selector: 'app-payment-dialog',
  templateUrl: './payment-dialog.component.html',
  styleUrl: './payment-dialog.component.scss',
})
export class PaymentDialogComponent implements OnInit, OnDestroy {
  private readonly service = inject(SaleService);

  readonly currencies = input.required<SaleCurrency[]>();
  readonly total = input.required<number>();
  readonly initial = input<SalePaymentLine[]>([]);
  readonly canIncrease = input(false);
  readonly canDiscount = input(false);

  readonly confirmed = output<SalePaymentLine[]>();
  readonly cancelled = output<void>();
  readonly adjustRequested = output<PaymentAdjustKind>();

  private nextKey = 1;
  private removeShortcutListener: (() => void) | null = null;

  protected readonly lines = linkedSignal<SalePaymentLine[]>(() =>
    this.initial().map((line) => ({ ...line, key: this.nextKey++ })),
  );
  protected readonly currencyId = signal('');
  protected readonly amount = signal('');
  protected readonly nsu = signal('');
  protected readonly installments = signal('1');
  protected readonly voucherCode = signal('');
  protected readonly error = signal<string | null>(null);
  protected readonly lookingUp = signal(false);

  protected readonly selectedCurrency = computed<SaleCurrency | null>(() => {
    const id = this.currencyId();
    return this.currencies().find((currency) => currency.currencyId === id) ?? null;
  });
  protected readonly usesNsu = computed(() => {
    const currency = this.selectedCurrency();
    return currency !== null && currencyUsesNsu(currency.type);
  });
  protected readonly usesInstallments = computed(() => {
    const currency = this.selectedCurrency();
    return currency !== null && currencyUsesInstallments(currency.type);
  });
  protected readonly usesVoucher = computed(() => {
    const currency = this.selectedCurrency();
    return currency !== null && currencyUsesVoucher(currency.type);
  });

  protected readonly paid = computed(() =>
    roundMoney(this.lines().reduce((sum, line) => sum + line.amount, 0)),
  );
  protected readonly remaining = computed(() => roundMoney(Math.max(0, this.total() - this.paid())));
  protected readonly change = computed(() => roundMoney(Math.max(0, this.paid() - this.total())));
  protected readonly noChangePaid = computed(() =>
    roundMoney(
      this.lines()
        .filter((line) => !line.allowsChange)
        .reduce((sum, line) => sum + line.amount, 0),
    ),
  );
  protected readonly canConfirm = computed(
    () => this.lines().length > 0 && this.paid() >= this.total(),
  );

  protected readonly maximumNsuLength = MAXIMUM_NSU_LENGTH;
  protected readonly maximumVoucherCodeLength = MAXIMUM_VOUCHER_CODE_LENGTH;
  protected readonly formatMoney = formatMoney;
  protected readonly currencyButtonColor = currencyButtonColor;
  protected readonly currencyFontColor = currencyFontColor;

  ngOnInit(): void {
    this.removeShortcutListener = addShortcutListener((event) => this.handleShortcut(event));
  }

  ngOnDestroy(): void {
    this.removeShortcutListener?.();
    this.removeShortcutListener = null;
  }

  protected handleShortcut(event: KeyboardEvent): void {
    if (event.altKey || event.metaKey) {
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      this.cancel();
      return;
    }

    const shortcut = normalizeShortcut(event);
    if (shortcut.length === 0) {
      if (/^[0-9]$/.test(event.key) && !event.ctrlKey && !isEditableTarget(event.target)) {
        const digitCurrency = this.findCurrencyByShortcut(`CTRL+${event.key}`);
        if (digitCurrency !== undefined) {
          event.preventDefault();
          this.selectCurrency(digitCurrency.currencyId);
        }
      }
      return;
    }

    if (shortcut === 'F10') {
      event.preventDefault();
      this.confirm();
      return;
    }

    if (shortcut === 'F5') {
      event.preventDefault();
      this.requestAdjust('increase');
      return;
    }

    if (shortcut === 'F6') {
      event.preventDefault();
      this.requestAdjust('discount');
      return;
    }

    const currency = this.findCurrencyByShortcut(shortcut);
    if (currency === undefined) {
      return;
    }

    event.preventDefault();
    this.selectCurrency(currency.currencyId);
  }

  private findCurrencyByShortcut(shortcut: string): SaleCurrency | undefined {
    return this.currencies().find(
      (candidate) =>
        candidate.shortcut !== null
        && candidate.shortcut !== undefined
        && candidate.shortcut.trim().replace(/\s+/g, '').toUpperCase() === shortcut,
    );
  }

  protected requestAdjust(kind: PaymentAdjustKind): void {
    if (kind === 'increase' && !this.canIncrease()) {
      this.error.set('Sem permissão para aplicar acréscimo na venda.');
      return;
    }

    if (kind === 'discount' && !this.canDiscount()) {
      this.error.set('Sem permissão para aplicar desconto na venda.');
      return;
    }

    this.adjustRequested.emit(kind);
  }

  protected selectCurrency(currencyId: string): void {
    this.currencyId.set(currencyId);
    this.error.set(null);

    const currency = this.currencies().find((candidate) => candidate.currencyId === currencyId);
    if (currency === undefined || currencyUsesVoucher(currency.type)) {
      this.amount.set('');
      return;
    }

    const remaining = this.remaining();
    this.amount.set(remaining > 0 ? formatAmountInput(remaining) : '');
  }

  protected updateAmount(event: Event): void {
    this.amount.set(readValue(event));
  }

  protected updateNsu(event: Event): void {
    this.nsu.set(readValue(event));
  }

  protected updateInstallments(event: Event): void {
    this.installments.set(readValue(event));
  }

  protected updateVoucherCode(event: Event): void {
    this.voucherCode.set(readValue(event));
  }

  protected removeLine(key: number): void {
    this.lines.update((lines) => lines.filter((line) => line.key !== key));
    this.error.set(null);
  }

  protected addPayment(event: Event): void {
    event.preventDefault();
    this.error.set(null);

    const currency = this.selectedCurrency();
    if (currency === null) {
      this.error.set('Selecione a forma de pagamento.');
      return;
    }

    const amount = parseDecimalInput(this.amount());
    const nsu = this.nsu().trim();
    if (nsu.length > MAXIMUM_NSU_LENGTH) {
      this.error.set(`O NSU deve ter no máximo ${MAXIMUM_NSU_LENGTH} caracteres.`);
      return;
    }

    const installments = this.parseInstallments();
    if (installments === null) {
      this.error.set(`As parcelas devem estar entre 0 e ${MAXIMUM_INSTALLMENTS}.`);
      return;
    }

    if (this.usesVoucher()) {
      this.addVoucherPayment(currency, amount, nsu, installments);
      return;
    }

    if (amount === null || amount <= 0) {
      this.error.set('Informe um valor maior que zero.');
      return;
    }

    this.pushLine(currency, amount, nsu, installments, undefined, undefined);
  }

  protected confirm(): void {
    if (this.lines().length === 0) {
      this.error.set('Informe ao menos uma forma de pagamento.');
      return;
    }

    if (this.paid() < this.total()) {
      this.error.set(
        `Pagamento insuficiente. Faltam ${formatMoney(this.remaining())}.`,
      );
      return;
    }

    if (this.noChangePaid() === this.total() && this.change() > 0) {
      this.error.set(
        'O total de formas de pagamento que não permitem troco já quita a venda; não é possível ter troco.',
      );
      return;
    }

    this.confirmed.emit(this.lines().map((line) => ({ ...line })));
  }

  protected cancel(): void {
    this.cancelled.emit();
  }

  protected describeError(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) {
      return 'Não foi possível concluir a operação. Tente novamente.';
    }
    if (error.status === 0) {
      return 'Não foi possível conectar à API do PDV.';
    }
    if (error.status === 404) {
      return 'Vale não localizado para o código informado.';
    }
    if (error.status === 400) {
      return 'Código de vale inválido.';
    }
    return 'Não foi possível consultar o vale. Tente novamente.';
  }

  private addVoucherPayment(
    currency: SaleCurrency,
    amount: number | null,
    nsu: string,
    installments: number,
  ): void {
    const code = this.voucherCode().trim();
    if (code.length === 0) {
      this.error.set('Informe o código de barras ou número do vale.');
      return;
    }

    if (code.length > MAXIMUM_VOUCHER_CODE_LENGTH) {
      this.error.set(
        `O código do vale deve ter no máximo ${MAXIMUM_VOUCHER_CODE_LENGTH} caracteres.`,
      );
      return;
    }

    this.lookingUp.set(true);
    this.service.findVoucher(code).subscribe({
      next: (voucher) => {
        this.lookingUp.set(false);
        if (voucher.status !== VOUCHER_STATUS_ACTIVE) {
          this.error.set('Vale não está ativo para utilização.');
          return;
        }

        const value = amount !== null && amount > 0 ? amount : voucher.value;
        if (value <= 0 || value > MAXIMUM_AMOUNT) {
          this.error.set('Valor do vale inválido.');
          return;
        }

        if (voucher.type === CURRENCY_TYPE_VOUCHER && value > voucher.value) {
          this.error.set('O valor informado é maior que o valor do vale.');
          return;
        }

        this.pushLine(currency, value, nsu, installments, voucher.voucherId, voucher.code);
      },
      error: (error: unknown) => {
        this.lookingUp.set(false);
        this.error.set(this.describeError(error));
      },
    });
  }

  private pushLine(
    currency: SaleCurrency,
    amount: number,
    nsu: string,
    installments: number,
    voucherId: string | undefined,
    voucherCode: string | undefined,
  ): void {
    this.lines.update((lines) => [
      ...lines,
      {
        key: this.nextKey++,
        currencyId: currency.currencyId,
        currencyName: currency.name,
        currencyType: currency.type,
        allowsChange: currency.allowsChange,
        amount: roundMoney(amount),
        nsu: currencyUsesNsu(currency.type) && nsu.length > 0 ? nsu : undefined,
        installments: currencyUsesInstallments(currency.type) ? installments : 0,
        voucherId,
        voucherCode,
      },
    ]);
    this.amount.set('');
    this.nsu.set('');
    this.installments.set('1');
    this.voucherCode.set('');
    this.currencyId.set('');
    this.error.set(null);
  }

  private parseInstallments(): number | null {
    if (!this.usesInstallments()) {
      return 0;
    }

    const raw = this.installments().trim();
    if (raw.length === 0) {
      return 0;
    }

    if (!/^\d+$/.test(raw)) {
      return null;
    }

    const parsed = Number(raw);
    return parsed >= 0 && parsed <= MAXIMUM_INSTALLMENTS ? parsed : null;
  }
}

function readValue(event: Event): string {
  const target = event.target;
  if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) {
    return target.value;
  }
  return '';
}

function formatAmountInput(value: number): string {
  return roundMoney(value).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function isEditableTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement
    || target instanceof HTMLTextAreaElement
    || target instanceof HTMLSelectElement
  );
}
