import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ProductDetail, ProductPage, ProductWriteRequest } from './product-directory.models';
import { ProductDirectoryService } from './product-directory.service';

describe('ProductDirectoryService', () => {
  let service: ProductDirectoryService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ProductDirectoryService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('sends paging, search and status filters to the products endpoint', () => {
    let response: ProductPage | undefined;
    service.getPage('  café  ', 2, 20, { status: 1, groupId: '10' }).subscribe((value) => {
      response = value;
    });

    const request = httpTesting.expectOne((candidate) => candidate.url === '/api/v1/products');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('search')).toBe('café');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('pageSize')).toBe('20');
    expect(request.request.params.get('status')).toBe('1');
    expect(request.request.params.get('groupId')).toBe('10');
    request.flush({
      items: [
        {
          productId: '9223372036854775807',
          code: '000001',
          name: 'Café',
          classification: '1',
          type: 2,
          purchaseUnit: 'UN',
          saleUnit: 'UN',
          price: 10.5,
          minQuantity: 1,
          status: 1,
          ncm: '09012100',
          cest: null,
          groupName: 'Bebidas',
          subGroupName: null,
          departmentName: null,
          brandName: null,
          volume: null,
        },
      ],
      page: 2,
      pageSize: 20,
      totalCount: 21,
    });

    expect(response?.items[0].productId).toBe('9223372036854775807');
    expect(response?.totalCount).toBe(21);
  });

  it('omits empty search text and undefined filters', () => {
    service.getPage('   ', 1, 20).subscribe();

    const request = httpTesting.expectOne((candidate) => candidate.url === '/api/v1/products');
    expect(request.request.params.has('search')).toBe(false);
    expect(request.request.params.has('status')).toBe(false);
    expect(request.request.params.has('groupId')).toBe(false);
    request.flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
  });

  it('requests a product detail by id', () => {
    let detail: ProductDetail | undefined;
    service.getById('101').subscribe((value) => (detail = value));

    const request = httpTesting.expectOne('/api/v1/products/101');
    expect(request.request.method).toBe('GET');
    request.flush({
      productId: '101',
      code: '000001',
      name: 'Alpha',
      classification: '1',
      type: 2,
      purchaseUnit: 'UN',
      saleUnit: 'UN',
      relation: 1,
      price: 10.5,
      minQuantity: 0,
      ncm: null,
      cest: null,
      sefaz: null,
      anp: null,
      serviceCode: null,
      volume: null,
      status: 1,
      stockReturns: 1,
      scale: 0,
      groupId: '10',
      subGroupId: null,
      departmentId: null,
      brandId: null,
      groupName: 'Bebidas',
      subGroupName: null,
      departmentName: null,
      brandName: null,
      ibptFederal: 0,
      ibptState: 0,
      ibptMunicipal: 0,
      ibptImported: 0,
      lastPurchasePrice: 0,
      averageCost: 0,
      barcodes: [],
    });

    expect(detail?.productId).toBe('101');
    expect(detail?.groupId).toBe('10');
  });

  it('requests the unit and tax code lookups used by the product form combos', () => {
    let lookups:
      | {
          units: { sigla: string; description: string }[];
          taxRegime: number | null;
          cst: { code: string; description: string }[];
          csosn: { code: string; description: string }[];
          departments: { id: string; name: string }[];
          groups: { id: string; name: string }[];
          subGroups: { id: string; groupId: string; name: string }[];
          brands: { id: string; name: string }[];
          cfopSales: { code: number; description: string }[];
        }
      | undefined;
    service.getLookups().subscribe((value) => (lookups = value));

    const request = httpTesting.expectOne('/api/v1/products/lookups');
    expect(request.request.method).toBe('GET');
    request.flush({
      units: [
        { sigla: 'CX', description: 'Caixa' },
        { sigla: 'UN', description: 'Unidade' },
      ],
      taxRegime: 3,
      cst: [{ code: '00', description: 'Tributada integralmente' }],
      csosn: [{ code: '102', description: 'Tributada sem permissão de crédito' }],
      departments: [{ id: '30', name: 'Mercearia' }],
      groups: [{ id: '10', name: 'Bebidas' }],
      subGroups: [{ id: '20', groupId: '10', name: 'Refrigerantes' }],
      brands: [{ id: '40', name: 'Marca A' }],
      cfopSales: [{ code: 5102, description: 'Venda de mercadoria' }],
    });

    expect(lookups?.units).toEqual([
      { sigla: 'CX', description: 'Caixa' },
      { sigla: 'UN', description: 'Unidade' },
    ]);
    expect(lookups?.taxRegime).toBe(3);
    expect(lookups?.cst[0].code).toBe('00');
    expect(lookups?.csosn[0].code).toBe('102');
    expect(lookups?.departments[0]).toEqual({ id: '30', name: 'Mercearia' });
    expect(lookups?.groups[0]).toEqual({ id: '10', name: 'Bebidas' });
    expect(lookups?.subGroups[0]).toEqual({ id: '20', groupId: '10', name: 'Refrigerantes' });
    expect(lookups?.brands[0]).toEqual({ id: '40', name: 'Marca A' });
    expect(lookups?.cfopSales[0]).toEqual({ code: 5102, description: 'Venda de mercadoria' });
  });

  it('creates, updates and deletes products with the approved payload', () => {
    const payload: ProductWriteRequest = {
      name: 'Novo',
      classification: '1',
      type: 2,
      purchaseUnit: 'UN',
      saleUnit: 'UN',
      relation: 1,
      price: 9.99,
      minQuantity: 0,
      ncm: '09012100',
      cest: null,
      sefaz: null,
      anp: null,
      serviceCode: null,
      volume: null,
      status: 1,
      stockReturns: 1,
      scale: 0,
      groupId: null,
      subGroupId: null,
      departmentId: null,
      brandId: null,
      ibptFederal: 0,
      ibptState: 0,
      ibptMunicipal: 0,
      ibptImported: 0,
      icmsCst: null,
      icmsRate: 0,
      icmsReduction: 0,
      icmsStRate: 0,
      icmsStMva: 0,
      icmsStReduction: 0,
      ipiCst: null,
      ipiRate: 0,
      pisCst: null,
      pisRate: 0,
      cofinsCst: null,
      cofinsRate: 0,
      averageCost: 0,
      nuCfop: null,
      storageOrigin: 0,
    };

    let created: { id: string } | undefined;
    service.create(payload).subscribe((value) => (created = value));
    const createRequest = httpTesting.expectOne('/api/v1/products');
    expect(createRequest.request.method).toBe('POST');
    expect(createRequest.request.body).toEqual(payload);
    createRequest.flush({ id: '301' });
    expect(created?.id).toBe('301');

    service.update('301', payload).subscribe();
    const updateRequest = httpTesting.expectOne('/api/v1/products/301');
    expect(updateRequest.request.method).toBe('PUT');
    expect(updateRequest.request.body).toEqual(payload);
    updateRequest.flush({ id: '301' });

    service.delete('301').subscribe();
    const deleteRequest = httpTesting.expectOne('/api/v1/products/301');
    expect(deleteRequest.request.method).toBe('DELETE');
    deleteRequest.flush(null);
  });

  it('manages product barcodes and photos', () => {
    let barcodes: { id: string; code: string }[] | undefined;
    service.getBarcodes('101').subscribe((value) => (barcodes = value));
    const listBarcodes = httpTesting.expectOne('/api/v1/products/101/barcodes');
    expect(listBarcodes.request.method).toBe('GET');
    listBarcodes.flush([{ id: '9001', code: '7891234567890' }]);
    expect(barcodes).toEqual([{ id: '9001', code: '7891234567890' }]);

    service.addBarcode('101', '7899999999999').subscribe();
    const addBarcode = httpTesting.expectOne('/api/v1/products/101/barcodes');
    expect(addBarcode.request.method).toBe('POST');
    expect(addBarcode.request.body).toEqual({ code: '7899999999999' });
    addBarcode.flush({ id: '9002' });

    service.deleteBarcode('101', '9002').subscribe();
    const deleteBarcode = httpTesting.expectOne('/api/v1/products/101/barcodes/9002');
    expect(deleteBarcode.request.method).toBe('DELETE');
    deleteBarcode.flush(null);

    let photos: { id: string; description: string | null; createdAt: string | null }[] | undefined;
    service.getPhotos('101').subscribe((value) => (photos = value));
    const listPhotos = httpTesting.expectOne('/api/v1/products/101/photos');
    expect(listPhotos.request.method).toBe('GET');
    listPhotos.flush([{ id: '9100', description: 'Frente', createdAt: '2026-12-27T10:00:00Z' }]);
    expect(photos?.[0].description).toBe('Frente');

    let content: ArrayBuffer | undefined;
    service.getPhotoContent('101', '9100').subscribe((value) => (content = value));
    const contentRequest = httpTesting.expectOne('/api/v1/products/101/photos/9100/content');
    expect(contentRequest.request.responseType).toBe('arraybuffer');
    contentRequest.flush(new Uint8Array([0xFF, 0xD8, 0xFF]).buffer);
    expect(content?.byteLength).toBe(3);

    service.addPhoto('101', { description: null, contentBase64: 'AAAA' }).subscribe();
    const addPhoto = httpTesting.expectOne('/api/v1/products/101/photos');
    expect(addPhoto.request.method).toBe('POST');
    expect(addPhoto.request.body).toEqual({ description: null, contentBase64: 'AAAA' });
    addPhoto.flush({ id: '9101' });

    service.updatePhoto('101', '9101', { description: 'Traseira' }).subscribe();
    const updatePhoto = httpTesting.expectOne('/api/v1/products/101/photos/9101');
    expect(updatePhoto.request.method).toBe('PUT');
    expect(updatePhoto.request.body).toEqual({ description: 'Traseira' });
    updatePhoto.flush({ id: '9101' });

    service.deletePhoto('101', '9101').subscribe();
    const deletePhoto = httpTesting.expectOne('/api/v1/products/101/photos/9101');
    expect(deletePhoto.request.method).toBe('DELETE');
    deletePhoto.flush(null);
  });

  it('requests stock movements, price history and client prices', () => {
    let movements: { id: string; type: number }[] | undefined;
    service.getStockMovements('101').subscribe((value) => (movements = value));
    const stock = httpTesting.expectOne('/api/v1/products/101/stock-movements');
    expect(stock.request.method).toBe('GET');
    stock.flush([
      {
        id: '7001',
        movedAt: null,
        userName: null,
        type: 1,
        description: null,
        quantity: 1,
        stockName: null,
      },
    ]);
    expect(movements?.[0].type).toBe(1);

    let history: { id: string; newPrice: number }[] | undefined;
    service.getPriceHistory('101').subscribe((value) => (history = value));
    const priceHistory = httpTesting.expectOne('/api/v1/products/101/price-history');
    expect(priceHistory.request.method).toBe('GET');
    priceHistory.flush([
      { id: '8001', userName: 'tester', newPrice: 10.5, oldPrice: 9.5, changedAt: null },
    ]);
    expect(history?.[0].newPrice).toBe(10.5);

    let clientPrices: { id: string; value: number }[] | undefined;
    service.getClientPrices('101').subscribe((value) => (clientPrices = value));
    const clients = httpTesting.expectOne('/api/v1/products/101/client-prices');
    expect(clients.request.method).toBe('GET');
    clients.flush([
      {
        id: '9502',
        clientId: '501',
        clientName: 'Cliente A',
        differenceType: 2,
        valueType: 2,
        value: 5,
        userName: 'tester',
        createdAt: null,
      },
    ]);
    expect(clientPrices?.[0].value).toBe(5);

    let clientLookups: { id: string; name: string }[] | undefined;
    service.getClientPriceLookups('101').subscribe((value) => (clientLookups = value));
    const clientLookupsRequest = httpTesting.expectOne('/api/v1/products/101/client-lookups');
    expect(clientLookupsRequest.request.method).toBe('GET');
    clientLookupsRequest.flush([{ id: '501', name: 'Cliente A' }]);
    expect(clientLookups?.[0].name).toBe('Cliente A');

    service
      .addClientPrice('101', { clientId: '501', differenceType: 1, valueType: 1, value: 10 })
      .subscribe();
    const clientPriceCreated = httpTesting.expectOne('/api/v1/products/101/client-prices');
    expect(clientPriceCreated.request.method).toBe('POST');
    expect(clientPriceCreated.request.body).toEqual({
      clientId: '501',
      differenceType: 1,
      valueType: 1,
      value: 10,
    });
    clientPriceCreated.flush({ id: '9601' });

    service.deleteClientPrice('101', '9601').subscribe();
    const clientPriceDeleted = httpTesting.expectOne('/api/v1/products/101/client-prices/9601');
    expect(clientPriceDeleted.request.method).toBe('DELETE');
    clientPriceDeleted.flush(null);
  });
});
