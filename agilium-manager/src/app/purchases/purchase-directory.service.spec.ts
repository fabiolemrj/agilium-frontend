import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PurchasePage, PurchaseWriteRequest } from './purchase-directory.models';
import { PurchaseDirectoryService } from './purchase-directory.service';

describe('PurchaseDirectoryService', () => {
  let service: PurchaseDirectoryService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PurchaseDirectoryService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('sends paging, search and status filter to the purchases endpoint', () => {
    let response: PurchasePage | undefined;
    service.getPage(' 000108 ', 2, 20, { status: 1 }).subscribe((value) => {
      response = value;
    });

    const request = httpTesting.expectOne((candidate) => candidate.url === '/api/v1/purchases');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('search')).toBe('000108');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('pageSize')).toBe('20');
    expect(request.request.params.get('status')).toBe('1');
    request.flush({
      items: [
        {
          purchaseId: '9001',
          code: '000108',
          status: 1,
          purchasedAt: '2024-04-03T00:00:00',
          createdAt: '2024-04-03T08:00:00',
          supplierId: '502',
          supplierName: 'Atacado Beta',
          shiftDate: '2024-04-02T00:00:00',
          shiftNumber: '13',
          invoiceNumber: '15921',
          invoiceSerie: '1',
          documentType: 1,
          totalProducts: 20,
          total: 20,
          imported: true,
          itemsCount: 1,
          pendingItemsCount: 0,
        },
      ],
      page: 2,
      pageSize: 20,
      totalCount: 21,
    });

    expect(response?.items[0].purchaseId).toBe('9001');
    expect(response?.items[0].code).toBe('000108');
    expect(response?.items[0].imported).toBe(true);
    expect(response?.totalCount).toBe(21);
  });

  it('omits empty search and undefined filters', () => {
    service.getPage('   ', 1, 20).subscribe();

    const request = httpTesting.expectOne((candidate) => candidate.url === '/api/v1/purchases');
    expect(request.request.params.has('search')).toBe(false);
    expect(request.request.params.has('status')).toBe(false);
    request.flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
  });

  it('reads lookups and searches products with and without term', () => {
    service.getLookups().subscribe();
    const lookups = httpTesting.expectOne('/api/v1/purchases/lookups');
    expect(lookups.request.method).toBe('GET');
    lookups.flush({ suppliers: [], shifts: [], stocks: [], units: [] });

    service.searchProducts(' gas ').subscribe();
    const withTerm = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/purchases/lookups/products',
    );
    expect(withTerm.request.params.get('search')).toBe('gas');
    withTerm.flush([]);

    service.searchProducts('  ').subscribe();
    const withoutTerm = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/purchases/lookups/products',
    );
    expect(withoutTerm.request.params.has('search')).toBe(false);
    withoutTerm.flush([]);
  });

  it('creates, updates and runs the purchase actions', () => {
    const payload: PurchaseWriteRequest = {
      supplierId: '501',
      shiftId: '601',
      documentType: 1,
      purchasedAt: '2024-04-10',
      invoiceDate: '2024-04-10',
      invoiceNumber: '12345',
      invoiceSerie: '1',
      invoiceKey: null,
      cfop: 1102,
      icmsWithheld: 0,
      icms: 0,
      ipi: 0,
      freight: 0,
      insurance: 0,
      others: 0,
      discount: 0,
      exemption: 0,
      observation: null,
      items: [
        {
          productId: '801',
          description: 'GASOLINA',
          unit: 'UN',
          quantity: 2,
          relation: null,
          unitPrice: 10,
          stockId: '701',
          cfop: 1102,
          ean: null,
          ncm: null,
          cest: null,
          newSalePrice: null,
        },
      ],
    };

    let created: { id: string } | undefined;
    service.create(payload).subscribe((value) => (created = value));
    const createRequest = httpTesting.expectOne('/api/v1/purchases');
    expect(createRequest.request.method).toBe('POST');
    expect(createRequest.request.body).toEqual(payload);
    createRequest.flush({ id: '9500' });
    expect(created?.id).toBe('9500');

    service.update('9500', payload).subscribe();
    const updateRequest = httpTesting.expectOne('/api/v1/purchases/9500');
    expect(updateRequest.request.method).toBe('PUT');
    expect(updateRequest.request.body).toEqual(payload);
    updateRequest.flush({ id: '9500' });

    service.cancel('9500').subscribe();
    const cancelRequest = httpTesting.expectOne('/api/v1/purchases/9500/cancel');
    expect(cancelRequest.request.method).toBe('POST');
    cancelRequest.flush({ id: '9500' });

    service.realize('9500').subscribe();
    const realizeRequest = httpTesting.expectOne('/api/v1/purchases/9500/realize');
    expect(realizeRequest.request.method).toBe('POST');
    realizeRequest.flush({ id: '9500' });

    let linked: number | undefined;
    service.registerPendingProducts('9500').subscribe((value) => (linked = value.linkedItems));
    const autoRequest = httpTesting.expectOne('/api/v1/purchases/9500/auto-products');
    expect(autoRequest.request.method).toBe('POST');
    autoRequest.flush({ id: '9500', linkedItems: 2 });
    expect(linked).toBe(2);
  });

  it('reads the purchase detail and sublists', () => {
    service.getById('9001').subscribe();
    const detail = httpTesting.expectOne('/api/v1/purchases/9001');
    expect(detail.request.method).toBe('GET');
    detail.flush({ purchaseId: '9001', code: '000106' });

    service.getItems('9001').subscribe();
    const items = httpTesting.expectOne('/api/v1/purchases/9001/items');
    expect(items.request.method).toBe('GET');
    items.flush([]);

    service.getFiscal('9001').subscribe();
    const fiscal = httpTesting.expectOne('/api/v1/purchases/9001/fiscal');
    expect(fiscal.request.method).toBe('GET');
    fiscal.flush({ purchaseId: '9001', manifestStatus: 1, hasXml: true });
  });
});
