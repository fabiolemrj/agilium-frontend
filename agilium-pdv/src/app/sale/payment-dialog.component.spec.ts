import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PaymentDialogComponent } from './payment-dialog.component';
import { SaleCurrency, SalePaymentLine } from './sale.models';

describe('PaymentDialogComponent', () => {
  let fixture: ComponentFixture<PaymentDialogComponent>;
  let httpTesting: HttpTestingController;
  const results: SalePaymentLine[][] = [];
  let cancelled = 0;

  const currencies: SaleCurrency[] = [
    {
      currencyId: '101',
      code: '000001',
      name: 'DINHEIRO',
      type: 1,
      allowsChange: true,
      shortcut: 'F3',
      buttonColor: '#008000',
      fontColor: '#ffffff',
    },
    {
      currencyId: '103',
      code: '000003',
      name: 'CREDITO',
      type: 3,
      allowsChange: false,
      shortcut: 'F2',
      buttonColor: '#ffff00',
      fontColor: '#ff0000',
    },
    {
      currencyId: '104',
      code: '000004',
      name: 'DEBITO',
      type: 4,
      allowsChange: false,
      shortcut: 'F4',
      buttonColor: '#000080',
      fontColor: '#ffffff',
    },
    {
      currencyId: '110',
      code: '000010',
      name: 'VALES',
      type: 10,
      allowsChange: false,
      shortcut: 'Ctrl+9',
      buttonColor: '#ff99cc',
      fontColor: '#000000',
    },
  ];

  function create(total: number, initial: SalePaymentLine[] = []): void {
    fixture = TestBed.createComponent(PaymentDialogComponent);
    fixture.componentRef.setInput('currencies', currencies);
    fixture.componentRef.setInput('total', total);
    fixture.componentRef.setInput('initial', initial);
    fixture.componentInstance.confirmed.subscribe((lines) => results.push(lines));
    fixture.componentInstance.cancelled.subscribe(() => (cancelled += 1));
    fixture.detectChanges();
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function chooseCurrency(currencyId: string): void {
    const button = element().querySelector<HTMLButtonElement>(
      `[data-currency-option="${currencyId}"]`,
    )!;
    button.click();
    fixture.detectChanges();
  }

  function setInput(selector: string, value: string): void {
    const input = element().querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function add(event = new Event('submit')): void {
    element().querySelector<HTMLFormElement>('.payment-form')!.dispatchEvent(event);
    fixture.detectChanges();
  }

  beforeEach(async () => {
    results.length = 0;
    cancelled = 0;
    await TestBed.configureTestingModule({
      imports: [PaymentDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('requires a selected currency and an amount', () => {
    create(10);
    add();
    expect(element().querySelector('[data-payment-error]')?.textContent).toContain(
      'Selecione a forma de pagamento',
    );

    chooseCurrency('101');
    setInput('#payment-amount', '');
    add();
    expect(element().querySelector('[data-payment-error]')?.textContent).toContain(
      'valor maior que zero',
    );
    expect(results.length).toBe(0);
  });

  it('renders the currency buttons with the registered colors and shortcuts', () => {
    create(10);

    const buttons = element().querySelectorAll<HTMLButtonElement>('[data-currency-option]');
    expect(buttons.length).toBe(4);

    const cash = element().querySelector<HTMLButtonElement>('[data-currency-option="101"]')!;
    expect(cash.style.backgroundColor).toBe('rgb(0, 128, 0)');
    expect(cash.style.color).toBe('rgb(255, 255, 255)');
    expect(cash.textContent).toContain('DINHEIRO');
    expect(cash.textContent).toContain('F3');
    expect(cash.getAttribute('aria-pressed')).toBe('false');

    const voucher = element().querySelector<HTMLButtonElement>('[data-currency-option="110"]')!;
    expect(voucher.style.backgroundColor).toBe('rgb(255, 153, 204)');
    expect(voucher.style.color).toBe('rgb(0, 0, 0)');
    expect(voucher.textContent).toContain('Ctrl+9');

    cash.click();
    fixture.detectChanges();
    expect(cash.getAttribute('aria-pressed')).toBe('true');
    expect(cash.classList).toContain('currency-selected');
  });

  it('fills the amount with the total when a currency is selected with nothing paid', () => {
    create(10);

    chooseCurrency('101');
    expect(element().querySelector<HTMLInputElement>('#payment-amount')!.value).toBe('10,00');

    add();
    expect(element().querySelector('[data-payment-paid]')?.textContent?.trim()).toBe('10,00');
  });

  it('fills the amount with the remaining value on partial payment', () => {
    create(25.9);
    chooseCurrency('101');
    expect(element().querySelector<HTMLInputElement>('#payment-amount')!.value).toBe('25,90');

    setInput('#payment-amount', '20,00');
    add();
    expect(element().querySelector('[data-payment-remaining]')?.textContent?.trim()).toBe('5,90');

    chooseCurrency('103');
    expect(element().querySelector<HTMLInputElement>('#payment-amount')!.value).toBe('5,90');

    add();
    expect(element().querySelector('[data-payment-remaining]')?.textContent?.trim()).toBe('0,00');
    expect(element().querySelector('[data-payment-paid]')?.textContent?.trim()).toBe('25,90');
  });

  it('clears the amount when the sale is already fully paid', () => {
    create(10);
    chooseCurrency('101');
    add();

    chooseCurrency('101');
    expect(element().querySelector<HTMLInputElement>('#payment-amount')!.value).toBe('');
  });

  it('keeps the amount empty for voucher currencies', () => {
    create(21.5);
    chooseCurrency('110');
    expect(element().querySelector<HTMLInputElement>('#payment-amount')!.value).toBe('');
  });

  it('falls back to the default colors when the currency has none', () => {
    fixture = TestBed.createComponent(PaymentDialogComponent);
    fixture.componentRef.setInput('currencies', [
      { currencyId: '120', code: '000020', name: 'SEM COR', type: 99, allowsChange: false },
    ]);
    fixture.componentRef.setInput('total', 10);
    fixture.componentRef.setInput('initial', []);
    fixture.detectChanges();

    const button = element().querySelector<HTMLButtonElement>('[data-currency-option="120"]')!;
    expect(button.style.backgroundColor).toBe('rgb(240, 240, 240)');
    expect(button.style.color).toBe('rgb(0, 0, 0)');
    expect(button.textContent).not.toContain('F');
  });

  it('selects the currency by its registered shortcut', () => {
    create(10);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F3' }));
    fixture.detectChanges();
    expect(
      element().querySelector('[data-currency-option="101"]')!.getAttribute('aria-pressed'),
    ).toBe('true');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: '9', ctrlKey: true }));
    fixture.detectChanges();
    expect(
      element().querySelector('[data-currency-option="110"]')!.getAttribute('aria-pressed'),
    ).toBe('true');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F7' }));
    fixture.detectChanges();
    expect(
      element().querySelector('[data-currency-option="110"]')!.getAttribute('aria-pressed'),
    ).toBe('true');
  });

  it('adds a cash payment and confirms when the total is covered', () => {
    create(10);
    chooseCurrency('101');
    setInput('#payment-amount', '10,00');
    add();

    expect(element().querySelectorAll('[data-payment-line]').length).toBe(1);
    expect(element().querySelector('[data-payment-paid]')?.textContent?.trim()).toBe('10,00');
    expect(element().querySelector('[data-payment-remaining]')?.textContent?.trim()).toBe('0,00');

    element().querySelector<HTMLButtonElement>('[data-action="confirm-payment"]')!.click();
    expect(results.length).toBe(1);
    expect(results[0][0].currencyId).toBe('101');
    expect(results[0][0].amount).toBe(10);
    expect(results[0][0].allowsChange).toBe(true);
  });

  it('shows NSU for cards and installments only for credit card', () => {
    create(50);
    chooseCurrency('104');
    expect(element().querySelector('#payment-nsu')).not.toBeNull();
    expect(element().querySelector('#payment-installments')).toBeNull();

    chooseCurrency('103');
    expect(element().querySelector('#payment-nsu')).not.toBeNull();
    expect(element().querySelector('#payment-installments')).not.toBeNull();

    setInput('#payment-amount', '50,00');
    setInput('#payment-nsu', '123456');
    setInput('#payment-installments', '2');
    add();

    expect(results.length).toBe(0);
    element().querySelector<HTMLButtonElement>('[data-action="confirm-payment"]')!.click();
    expect(results[0][0].nsu).toBe('123456');
    expect(results[0][0].installments).toBe(2);
    expect(results[0][0].allowsChange).toBe(false);
  });

  it('requires and looks up the voucher code for voucher currencies', () => {
    create(21.5);
    chooseCurrency('110');
    add();
    expect(element().querySelector('[data-payment-error]')?.textContent).toContain(
      'código de barras ou número do vale',
    );

    setInput('#payment-voucher', '2612277658');
    add();
    const request = httpTesting.expectOne('/api/v1/pdv/venda/vale?code=2612277658');
    request.flush({
      voucherId: '55',
      code: '000002',
      barcode: '2612277658',
      type: 1,
      status: 1,
      value: 21.5,
    });
    fixture.detectChanges();

    expect(element().querySelectorAll('[data-payment-line]').length).toBe(1);
    expect(element().querySelector('[data-payment-paid]')?.textContent?.trim()).toBe('21,50');

    element().querySelector<HTMLButtonElement>('[data-action="confirm-payment"]')!.click();
    expect(results[0][0].voucherId).toBe('55');
    expect(results[0][0].amount).toBe(21.5);
  });

  it('rejects inactive vouchers and unknown vouchers', () => {
    create(10);
    chooseCurrency('110');
    setInput('#payment-voucher', '000003');
    add();
    httpTesting.expectOne('/api/v1/pdv/venda/vale?code=000003').flush({
      voucherId: '56',
      code: '000003',
      barcode: '2612304278',
      type: 3,
      status: 2,
      value: 10,
    });
    fixture.detectChanges();
    expect(element().querySelector('[data-payment-error]')?.textContent).toContain(
      'Vale não está ativo',
    );

    setInput('#payment-voucher', '999999');
    add();
    httpTesting
      .expectOne('/api/v1/pdv/venda/vale?code=999999')
      .flush({ error: 'VOUCHER_NOT_FOUND' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(element().querySelector('[data-payment-error]')?.textContent).toContain(
      'Vale não localizado',
    );
    expect(results.length).toBe(0);
  });

  it('computes change and blocks change with non-change currencies', () => {
    create(10);
    chooseCurrency('103');
    setInput('#payment-amount', '10,00');
    add();

    expect(
      element().querySelector<HTMLButtonElement>('[data-action="confirm-payment"]')!.disabled,
    ).toBe(false);

    chooseCurrency('101');
    setInput('#payment-amount', '5,00');
    add();
    expect(element().querySelector('[data-payment-change]')?.textContent?.trim()).toBe('5,00');
    element().querySelector<HTMLButtonElement>('[data-action="confirm-payment"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-payment-error]')?.textContent).toContain(
      'não permitem troco',
    );
    expect(results.length).toBe(0);

    while (element().querySelector('[data-action="remove-payment"]') !== null) {
      element().querySelector<HTMLButtonElement>('[data-action="remove-payment"]')!.click();
      fixture.detectChanges();
    }

    chooseCurrency('101');
    setInput('#payment-amount', '20,00');
    add();
    expect(element().querySelector('[data-payment-change]')?.textContent?.trim()).toBe('10,00');
    element().querySelector<HTMLButtonElement>('[data-action="confirm-payment"]')!.click();
    expect(results.length).toBe(1);
  });

  it('removes lines and cancels', () => {
    create(10, [
      {
        key: 1,
        currencyId: '101',
        currencyName: 'DINHEIRO',
        currencyType: 1,
        allowsChange: true,
        amount: 10,
        installments: 0,
      },
    ]);
    expect(element().querySelectorAll('[data-payment-line]').length).toBe(1);

    element().querySelector<HTMLButtonElement>('[data-action="remove-payment"]')!.click();
    fixture.detectChanges();
    expect(element().querySelectorAll('[data-payment-line]').length).toBe(0);

    element().querySelector<HTMLButtonElement>('.dialog-actions .secondary-button')!.click();
    expect(cancelled).toBe(1);
  });

  it('confirms with F10, cancels with Esc and requests adjustments with F5 and F6', () => {
    fixture = TestBed.createComponent(PaymentDialogComponent);
    fixture.componentRef.setInput('currencies', currencies);
    fixture.componentRef.setInput('total', 10);
    fixture.componentRef.setInput('initial', []);
    fixture.componentRef.setInput('canIncrease', true);
    fixture.componentRef.setInput('canDiscount', false);
    const adjustments: string[] = [];
    fixture.componentInstance.confirmed.subscribe((lines) => results.push(lines));
    fixture.componentInstance.cancelled.subscribe(() => (cancelled += 1));
    fixture.componentInstance.adjustRequested.subscribe((kind) => adjustments.push(kind));
    fixture.detectChanges();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F10' }));
    fixture.detectChanges();
    expect(results.length).toBe(0);
    expect(element().querySelector('[data-payment-error]')?.textContent).toContain(
      'Informe ao menos uma forma de pagamento',
    );

    chooseCurrency('101');
    add();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F10' }));
    fixture.detectChanges();
    expect(results.length).toBe(1);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F5' }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F6' }));
    fixture.detectChanges();
    expect(adjustments).toEqual(['increase']);
    expect(element().querySelector('[data-payment-error]')?.textContent).toContain(
      'Sem permissão para aplicar desconto',
    );

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(cancelled).toBe(1);
  });

  it('selects currencies by shortcut from a focused input and by the digit fallback', () => {
    create(10);
    chooseCurrency('101');

    const amount = element().querySelector<HTMLInputElement>('#payment-amount')!;
    amount.focus();
    amount.dispatchEvent(new KeyboardEvent('keydown', { key: 'F3', bubbles: true }));
    fixture.detectChanges();
    expect(
      element().querySelector('[data-currency-option="101"]')!.getAttribute('aria-pressed'),
    ).toBe('true');
    expect(amount.value).toBe('10,00');

    amount.dispatchEvent(new KeyboardEvent('keydown', { key: '9', bubbles: true }));
    fixture.detectChanges();
    expect(
      element().querySelector('[data-currency-option="110"]')!.getAttribute('aria-pressed'),
    ).toBe('false');

    amount.blur();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: '9' }));
    fixture.detectChanges();
    expect(
      element().querySelector('[data-currency-option="110"]')!.getAttribute('aria-pressed'),
    ).toBe('true');
  });
});
