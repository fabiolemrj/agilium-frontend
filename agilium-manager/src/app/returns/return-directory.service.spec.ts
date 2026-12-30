import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ReturnPage, ReturnWriteRequest } from './return-directory.models';
import { ReturnDirectoryService } from './return-directory.service';

describe('ReturnDirectoryService', () => {
  let service: ReturnDirectoryService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ReturnDirectoryService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('sends paging, search and status filter to the returns endpoint', () => {
    let response: ReturnPage | undefined;
    service.getPage(' 000072 ', 2, 20, { status: 1 }).subscribe((value) => {
      response = value;
    });

    const request = httpTesting.expectOne((candidate) => candidate.url === '/api/v1/returns');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('search')).toBe('000072');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('pageSize')).toBe('20');
    expect(request.request.params.get('status')).toBe('1');
    request.flush({
      items: [
        {
          returnId: '9223372036854775807',
          code: '000072',
          status: 1,
          createdAt: '2024-04-01T15:47:43',
          total: 21.5,
          observation: null,
          saleId: '901',
          saleNumber: '12',
          saleAt: '2024-04-01T14:00:00',
          cashierNumber: '1959',
          clientName: 'Maria Cliente',
          reasonName: 'DESISTÊNCIA',
          voucherId: null,
          voucherCode: null,
        },
      ],
      page: 2,
      pageSize: 20,
      totalCount: 21,
    });

    expect(response?.items[0].returnId).toBe('9223372036854775807');
    expect(response?.items[0].code).toBe('000072');
    expect(response?.totalCount).toBe(21);
  });

  it('omits empty search and undefined filters', () => {
    service.getPage('   ', 1, 20).subscribe();

    const request = httpTesting.expectOne((candidate) => candidate.url === '/api/v1/returns');
    expect(request.request.params.has('search')).toBe(false);
    expect(request.request.params.has('status')).toBe(false);
    request.flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
  });

  it('reads lookups with and without date and the sale items', () => {
    service.getLookups('2024-04-01').subscribe();
    const withDate = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/returns/lookups',
    );
    expect(withDate.request.params.get('date')).toBe('2024-04-01');
    withDate.flush({ reasons: [], sales: [] });

    service.getLookups(null).subscribe();
    const withoutDate = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/returns/lookups',
    );
    expect(withoutDate.request.params.has('date')).toBe(false);
    withoutDate.flush({ reasons: [], sales: [] });

    service.getSaleItems('901').subscribe();
    const saleItems = httpTesting.expectOne('/api/v1/returns/sales/901/items');
    expect(saleItems.request.method).toBe('GET');
    saleItems.flush({ sale: { id: '901' }, items: [] });
  });

  it('creates, updates and runs the return actions', () => {
    const payload: ReturnWriteRequest = {
      saleId: '901',
      reasonId: '801',
      observation: null,
      items: [{ saleItemId: '9101', quantity: 4, value: 20 }],
    };

    let created: { id: string } | undefined;
    service.create(payload).subscribe((value) => (created = value));
    const createRequest = httpTesting.expectOne('/api/v1/returns');
    expect(createRequest.request.method).toBe('POST');
    expect(createRequest.request.body).toEqual(payload);
    createRequest.flush({ id: '705' });
    expect(created?.id).toBe('705');

    service.update('705', payload).subscribe();
    const updateRequest = httpTesting.expectOne('/api/v1/returns/705');
    expect(updateRequest.request.method).toBe('PUT');
    expect(updateRequest.request.body).toEqual(payload);
    updateRequest.flush({ id: '705' });

    service.cancel('705').subscribe();
    const cancelRequest = httpTesting.expectOne('/api/v1/returns/705/cancel');
    expect(cancelRequest.request.method).toBe('POST');
    cancelRequest.flush({ id: '705' });

    service.realize('705').subscribe();
    const realizeRequest = httpTesting.expectOne('/api/v1/returns/705/realize');
    expect(realizeRequest.request.method).toBe('POST');
    realizeRequest.flush({ id: '705' });

    service.generateVoucher('705').subscribe();
    const voucherRequest = httpTesting.expectOne('/api/v1/returns/705/voucher');
    expect(voucherRequest.request.method).toBe('POST');
    voucherRequest.flush({ id: '705', code: '000006', barcode: '2404015678', value: 30 });
  });

  it('reads the return detail and sublists', () => {
    service.getById('701').subscribe();
    const detail = httpTesting.expectOne('/api/v1/returns/701');
    expect(detail.request.method).toBe('GET');
    detail.flush({ returnId: '701', code: '000072' });

    service.getItems('701').subscribe();
    const items = httpTesting.expectOne('/api/v1/returns/701/items');
    expect(items.request.method).toBe('GET');
    items.flush([]);

    service.getSaleItemList('701').subscribe();
    const saleItems = httpTesting.expectOne('/api/v1/returns/701/sale-items');
    expect(saleItems.request.method).toBe('GET');
    saleItems.flush([]);

    service.getVoucher('701').subscribe();
    const voucher = httpTesting.expectOne('/api/v1/returns/701/voucher');
    expect(voucher.request.method).toBe('GET');
    voucher.flush({ generated: false, voucher: null });
  });
});
