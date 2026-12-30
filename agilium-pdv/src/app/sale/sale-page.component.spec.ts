import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { OperatorStatus } from '../operations/operator.models';
import { SaleDetail, SaleLookups, SaleProduct } from './sale.models';
import { SalePageComponent } from './sale-page.component';

describe('SalePageComponent', () => {
  let fixture: ComponentFixture<SalePageComponent>;
  let httpTesting: HttpTestingController;
  const userSignal = signal<AuthenticatedUser | null>(null);

  const lookups: SaleLookups = {
    currencies: [
      { currencyId: '101', code: '000001', name: 'DINHEIRO', type: 1, allowsChange: true },
      { currencyId: '103', code: '000003', name: 'CREDITO', type: 3, allowsChange: false },
    ],
    negativeStockAllowed: true,
    fiscalEmissionRequired: false,
  };

  const openStatus: OperatorStatus = {
    companyId: '1',
    userId: '9',
    funcId: '11',
    turn: {
      turnId: '100',
      number: 7,
      turnDate: '2026-12-30',
      openedAt: '2026-12-30 08:00:00',
      openedByUserId: '9',
    },
    cash: {
      cashId: '300',
      turnId: '100',
      pdvId: '10',
      funcId: '11',
      number: 2392,
      status: 1,
      openedAt: '2026-12-30 08:05:00',
      openingAmount: 105,
      salesTotal: 0,
      suppliesTotal: 0,
      withdrawalsTotal: 0,
      balance: 105,
    },
  };

  const closedStatus: OperatorStatus = {
    companyId: '1',
    userId: '9',
    funcId: '11',
    turn: null,
    cash: null,
  };

  const product: SaleProduct = {
    productId: '402',
    code: '000002',
    name: 'Açúcar',
    productType: '1',
    typeLabel: 'Simples',
    unit: 'UN',
    price: 5,
    averageCost: 4.2,
    stockQuantity: 40,
    components: [],
  };

  const detail: SaleDetail = {
    saleId: '500',
    number: 12,
    cashId: '300',
    cashNumber: 2392,
    soldAt: '2026-12-30 10:15:00',
    customerId: '77',
    customerName: 'Cliente <Teste>',
    customerDocument: '12345678901',
    amount: 10,
    increase: 0,
    discount: 0,
    total: 10,
    status: 1,
    emissionStatus: 0,
    fiscalDocType: 1,
    observations: null,
    items: [
      {
        itemId: '900',
        productId: '402',
        productCode: '000002',
        productName: 'Açúcar <Tipo>',
        sequence: 1,
        unitPrice: 5,
        quantity: 2,
        amount: 10,
        increase: 0,
        discount: 0,
        total: 10,
        status: 1,
      },
    ],
    payments: [
      {
        paymentId: '910',
        currencyId: '101',
        currencyName: 'DINHEIRO',
        currencyType: 1,
        voucherId: null,
        amount: 10,
        change: 0,
        nsu: null,
        installments: 0,
      },
    ],
  };

  function authenticatedWith(permissions: string[]): void {
    userSignal.set({
      id: 9,
      userName: 'operador',
      displayName: 'Operador',
      companyId: 1,
      roles: [],
      permissions,
    });
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function createPage(): void {
    fixture.destroy();
    fixture = TestBed.createComponent(SalePageComponent);
    fixture.detectChanges();
  }

  function flushReady(status: OperatorStatus = openStatus, saleLookups = lookups): void {
    httpTesting.expectOne('/api/v1/pdv/venda/lookups').flush(saleLookups);
    httpTesting.expectOne('/api/v1/pdv/operator/status').flush(status);
    fixture.detectChanges();
  }

  function setInput(selector: string, value: string): void {
    const input = element().querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function ensureNewSaleMode(): void {
    if (element().querySelector('#sale-product-query') !== null) {
      return;
    }

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2' }));
    fixture.detectChanges();
  }

  function searchProduct(query: string, quantity = '1'): void {
    ensureNewSaleMode();
    setInput('#sale-product-query', query);
    setInput('#sale-item-quantity', quantity);
    element().querySelector('form.product-form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  function addCashPayment(amount: string): void {
    element().querySelector<HTMLButtonElement>('[data-action="open-payment"]')!.click();
    fixture.detectChanges();
    element().querySelector<HTMLButtonElement>('[data-currency-option="101"]')!.click();
    fixture.detectChanges();
    setInput('#payment-amount', amount);
    element().querySelector<HTMLFormElement>('.payment-form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    element().querySelector<HTMLButtonElement>('[data-action="confirm-payment"]')!.click();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [SalePageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SalePageComponent);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('shows forbidden without calling the API when no sale tag is present', () => {
    expect(element().querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para operar a venda',
    );
    httpTesting.expectNone('/api/v1/pdv/venda/lookups');
  });

  it('shows a warning when there is no open cash', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady(closedStatus);

    expect(element().querySelector('[data-state="no-cash"]')?.textContent).toContain(
      'Não existe um caixa aberto',
    );
    expect(element().querySelector('form.product-form')).toBeNull();
  });

  it('searches a product and adds it to the cart when there is a single match', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();

    searchProduct('000002', '2');
    httpTesting.expectOne('/api/v1/pdv/venda/produtos?q=000002').flush([product]);
    fixture.detectChanges();

    expect(element().querySelector('[data-cart-line="402"]')?.textContent).toContain('Açúcar');
    expect(element().querySelector('[data-line-total]')?.textContent?.trim()).toBe('10,00');
    expect(element().querySelector('[data-subtotal]')?.textContent?.trim()).toBe('10,00');
    expect(element().querySelector('[data-total]')?.textContent?.trim()).toBe('10,00');
    expect(element().querySelector<HTMLInputElement>('#sale-product-query')!.value).toBe('');
    expect(element().querySelector<HTMLInputElement>('#sale-item-quantity')!.value).toBe('1');
  });

  it('lists multiple matches and adds the selected product', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();

    searchProduct('cafe');
    httpTesting.expectOne('/api/v1/pdv/venda/produtos?q=cafe').flush([
      product,
      { ...product, productId: '403', code: '000003', name: 'Café', price: 8, typeLabel: 'Simples' },
    ]);
    fixture.detectChanges();

    const options = element().querySelectorAll<HTMLButtonElement>('[data-product-option]');
    expect(options.length).toBe(2);
    options[1].click();
    fixture.detectChanges();

    expect(element().querySelector('[data-cart-line="403"]')?.textContent).toContain('Café');
    expect(element().querySelector('[data-empty-cart]')).toBeNull();
  });

  it('reports missing products and invalid quantities', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();

    searchProduct('000002', 'abc');
    expect(element().querySelector('[data-search-message]')?.textContent).toContain(
      'Quantidade inválida',
    );
    httpTesting.expectNone('/api/v1/pdv/venda/produtos?q=000002');

    searchProduct('000002', '1');
    httpTesting
      .expectOne('/api/v1/pdv/venda/produtos?q=000002')
      .flush([], { status: 200, statusText: 'OK' });
    fixture.detectChanges();
    expect(element().querySelector('[data-search-message]')?.textContent).toContain(
      'Produto não localizado',
    );
  });

  it('blocks sales above the available stock when negative stock is not allowed', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady(openStatus, { ...lookups, negativeStockAllowed: false });

    searchProduct('000002', '50');
    httpTesting
      .expectOne('/api/v1/pdv/venda/produtos?q=000002')
      .flush([{ ...product, stockQuantity: 40 }]);
    fixture.detectChanges();

    expect(element().querySelector('[data-search-message]')?.textContent).toContain(
      'Não há estoque disponível',
    );
    expect(element().querySelector('[data-cart-line="402"]')).toBeNull();
  });

  it('requires the item cancellation tag to remove items', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();

    searchProduct('000002');
    httpTesting.expectOne('/api/v1/pdv/venda/produtos?q=000002').flush([product]);
    fixture.detectChanges();
    expect(element().querySelector('[data-action="remove-item"]')).toBeNull();

    authenticatedWith(['TAG:2143', 'TAG:2147']);
    createPage();
    flushReady();
    searchProduct('000002');
    httpTesting.expectOne('/api/v1/pdv/venda/produtos?q=000002').flush([product]);
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-action="remove-item"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-cart-line="402"]')).toBeNull();
    expect(element().querySelector('[data-empty-cart]')).not.toBeNull();
  });

  it('shows increase and discount only with their tags and keeps them exclusive', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();
    expect(element().querySelector('[data-input="increase"]')).toBeNull();
    expect(element().querySelector('[data-input="discount"]')).toBeNull();

    authenticatedWith(['TAG:2143', 'TAG:2148', 'TAG:2149']);
    createPage();
    flushReady();
    searchProduct('000002');
    httpTesting.expectOne('/api/v1/pdv/venda/produtos?q=000002').flush([product]);
    fixture.detectChanges();

    const increase = element().querySelector<HTMLInputElement>('[data-input="increase"]')!;
    increase.value = '5,00';
    increase.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(element().querySelector('[data-total]')?.textContent?.trim()).toBe('10,00');

    const discount = element().querySelector<HTMLInputElement>('[data-input="discount"]')!;
    discount.value = '2,00';
    discount.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(element().querySelector('[data-total]')?.textContent?.trim()).toBe('3,00');
    expect(element().querySelector<HTMLInputElement>('[data-input="increase"]')!.value).toBe('');
  });

  it('searches and selects a customer', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();
    ensureNewSaleMode();

    setInput('#sale-customer-query', 'Cliente');
    element().querySelector('form.customer-form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    httpTesting.expectOne('/api/v1/pdv/venda/clientes?q=Cliente').flush([
      { customerId: '77', code: '000054', name: 'Cliente Teste', document: '12345678901' },
    ]);
    fixture.detectChanges();

    expect(element().querySelector('[data-selected-customer]')?.textContent).toContain(
      'Cliente Teste',
    );
    expect(element().querySelector<HTMLInputElement>('#sale-customer-document')!.value).toBe(
      '12345678901',
    );

    element().querySelector<HTMLButtonElement>('[data-action="clear-customer"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-selected-customer]')).toBeNull();
  });

  it('completes a sale, resets the cart and loads the sale detail', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();

    searchProduct('000002', '2');
    httpTesting.expectOne('/api/v1/pdv/venda/produtos?q=000002').flush([product]);
    fixture.detectChanges();
    addCashPayment('10,00');

    expect(element().querySelector('[data-paid]')?.textContent?.trim()).toBe('10,00');
    expect(element().querySelector<HTMLButtonElement>('[data-action="finish-sale"]')!.disabled).toBe(
      false,
    );

    element().querySelector<HTMLButtonElement>('[data-action="finish-sale"]')!.click();
    fixture.detectChanges();

    const request = httpTesting.expectOne('/api/v1/pdv/venda');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      increase: 0,
      discount: 0,
      items: [{ productId: '402', quantity: 2 }],
      payments: [{ currencyId: '101', amount: 10 }],
    });
    request.flush({ saleId: '500', number: 12, total: 10, change: 0 });
    fixture.detectChanges();

    expect(element().querySelector('[data-success-message]')?.textContent).toContain(
      'Venda nº 12 registrada.',
    );
    expect(element().querySelector('[data-completed-sale]')?.textContent).toContain(
      'Venda nº 12 registrada',
    );
    expect(element().querySelector('[data-idle-screen]')).not.toBeNull();
    expect(element().querySelector('form.product-form')).toBeNull();
    expect(element().querySelector<HTMLButtonElement>('[data-action="print-receipt"]')!.disabled).toBe(
      true,
    );

    httpTesting.expectOne('/api/v1/pdv/venda/500').flush(detail);
    fixture.detectChanges();
    expect(element().querySelector<HTMLButtonElement>('[data-action="print-receipt"]')!.disabled).toBe(
      false,
    );
  });

  it('maps sale completion errors to friendly messages', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();

    searchProduct('000002');
    httpTesting.expectOne('/api/v1/pdv/venda/produtos?q=000002').flush([product]);
    fixture.detectChanges();
    addCashPayment('5,00');

    element().querySelector<HTMLButtonElement>('[data-action="finish-sale"]')!.click();
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/pdv/venda')
      .flush(
        {
          error: 'INSUFFICIENT_STOCK',
          productId: '402',
          productName: 'Açúcar',
          availableQuantity: 0.5,
        },
        { status: 409, statusText: 'Conflict' },
      );
    fixture.detectChanges();

    expect(element().querySelector('[data-error-message]')?.textContent).toContain(
      'Estoque insuficiente para Açúcar (disponível: 0,500).',
    );
  });

  it('prevents finishing without payment coverage', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();

    searchProduct('000002');
    httpTesting.expectOne('/api/v1/pdv/venda/produtos?q=000002').flush([product]);
    fixture.detectChanges();

    expect(element().querySelector<HTMLButtonElement>('[data-action="finish-sale"]')!.disabled).toBe(
      true,
    );
  });

  it('blocks the sale panel for read-only sale users but keeps the lookup', () => {
    authenticatedWith(['TAG:2144']);
    createPage();
    flushReady();

    expect(element().querySelector('[data-readonly-note]')?.textContent).toContain(
      'não permite registrar vendas',
    );
    expect(element().querySelector('form.product-form')).toBeNull();
    expect(element().querySelector('#sale-lookup-id')).not.toBeNull();
  });

  it('looks up a sale and reports when it is not found', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();

    setInput('#sale-lookup-id', '13');
    element().querySelector('form.lookup-form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/pdv/venda/numero/13')
      .flush({ error: 'SALE_NOT_FOUND' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    expect(element().querySelector('[data-lookup-error]')?.textContent).toContain(
      'Venda nº 13 não encontrada no caixa aberto.',
    );
  });

  it('validates the sequential number and reports when there is no open cash', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();

    setInput('#sale-lookup-id', 'abc');
    element().querySelector('form.lookup-form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(element().querySelector('[data-lookup-error]')?.textContent).toContain(
      'Informe o número sequencial da venda no caixa aberto',
    );
    httpTesting.expectNone('/api/v1/pdv/venda/numero/abc');

    setInput('#sale-lookup-id', '0');
    element().querySelector('form.lookup-form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(element().querySelector('[data-lookup-error]')?.textContent).toContain(
      'Informe o número sequencial da venda no caixa aberto',
    );

    setInput('#sale-lookup-id', '3');
    element().querySelector('form.lookup-form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/pdv/venda/numero/3')
      .flush({ error: 'CASH_NOT_OPEN' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(element().querySelector('[data-lookup-error]')?.textContent).toContain(
      'Não existe caixa aberto para este operador',
    );
  });

  it('labels the lookup as the sequential number of the open cash', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();

    const label = element().querySelector('form.lookup-form label');
    expect(label?.textContent).toContain('Nº sequencial da venda no caixa aberto');
    expect(label?.textContent).toContain('caixa nº 2392');
  });

  it('clears the lookup fields, detail and errors with the Limpar button', () => {
    authenticatedWith(['TAG:2143', 'TAG:2144']);
    createPage();
    flushReady();

    const clearButton = () =>
      element().querySelector<HTMLButtonElement>('[data-action="clear-lookup"]')!;

    expect(clearButton().disabled).toBe(true);

    setInput('#sale-lookup-id', '12');
    expect(clearButton().disabled).toBe(false);
    element().querySelector('form.lookup-form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/pdv/venda/numero/12').flush(detail);
    fixture.detectChanges();
    expect(element().querySelector('[data-sale-detail]')).not.toBeNull();

    element().querySelector<HTMLButtonElement>('[data-action="open-cancel-sale"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('app-cancel-sale-dialog')).not.toBeNull();

    clearButton().click();
    fixture.detectChanges();

    expect(element().querySelector<HTMLInputElement>('#sale-lookup-id')!.value).toBe('');
    expect(element().querySelector('[data-sale-detail]')).toBeNull();
    expect(element().querySelector('[data-lookup-error]')).toBeNull();
    expect(element().querySelector('app-cancel-sale-dialog')).toBeNull();
    expect(document.activeElement).toBe(element().querySelector('#sale-lookup-id'));
    expect(clearButton().disabled).toBe(true);
  });

  it('clears a lookup error with the Limpar button and cancels an in-flight lookup', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();

    setInput('#sale-lookup-id', 'abc');
    element().querySelector('form.lookup-form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(element().querySelector('[data-lookup-error]')).not.toBeNull();

    element().querySelector<HTMLButtonElement>('[data-action="clear-lookup"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-lookup-error]')).toBeNull();
    expect(element().querySelector<HTMLInputElement>('#sale-lookup-id')!.value).toBe('');

    setInput('#sale-lookup-id', '12');
    element().querySelector('form.lookup-form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    const pending = httpTesting.expectOne('/api/v1/pdv/venda/numero/12');
    element().querySelector<HTMLButtonElement>('[data-action="clear-lookup"]')!.click();
    fixture.detectChanges();

    expect(pending.cancelled).toBe(true);
    expect(element().querySelector<HTMLButtonElement>('[data-action="lookup-sale"]')!.disabled).toBe(
      false,
    );
    expect(element().querySelector('[data-sale-detail]')).toBeNull();
    expect(element().querySelector<HTMLInputElement>('#sale-lookup-id')!.value).toBe('');
  });

  it('cancels an active sale through the dialog', () => {
    authenticatedWith(['TAG:2143', 'TAG:2144']);
    createPage();
    flushReady();

    setInput('#sale-lookup-id', '12');
    element().querySelector('form.lookup-form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/pdv/venda/numero/12').flush(detail);
    fixture.detectChanges();

    expect(element().querySelector('[data-sale-status]')?.textContent).toContain('Ativa');
    element().querySelector<HTMLButtonElement>('[data-action="open-cancel-sale"]')!.click();
    fixture.detectChanges();

    const textarea = element().querySelector<HTMLTextAreaElement>('#cancel-sale-reason')!;
    textarea.value = 'Cancelamento por erro de digitacao';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    element().querySelector('app-cancel-sale-dialog form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const request = httpTesting.expectOne('/api/v1/pdv/venda/500/cancelar');
    expect(request.request.body).toEqual({ reason: 'Cancelamento por erro de digitacao' });
    request.flush({ saleId: '500', number: 12, status: 'cancelled' });
    fixture.detectChanges();

    expect(element().querySelector('[data-success-message]')?.textContent).toContain(
      'Venda nº 12 cancelada com sucesso.',
    );
    httpTesting
      .expectOne('/api/v1/pdv/venda/500')
      .flush({ ...detail, status: 0 });
    fixture.detectChanges();
    expect(element().querySelector('[data-sale-status]')?.textContent).toContain('Cancelada');
    expect(
      element().querySelector<HTMLButtonElement>('[data-action="open-cancel-sale"]')!.disabled,
    ).toBe(true);
  });

  it('shows the cancel error inside the dialog', () => {
    authenticatedWith(['TAG:2143', 'TAG:2144']);
    createPage();
    flushReady();

    setInput('#sale-lookup-id', '12');
    element().querySelector('form.lookup-form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/pdv/venda/numero/12').flush(detail);
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-action="open-cancel-sale"]')!.click();
    fixture.detectChanges();
    const textarea = element().querySelector<HTMLTextAreaElement>('#cancel-sale-reason')!;
    textarea.value = 'Cancelamento por erro de digitacao';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    element().querySelector('app-cancel-sale-dialog form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    httpTesting
      .expectOne('/api/v1/pdv/venda/500/cancelar')
      .flush(
        { error: 'SALE_HAS_FISCAL_DOCUMENT', fiscalDocumentType: 1 },
        { status: 409, statusText: 'Conflict' },
      );
    fixture.detectChanges();

    expect(element().querySelector('[data-cancel-error]')?.textContent).toContain('NFC-e emitida');
  });

  it('prints the sale receipt escaping the content', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();

    setInput('#sale-lookup-id', '12');
    element().querySelector('form.lookup-form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/pdv/venda/numero/12').flush(detail);
    fixture.detectChanges();

    const originalOpen = window.open;
    let written = '';
    let printed = false;
    const fakeWindow = {
      document: {
        open: () => undefined,
        write: (value: string) => {
          written += value;
        },
        close: () => undefined,
      },
      focus: () => undefined,
      print: () => {
        printed = true;
      },
    };
    window.open = (() => fakeWindow) as unknown as typeof window.open;
    try {
      element().querySelector<HTMLButtonElement>('[data-action="print-detail"]')!.click();
      fixture.detectChanges();

      expect(printed).toBe(true);
      expect(written).toContain('CUPOM NÃO FISCAL');
      expect(written).toContain('Açúcar &lt;Tipo&gt;');
      expect(written).not.toContain('Açúcar <Tipo>');
      expect(written).toContain('Cliente &lt;Teste&gt;');
      expect(written).toContain('10,00');
    } finally {
      window.open = originalOpen;
    }
  });

  it('shows an error when the print window is blocked', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();

    setInput('#sale-lookup-id', '12');
    element().querySelector('form.lookup-form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/pdv/venda/numero/12').flush(detail);
    fixture.detectChanges();

    const originalOpen = window.open;
    window.open = (() => null) as unknown as typeof window.open;
    try {
      element().querySelector<HTMLButtonElement>('[data-action="print-detail"]')!.click();
      fixture.detectChanges();

      expect(element().querySelector('[data-receipt-error]')?.textContent).toContain(
        'bloqueador de pop-ups',
      );
    } finally {
      window.open = originalOpen;
    }
  });

  it('focuses the product, quantity and customer fields with F5, F8 and F3', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();
    ensureNewSaleMode();

    const productInput = element().querySelector<HTMLInputElement>('#sale-product-query')!;
    const quantityInput = element().querySelector<HTMLInputElement>('#sale-item-quantity')!;
    const customerInput = element().querySelector<HTMLInputElement>('#sale-customer-query')!;

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F5' }));
    expect(document.activeElement).toBe(productInput);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F8' }));
    expect(document.activeElement).toBe(quantityInput);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F3' }));
    expect(document.activeElement).toBe(customerInput);
  });

  it('opens the payment dialog with F10 and confirms the payment with F10', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();

    searchProduct('000002');
    httpTesting.expectOne('/api/v1/pdv/venda/produtos?q=000002').flush([product]);
    fixture.detectChanges();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F10' }));
    fixture.detectChanges();
    expect(element().querySelector('app-payment-dialog')).not.toBeNull();

    element().querySelector<HTMLButtonElement>('[data-currency-option="101"]')!.click();
    fixture.detectChanges();
    element().querySelector<HTMLFormElement>('.payment-form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F10' }));
    fixture.detectChanges();
    expect(element().querySelector('app-payment-dialog')).toBeNull();
    expect(element().querySelector('[data-paid]')?.textContent?.trim()).toBe('5,00');
  });

  it('cancels the last item with F7 when the item cancellation tag is present', () => {
    authenticatedWith(['TAG:2143', 'TAG:2147']);
    createPage();
    flushReady();

    searchProduct('000002');
    httpTesting.expectOne('/api/v1/pdv/venda/produtos?q=000002').flush([product]);
    fixture.detectChanges();
    expect(element().querySelector('[data-cart-line="402"]')).not.toBeNull();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F7' }));
    fixture.detectChanges();
    expect(element().querySelector('[data-cart-line="402"]')).toBeNull();
    expect(element().querySelector('[data-empty-cart]')).not.toBeNull();
  });

  it('blocks F7 without the item cancellation tag', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();

    searchProduct('000002');
    httpTesting.expectOne('/api/v1/pdv/venda/produtos?q=000002').flush([product]);
    fixture.detectChanges();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F7' }));
    fixture.detectChanges();
    expect(element().querySelector('[data-error-message]')?.textContent).toContain(
      'Sem permissão para cancelar item da venda',
    );
    expect(element().querySelector('[data-cart-line="402"]')).not.toBeNull();
  });

  it('cancels the sale in progress with F11 after confirmation', () => {
    authenticatedWith(['TAG:2143', 'TAG:2144']);
    createPage();
    flushReady();

    searchProduct('000002');
    httpTesting.expectOne('/api/v1/pdv/venda/produtos?q=000002').flush([product]);
    fixture.detectChanges();

    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    try {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F11' }));
      fixture.detectChanges();
      expect(element().querySelector('[data-cart-line="402"]')).not.toBeNull();

      confirm.mockReturnValue(true);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F11' }));
      fixture.detectChanges();
      expect(element().querySelector('[data-cart-line="402"]')).toBeNull();
      expect(element().querySelector('[data-success-message]')?.textContent).toContain(
        'Venda em andamento cancelada',
      );
    } finally {
      confirm.mockRestore();
    }
  });

  it('navigates back with F12 only when there is no sale in progress', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();

    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    try {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F12' }));
      expect(navigate).toHaveBeenCalledWith('/operations');

      navigate.mockClear();
      searchProduct('000002');
      httpTesting.expectOne('/api/v1/pdv/venda/produtos?q=000002').flush([product]);
      fixture.detectChanges();

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F12' }));
      fixture.detectChanges();
      expect(navigate).not.toHaveBeenCalled();
      expect(element().querySelector('[data-error-message]')?.textContent).toContain(
        'Existe uma venda em andamento',
      );
    } finally {
      navigate.mockRestore();
    }
  });

  it('shows the free cash mode before any sale starts', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();

    const banner = element().querySelector('[data-sale-mode]')!;
    expect(banner.getAttribute('data-sale-mode')).toBe('idle');
    expect(banner.textContent).toContain('Caixa livre');
    expect(banner.textContent).toContain('Nenhuma venda em andamento');
  });

  it('enters new sale mode with F2 and blocks a second new sale while one is in progress', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2' }));
    fixture.detectChanges();
    let banner = element().querySelector('[data-sale-mode]')!;
    expect(banner.getAttribute('data-sale-mode')).toBe('new');
    expect(banner.textContent).toContain('Nova venda em andamento');
    expect(banner.textContent).toContain('Nenhum item lançado');

    searchProduct('000002', '2');
    httpTesting.expectOne('/api/v1/pdv/venda/produtos?q=000002').flush([product]);
    fixture.detectChanges();
    banner = element().querySelector('[data-sale-mode]')!;
    expect(banner.textContent).toContain('2 itens');
    expect(banner.textContent).toContain('10,00');

    element().querySelector<HTMLButtonElement>('[data-action="start-new-sale"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-error-message]')?.textContent).toContain(
      'Já existe uma venda em andamento',
    );
    expect(element().querySelector('[data-cart-line="402"]')).not.toBeNull();
    expect(element().querySelector('[data-sale-mode]')!.getAttribute('data-sale-mode')).toBe('new');
  });

  it('cancels the new sale from the mode banner and returns to free cash', () => {
    authenticatedWith(['TAG:2143', 'TAG:2144']);
    createPage();
    flushReady();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2' }));
    fixture.detectChanges();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    try {
      element().querySelector<HTMLButtonElement>('[data-action="cancel-sale-banner"]')!.click();
      fixture.detectChanges();
      expect(confirm).toHaveBeenCalled();
    } finally {
      confirm.mockRestore();
    }

    const banner = element().querySelector('[data-sale-mode]')!;
    expect(banner.getAttribute('data-sale-mode')).toBe('idle');
    expect(element().querySelector('[data-action="cancel-sale-banner"]')).toBeNull();
  });

  it('switches from the completed sale to a new sale with the Nova venda button', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();

    searchProduct('000002', '2');
    httpTesting.expectOne('/api/v1/pdv/venda/produtos?q=000002').flush([product]);
    fixture.detectChanges();
    addCashPayment('10,00');

    element().querySelector<HTMLButtonElement>('[data-action="finish-sale"]')!.click();
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/pdv/venda')
      .flush({ saleId: '500', number: 12, total: 10, change: 0 });
    fixture.detectChanges();

    let banner = element().querySelector('[data-sale-mode]')!;
    expect(banner.getAttribute('data-sale-mode')).toBe('completed');
    expect(banner.textContent).toContain('Venda nº 12 registrada');

    httpTesting.expectOne('/api/v1/pdv/venda/500').flush(detail);
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-action="new-sale-after-complete"]')!.click();
    fixture.detectChanges();
    banner = element().querySelector('[data-sale-mode]')!;
    expect(banner.getAttribute('data-sale-mode')).toBe('new');
    expect(banner.textContent).toContain('Nova venda em andamento');
  });

  it('shows the read-only mode text without sale permission', () => {
    authenticatedWith(['TAG:2144']);
    createPage();
    flushReady();

    const banner = element().querySelector('[data-sale-mode]')!;
    expect(banner.getAttribute('data-sale-mode')).toBe('idle');
    expect(banner.textContent).toContain('Modo consulta');
    expect(element().querySelector('[data-action="cancel-sale-banner"]')).toBeNull();
  });

  it('shows the sale start screen instead of the sale layout when idle', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();

    const start = element().querySelector('[data-idle-screen]');
    expect(start).not.toBeNull();
    expect(start!.getAttribute('data-start-mode')).toBe('idle');
    expect(start!.querySelector('[data-start-title]')?.textContent).toContain(
      'Pronto para atender',
    );
    expect(start!.querySelector('[data-start-operator]')?.textContent).toContain('Operador');
    expect(start!.querySelector('[data-start-context]')?.textContent).toContain('nº 2392');
    expect(start!.querySelector('[data-start-context]')?.textContent).toContain('nº 7');
    expect(start!.querySelector('[data-action="start-sale"]')).not.toBeNull();
    expect(element().querySelector('form.product-form')).toBeNull();
    expect(element().querySelector('#sale-item-quantity')).toBeNull();
    expect(element().querySelector('#sale-lookup-id')).not.toBeNull();
  });

  it('focuses the quick start input with F5 while idle and guides F3', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F5' }));
    expect(document.activeElement).toBe(
      element().querySelector<HTMLInputElement>('#sale-quick-query'),
    );

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F3' }));
    fixture.detectChanges();
    expect(element().querySelector('[data-error-message]')?.textContent).toContain(
      'Inicie uma nova venda (F2) para identificar o cliente',
    );
  });

  it('starts a sale and adds the product from the quick start field', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();

    setInput('#sale-quick-query', '000002');
    element().querySelector('form.quick-start-form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(element().querySelector('[data-idle-screen]')).toBeNull();
    expect(element().querySelector('[data-sale-mode]')!.getAttribute('data-sale-mode')).toBe('new');

    httpTesting.expectOne('/api/v1/pdv/venda/produtos?q=000002').flush([product]);
    fixture.detectChanges();
    expect(element().querySelector('[data-cart-line="402"]')).not.toBeNull();
    expect(element().querySelector<HTMLInputElement>('#sale-product-query')!.value).toBe('');
  });

  it('requires a code in the quick start field without leaving the start screen', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();

    element().querySelector('form.quick-start-form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(element().querySelector('[data-idle-screen]')).not.toBeNull();
    expect(element().querySelector('[data-idle-screen] [data-search-message]')?.textContent).toContain(
      'Informe o código, código de barras ou descrição do produto',
    );
    httpTesting.expectNone('/api/v1/pdv/venda/produtos?q=');
  });

  it('lists multiple quick start matches in the sale layout', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();

    setInput('#sale-quick-query', 'cafe');
    element().querySelector('form.quick-start-form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/pdv/venda/produtos?q=cafe').flush([
      product,
      { ...product, productId: '403', code: '000003', name: 'Café', price: 8 },
    ]);
    fixture.detectChanges();

    expect(element().querySelector('[data-idle-screen]')).toBeNull();
    const options = element().querySelectorAll<HTMLButtonElement>('[data-product-option]');
    expect(options.length).toBe(2);
    options[1].click();
    fixture.detectChanges();
    expect(element().querySelector('[data-cart-line="403"]')?.textContent).toContain('Café');
  });

  it('returns to the start screen after the sale is completed', () => {
    authenticatedWith(['TAG:2143']);
    createPage();
    flushReady();

    searchProduct('000002', '2');
    httpTesting.expectOne('/api/v1/pdv/venda/produtos?q=000002').flush([product]);
    fixture.detectChanges();
    addCashPayment('10,00');

    element().querySelector<HTMLButtonElement>('[data-action="finish-sale"]')!.click();
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/pdv/venda')
      .flush({ saleId: '500', number: 12, total: 10, change: 0 });
    fixture.detectChanges();

    const start = element().querySelector('[data-idle-screen]')!;
    expect(start.getAttribute('data-start-mode')).toBe('completed');
    expect(start.querySelector('[data-start-title]')?.textContent).toContain(
      'Pronto para o próximo cliente',
    );
    expect(start.querySelector('[data-completed-sale]')).not.toBeNull();
    expect(element().querySelector('form.product-form')).toBeNull();

    httpTesting.expectOne('/api/v1/pdv/venda/500').flush(detail);
    fixture.detectChanges();
  });
});
