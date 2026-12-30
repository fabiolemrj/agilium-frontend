import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PurchaseRecordsDialogComponent } from './purchase-records-dialog.component';

describe('PurchaseRecordsDialogComponent', () => {
  let fixture: ComponentFixture<PurchaseRecordsDialogComponent>;
  let httpTesting: HttpTestingController;
  let cancelled: boolean;

  const items = [
    {
      itemId: '9101',
      productId: '801',
      productCode: '000001',
      productName: 'Gasolina Comum',
      description: 'GASOLINA',
      unit: 'UN',
      quantity: 2,
      relation: 1,
      unitPrice: 10,
      total: 20,
      costPrice: 10,
      stockId: '701',
      stockName: 'Principal',
      cfop: 1102,
      ean: '7890000000011',
      ncm: '27101259',
      cest: '0600100',
      validity: null,
      newSalePrice: 6,
      productStatus: 1,
    },
    {
      itemId: '9102',
      productId: '802',
      productCode: '000002',
      productName: 'Óleo Lubrificante',
      description: 'OLEO',
      unit: 'CX',
      quantity: 1,
      relation: 12,
      unitPrice: 60,
      total: 60,
      costPrice: 5,
      stockId: '701',
      stockName: 'Principal',
      cfop: 1102,
      ean: null,
      ncm: null,
      cest: null,
      validity: null,
      newSalePrice: 0,
      productStatus: 2,
    },
    {
      itemId: '9103',
      productId: null,
      productCode: null,
      productName: null,
      description: 'PRODUTO NOVO',
      unit: 'UN',
      quantity: 3,
      relation: 1,
      unitPrice: 5,
      total: 15,
      costPrice: 5,
      stockId: '701',
      stockName: 'Principal',
      cfop: 1102,
      ean: null,
      ncm: null,
      cest: null,
      validity: null,
      newSalePrice: 0,
      productStatus: null,
    },
  ];

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PurchaseRecordsDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    cancelled = false;
    fixture = TestBed.createComponent(PurchaseRecordsDialogComponent);
    fixture.componentRef.setInput('purchaseId', '9001');
    fixture.componentRef.setInput('purchaseLabel', '000106 — Distribuidora Alfa');
    fixture.componentInstance.cancelled.subscribe(() => (cancelled = true));
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('loads the purchase items tab with pending product tags and formatted values', () => {
    expect(element().querySelector('[data-records="loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/purchases/9001/items').flush(items);
    fixture.detectChanges();

    const text = element().textContent ?? '';
    expect(text).toContain('Sublistas da compra');
    expect(text).toContain('Itens da compra');
    expect(text).toContain('000106 — Distribuidora Alfa');
    expect(text).toContain('000001');
    expect(text).toContain('Gasolina Comum');
    expect(text).toContain('GASOLINA');
    expect(text).toContain('7890000000011');
    expect(text).toContain('Produto não cadastrado');
    expect(text).toContain('PRODUTO NOVO');
    expect(text).toContain('Pendente');
    expect(element().querySelector('[data-records-action]')).toBeNull();

    const row = element().querySelector('[data-purchase-item="9101"]')!;
    const rowCells = Array.from(row.querySelectorAll('td')).map((cell) =>
      cell.textContent?.trim(),
    );
    expect(rowCells[3]).toBe('2');
    expect(rowCells[4]).toBe('1');
    expect(rowCells[5]).toBe('10,00');
    expect(rowCells[6]).toBe('10,00');
    expect(rowCells[7]).toBe('20,00');
    expect(rowCells[8]).toBe('Principal');
    expect(rowCells[9]).toBe('1102');
    expect(rowCells[10]).toBe('7890000000011');
    expect(rowCells[11]).toBe('6,00');

    const second = element().querySelector('[data-purchase-item="9102"]')!;
    const secondCells = Array.from(second.querySelectorAll('td')).map((cell) =>
      cell.textContent?.trim(),
    );
    expect(secondCells[3]).toBe('1');
    expect(secondCells[4]).toBe('12');
    expect(secondCells[5]).toBe('60,00');
    expect(secondCells[6]).toBe('5,00');
    expect(secondCells[7]).toBe('60,00');
    expect(secondCells[11]).toBe('—');
    expect(secondCells[0]).toBe('000002 Óleo Lubrificante Pendente');
    expect(row.textContent).not.toContain('Pendente');
  });

  it('loads the fiscal tab on demand and closes the dialog', () => {
    httpTesting.expectOne('/api/v1/purchases/9001/items').flush(items);
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-tab="fiscal"]')!.click();
    fixture.detectChanges();

    const fiscal = httpTesting.expectOne('/api/v1/purchases/9001/fiscal');
    expect(fiscal.request.method).toBe('GET');
    fiscal.flush({
      purchaseId: '9001',
      manifestStatus: 1,
      hasXml: true,
      invoiceKey: '35240300000000000000550010000136911234567890',
      invoiceNumber: '13691',
      invoiceSerie: '1',
      invoiceDate: '2024-03-05T00:00:00',
    });
    fixture.detectChanges();

    const panel = element().querySelector('[data-panel="fiscal"]')!;
    expect(panel.textContent).toContain('Com aceite');
    expect(panel.textContent).toContain('XML recebido e armazenado');
    expect(panel.textContent).toContain('35240300000000000000550010000136911234567890');
    expect(panel.textContent).toContain('13691');
    expect(panel.textContent).toContain('05/03/2024');

    element().querySelector<HTMLButtonElement>('.modal-close')!.click();
    fixture.detectChanges();
    expect(cancelled).toBe(true);
  });

  it('shows a forbidden state for the items tab', () => {
    httpTesting
      .expectOne('/api/v1/purchases/9001/items')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(element().querySelector('[data-records="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar os itens da compra',
    );
  });
});
