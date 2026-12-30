import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PurchaseFormDialogComponent } from './purchase-form-dialog.component';

describe('PurchaseFormDialogComponent', () => {
  let fixture: ComponentFixture<PurchaseFormDialogComponent>;
  let httpTesting: HttpTestingController;
  let saved: boolean | undefined;
  let cancelled: boolean;

  const lookups = {
    suppliers: [
      { id: '501', name: 'Distribuidora Alfa' },
      { id: '502', name: 'Atacado Beta' },
    ],
    shifts: [
      { id: '601', date: '2024-04-01T00:00:00', number: '12', label: '01/04/2024 - Nº 12' },
    ],
    stocks: [{ id: '701', description: 'Principal' }],
    units: [
      { sigla: 'UN', description: 'Unidade' },
      { sigla: 'CX', description: 'Caixa' },
    ],
  };

  const manualDetail = {
    purchaseId: '9002',
    code: '000107',
    status: 1,
    purchasedAt: '2024-04-01T00:00:00',
    createdAt: '2024-04-01T09:00:00',
    supplierId: '502',
    supplierName: 'Atacado Beta',
    shiftId: '601',
    shiftDate: '2024-04-01T00:00:00',
    shiftNumber: '12',
    documentType: 4,
    invoiceDate: '2024-04-01T00:00:00',
    invoiceNumber: '6603888',
    invoiceSerie: '1',
    invoiceKey: null,
    cfop: 1102,
    icmsWithheld: 0,
    icms: 1,
    ipi: 0,
    freight: 2,
    insurance: 0,
    others: 0,
    discount: 0,
    exemption: 0,
    totalProducts: 9,
    total: 12,
    observation: 'Compra de teste',
    imported: false,
    manifestStatus: 0,
    hasXml: false,
    items: [
      {
        itemId: '9201',
        productId: '801',
        productCode: '000001',
        productName: 'Gasolina Comum',
        description: 'GASOLINA',
        unit: 'UN',
        quantity: 1,
        relation: 1,
        unitPrice: 9,
        total: 9,
        costPrice: 9,
        stockId: '701',
        stockName: 'Principal',
        cfop: 1102,
        ean: null,
        ncm: null,
        cest: null,
        validity: null,
        newSalePrice: 0,
        productStatus: 1,
      },
    ],
  };

  const importedDetail = {
    ...manualDetail,
    purchaseId: '9004',
    code: '000109',
    imported: true,
    invoiceKey: '35240300000000000000550010000136911234567890',
  };

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function setInput(selector: string, value: string): void {
    const input = element().querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function setSelect(selector: string, value: string): void {
    const select = element().querySelector<HTMLSelectElement>(selector)!;
    select.value = value;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  function submit(): void {
    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  function flushLookups(): void {
    httpTesting.expectOne((candidate) => candidate.url === '/api/v1/purchases/lookups').flush(lookups);
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PurchaseFormDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    saved = undefined;
    cancelled = false;
    fixture = TestBed.createComponent(PurchaseFormDialogComponent);
    fixture.componentInstance.saved.subscribe((value) => (saved = value));
    fixture.componentInstance.cancelled.subscribe(() => (cancelled = true));
  });

  afterEach(() => httpTesting.verify());

  it('creates a manual purchase with defaults, product auto-fill and totals', () => {
    fixture.detectChanges();
    flushLookups();

    element().querySelector<HTMLButtonElement>('[data-action="add-item"]')!.click();
    fixture.detectChanges();

    expect(element().querySelector<HTMLInputElement>('[data-item-unit="1"]')!.value).toBe('UN');
    expect(element().querySelector<HTMLSelectElement>('[data-item-stock="1"]')!.value).toBe('701');

    setInput('#purchase-form-product-search', 'oleo');
    element().querySelector<HTMLButtonElement>('[data-action="search-products"]')!.click();
    fixture.detectChanges();
    const search = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/purchases/lookups/products',
    );
    expect(search.request.params.get('search')).toBe('oleo');
    search.flush([
      { id: '802', code: '000002', name: 'Óleo Lubrificante', relation: 12, price: 30 },
    ]);
    fixture.detectChanges();

    setSelect('[data-item-product="1"]', '802');
    expect(element().querySelector<HTMLInputElement>('[data-item-description="1"]')!.value).toBe(
      'Óleo Lubrificante',
    );
    expect(element().querySelector<HTMLInputElement>('[data-item-relation="1"]')!.value).toBe('12');

    setInput('[data-item-quantity="1"]', '2');
    setInput('[data-item-unit-price="1"]', '60');
    setSelect('#purchase-form-supplier', '501');
    setSelect('#purchase-form-shift', '601');
    setInput('[data-amount="freight"]', '5');
    setInput('[data-amount="discount"]', '2');
    fixture.detectChanges();

    expect(element().querySelector('[data-item-cost="1"]')?.textContent?.trim()).toBe('5,00');
    expect(element().querySelector('[data-item-total="1"]')?.textContent?.trim()).toBe('120,00');
    expect(element().querySelector('[data-purchase-totals]')?.textContent).toContain('R$ 123,00');

    submit();

    const request = httpTesting.expectOne('/api/v1/purchases');
    expect(request.request.method).toBe('POST');
    const body = request.request.body;
    expect(body.supplierId).toBe('501');
    expect(body.shiftId).toBe('601');
    expect(body.documentType).toBe(1);
    expect(body.cfop).toBe(1102);
    expect(body.freight).toBe(5);
    expect(body.discount).toBe(2);
    expect(body.invoiceNumber).toBeNull();
    expect(body.invoiceKey).toBeNull();
    expect(body.items).toEqual([
      {
        productId: '802',
        description: 'Óleo Lubrificante',
        unit: 'UN',
        quantity: 2,
        relation: 12,
        unitPrice: 60,
        stockId: '701',
        cfop: 1102,
        ean: null,
        ncm: null,
        cest: null,
        newSalePrice: null,
      },
    ]);
    request.flush({ id: '9500' });
    fixture.detectChanges();
    expect(saved).toBe(true);
  });

  it('validates supplier, cfop, amounts and items before submitting', () => {
    fixture.detectChanges();
    flushLookups();

    setInput('#purchase-form-cfop', '0');
    setInput('[data-amount="freight"]', '-3');
    submit();

    expect(element().querySelector('[data-field-error="supplierId"]')?.textContent).toContain(
      'Selecione o fornecedor',
    );
    expect(element().querySelector('[data-field-error="cfop"]')?.textContent).toContain(
      'CFOP entre 1 e 9999',
    );
    expect(element().querySelector('[data-field-error="freight"]')?.textContent).toContain(
      'igual ou maior que zero',
    );
    expect(element().querySelector('[data-items="error"]')?.textContent).toContain(
      'Inclua ao menos um item',
    );
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Corrija os campos destacados',
    );

    setSelect('#purchase-form-supplier', '501');
    setInput('#purchase-form-cfop', '1102');
    element().querySelector<HTMLButtonElement>('[data-action="add-item"]')!.click();
    fixture.detectChanges();
    submit();

    expect(element().querySelector('[data-items="error"]')?.textContent).toContain(
      'Informe a descrição de todos os itens',
    );

    setInput('[data-item-description="1"]', 'GASOLINA');
    setInput('[data-item-quantity="1"]', '0');
    submit();
    expect(element().querySelector('[data-items="error"]')?.textContent).toContain(
      'Informe a quantidade de GASOLINA',
    );

    setInput('[data-item-quantity="1"]', '2');
    submit();
    expect(element().querySelector('[data-items="error"]')?.textContent).toContain(
      'Informe o valor unitário de GASOLINA',
    );
  });

  it('loads and updates a manual purchase', () => {
    fixture.componentRef.setInput('purchaseId', '9002');
    fixture.detectChanges();

    httpTesting.expectOne('/api/v1/purchases/9002').flush(manualDetail);
    fixture.detectChanges();
    flushLookups();

    expect(element().querySelector<HTMLSelectElement>('#purchase-form-supplier')!.value).toBe('502');
    expect(element().querySelector<HTMLSelectElement>('#purchase-form-shift')!.value).toBe('601');
    expect(element().querySelector<HTMLSelectElement>('#purchase-form-document-type')!.value).toBe(
      '4',
    );
    expect(element().querySelector<HTMLInputElement>('#purchase-form-invoice-number')!.value).toBe(
      '6603888',
    );
    expect(element().querySelector<HTMLInputElement>('#purchase-form-observation')!.value).toBe(
      'Compra de teste',
    );
    expect(element().querySelector<HTMLInputElement>('[data-item-description="1"]')!.value).toBe(
      'GASOLINA',
    );
    expect(element().querySelector('[data-form="readonly"]')).toBeNull();
    expect(element().querySelector<HTMLButtonElement>('button[type="submit"]')).not.toBeNull();

    setInput('[data-item-quantity="1"]', '3');
    submit();

    const request = httpTesting.expectOne('/api/v1/purchases/9002');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body.supplierId).toBe('502');
    expect(request.request.body.documentType).toBe(4);
    expect(request.request.body.freight).toBe(2);
    expect(request.request.body.icms).toBe(1);
    expect(request.request.body.observation).toBe('Compra de teste');
    expect(request.request.body.items[0].productId).toBe('801');
    expect(request.request.body.items[0].quantity).toBe(3);
    expect(request.request.body.items[0].relation).toBe(1);
    request.flush({ id: '9002' });
    fixture.detectChanges();
    expect(saved).toBe(false);
  });

  it('keeps imported purchases read-only', () => {
    fixture.componentRef.setInput('purchaseId', '9004');
    fixture.detectChanges();

    httpTesting.expectOne('/api/v1/purchases/9004').flush(importedDetail);
    fixture.detectChanges();
    flushLookups();

    expect(element().querySelector('[data-form="readonly"]')?.textContent).toContain(
      'Compra importada por XML',
    );
    expect(element().querySelector<HTMLButtonElement>('button[type="submit"]')).toBeNull();
    expect(element().querySelector<HTMLButtonElement>('[data-action="add-item"]')).toBeNull();
    expect(element().querySelector<HTMLInputElement>('#purchase-form-invoice-key')!.disabled).toBe(
      true,
    );
    expect(element().querySelector('[data-item-remove]')).toBeNull();
  });

  it('maps server conflicts and report load errors', () => {
    fixture.componentRef.setInput('purchaseId', '9002');
    fixture.detectChanges();

    httpTesting.expectOne('/api/v1/purchases/9002').flush(manualDetail);
    fixture.detectChanges();
    flushLookups();

    submit();
    const request = httpTesting.expectOne('/api/v1/purchases/9002');
    expect(request.request.method).toBe('PUT');
    request.flush({ error: 'PURCHASE_IMPORTED' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Compras importadas por XML não podem ser alteradas',
    );

    submit();
    httpTesting
      .expectOne('/api/v1/purchases/9002')
      .flush({ error: 'PURCHASE_NOT_OPEN' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Somente compras com status ABERTA podem ser modificadas',
    );
    expect(cancelled).toBe(false);
  });

  it('shows a load error when the purchase cannot be read', () => {
    fixture.componentRef.setInput('purchaseId', '9002');
    fixture.detectChanges();

    httpTesting
      .expectOne('/api/v1/purchases/9002')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(element().querySelector('[data-form="load-error"]')?.textContent).toContain(
      'Sem permissão para consultar compras',
    );
  });
});
