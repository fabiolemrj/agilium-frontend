import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProductRecordsDialogComponent } from './product-records-dialog.component';

describe('ProductRecordsDialogComponent', () => {
  let fixture: ComponentFixture<ProductRecordsDialogComponent>;
  let httpTesting: HttpTestingController;
  let cancelled: boolean;

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function create(
    kind: 'stock' | 'price-history' | 'client-prices',
    price = 10.5,
    canUpdate = false,
  ): void {
    fixture = TestBed.createComponent(ProductRecordsDialogComponent);
    fixture.componentRef.setInput('productId', '101');
    fixture.componentRef.setInput('productLabel', '000001 — Alpha Product');
    fixture.componentRef.setInput('productPrice', price);
    fixture.componentRef.setInput('kind', kind);
    fixture.componentRef.setInput('canUpdate', canUpdate);
    fixture.componentInstance.cancelled.subscribe(() => (cancelled = true));
    fixture.detectChanges();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ProductRecordsDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    httpTesting = TestBed.inject(HttpTestingController);
    cancelled = false;
  });

  afterEach(() => httpTesting.verify());

  it('lists stock movements ordered as returned by the API', () => {
    create('stock');
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();
    expect(element().textContent).toContain('000001 — Alpha Product');

    httpTesting.expectOne('/api/v1/products/101/stock-movements').flush([
      {
        id: '7002',
        movedAt: '2026-12-22T15:30:00Z',
        userName: 'tester',
        type: 2,
        description: 'Venda 000010',
        quantity: 2.5,
        stockName: 'Almoxarifado',
      },
      {
        id: '7001',
        movedAt: null,
        userName: null,
        type: 3,
        description: null,
        quantity: 10,
        stockName: null,
      },
      {
        id: '7000',
        movedAt: null,
        userName: null,
        type: 9,
        description: null,
        quantity: 0,
        stockName: null,
      },
    ]);
    fixture.detectChanges();

    expect(element().textContent).toContain('Movimentação de estoque');
    const first = element().querySelector('[data-stock-row="7002"]')?.textContent ?? '';
    expect(first).toContain('Saída');
    expect(first).toContain('Venda 000010');
    expect(first).toContain('2,50');
    expect(first).toContain('Almoxarifado');
    expect(first).toContain('tester');
    const second = element().querySelector('[data-stock-row="7001"]')?.textContent ?? '';
    expect(second).toContain('Transferência');
    expect(second).toContain('10,00');
    expect(element().querySelector('[data-stock-row="7000"]')?.textContent).toContain(
      'Indefinido',
    );
  });

  it('lists price history with previous and new prices', () => {
    create('price-history');
    httpTesting.expectOne('/api/v1/products/101/price-history').flush([
      {
        id: '8001',
        userName: 'tester',
        newPrice: 10.5,
        oldPrice: 9.5,
        changedAt: '2026-12-21T16:45:00Z',
      },
    ]);
    fixture.detectChanges();

    expect(element().textContent).toContain('Histórico de preços');
    const row = element().querySelector('[data-price-row="8001"]')?.textContent ?? '';
    expect(row).toContain('tester');
    expect(row).toContain('9,50');
    expect(row).toContain('10,50');
  });

  it('lists client prices calculating the charge value like the legacy form', () => {
    create('client-prices', 10.5);
    httpTesting.expectOne('/api/v1/products/101/client-prices').flush([
      {
        id: '9502',
        clientId: '501',
        clientName: 'Cliente A',
        differenceType: 2,
        valueType: 2,
        value: 5,
        userName: 'tester',
        createdAt: '2026-12-23T09:30:00Z',
      },
      {
        id: '9501',
        clientId: '502',
        clientName: 'Cliente B',
        differenceType: 1,
        valueType: 1,
        value: 10,
        userName: 'tester',
        createdAt: null,
      },
      {
        id: '9500',
        clientId: '503',
        clientName: null,
        differenceType: 9,
        valueType: 9,
        value: 0,
        userName: null,
        createdAt: null,
      },
    ]);
    fixture.detectChanges();

    expect(element().textContent).toContain('Preços diferenciados por cliente');
    expect(element().querySelector('#client-price-client')).toBeNull();
    expect(element().querySelector('[data-remove-client-price]')).toBeNull();
    const increase = element().querySelector('[data-client-price-row="9502"]')?.textContent ?? '';
    expect(increase).toContain('Cliente A');
    expect(increase).toContain('Acréscimo');
    expect(increase).toContain('Valor');
    expect(increase).toContain('15,50');

    const discount = element().querySelector('[data-client-price-row="9501"]')?.textContent ?? '';
    expect(discount).toContain('Desconto');
    expect(discount).toContain('Percentual');
    expect(discount).toContain('10,00 %');
    expect(discount).toContain('9,45');

    const unknown = element().querySelector('[data-client-price-row="9500"]')?.textContent ?? '';
    expect(unknown).toContain('503');
    expect(unknown).toContain('Indefinido');
    expect(unknown).toContain('—');
  });

  it('adds and removes client prices following the legacy discount rules', () => {
    create('client-prices', 10.5, true);
    httpTesting.expectOne('/api/v1/products/101/client-lookups').flush([
      { id: '501', name: 'Cliente A' },
      { id: '502', name: 'Cliente B' },
    ]);
    httpTesting.expectOne('/api/v1/products/101/client-prices').flush([
      {
        id: '9501',
        clientId: '502',
        clientName: 'Cliente B',
        differenceType: 1,
        valueType: 1,
        value: 10,
        userName: 'tester',
        createdAt: null,
      },
    ]);
    fixture.detectChanges();

    expect(element().querySelector('[data-remove-client-price="9501"]')).not.toBeNull();
    expect(element().querySelector('#client-price-client')).not.toBeNull();

    const submit = (): void => {
      element().querySelector<HTMLButtonElement>('[data-action="add-client-price"]')!.click();
      fixture.detectChanges();
    };
    const setSelectValue = (selector: string, value: string): void => {
      const select = element().querySelector<HTMLSelectElement>(selector)!;
      select.value = value;
      select.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    };
    const setValue = (value: string): void => {
      const input = element().querySelector<HTMLInputElement>('#client-price-value')!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };

    submit();
    httpTesting.expectNone('/api/v1/products/101/client-prices');
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Selecione um cliente',
    );

    setSelectValue('#client-price-client', '501');
    submit();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Preencha o valor',
    );

    setValue('100');
    submit();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'não pode ser maior ou igual a 100%',
    );

    setSelectValue('#client-price-value-type', '2');
    setValue('10.5');
    submit();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'preço do produto (10,50)',
    );

    setValue('10');
    submit();
    const created = httpTesting.expectOne('/api/v1/products/101/client-prices');
    expect(created.request.method).toBe('POST');
    expect(created.request.body).toEqual({
      clientId: '501',
      differenceType: 1,
      valueType: 2,
      value: 10,
    });
    created.flush({ id: '9601' });
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/products/101/client-prices').flush([
      {
        id: '9601',
        clientId: '501',
        clientName: 'Cliente A',
        differenceType: 1,
        valueType: 2,
        value: 10,
        userName: 'tester',
        createdAt: '2026-12-27T12:00:00Z',
      },
      {
        id: '9501',
        clientId: '502',
        clientName: 'Cliente B',
        differenceType: 1,
        valueType: 1,
        value: 10,
        userName: 'tester',
        createdAt: null,
      },
    ]);
    fixture.detectChanges();
    expect(element().querySelector<HTMLInputElement>('#client-price-value')?.value).toBe('');
    expect(element().querySelector('[data-client-price-row="9601"]')?.textContent).toContain(
      'Cliente A',
    );

    setValue('5');
    submit();
    const rejected = httpTesting.expectOne('/api/v1/products/101/client-prices');
    rejected.flush(
      { errors: { value: ['Discount too high'] } },
      { status: 400, statusText: 'Bad Request' },
    );
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Valor inválido',
    );

    const originalConfirm = window.confirm;
    let confirmed = false;
    window.confirm = () => confirmed;
    try {
      element().querySelector<HTMLButtonElement>('[data-remove-client-price="9601"]')!.click();
      fixture.detectChanges();
      httpTesting.expectNone('/api/v1/products/101/client-prices/9601');

      confirmed = true;
      element().querySelector<HTMLButtonElement>('[data-remove-client-price="9601"]')!.click();
      fixture.detectChanges();
      const removed = httpTesting.expectOne('/api/v1/products/101/client-prices/9601');
      expect(removed.request.method).toBe('DELETE');
      removed.flush(null);
      fixture.detectChanges();
      httpTesting.expectOne('/api/v1/products/101/client-prices').flush([]);
      fixture.detectChanges();
      expect(element().querySelector('[data-state="empty"]')).not.toBeNull();
      expect(element().querySelector('#client-price-client')).not.toBeNull();
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('shows explicit empty, forbidden and retry states and closes on escape', () => {
    create('stock');
    httpTesting.expectOne('/api/v1/products/101/stock-movements').flush([]);
    fixture.detectChanges();
    expect(element().querySelector('[data-state="empty"]')?.textContent).toContain(
      'Nenhum registro encontrado',
    );

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(cancelled).toBe(true);
    fixture.destroy();

    create('price-history');
    httpTesting
      .expectOne('/api/v1/products/101/price-history')
      .flush({ error: 'FORBIDDEN' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(element().querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar esta sublista',
    );
    fixture.destroy();

    create('client-prices');
    httpTesting
      .expectOne('/api/v1/products/101/client-prices')
      .flush({ error: 'BOOM' }, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(element().querySelector('[data-state="error"]')).not.toBeNull();

    element().querySelector<HTMLButtonElement>('[data-state="error"] button')!.click();
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/products/101/client-prices').flush([]);
    fixture.detectChanges();
    expect(element().querySelector('[data-state="empty"]')).not.toBeNull();
  });
});
