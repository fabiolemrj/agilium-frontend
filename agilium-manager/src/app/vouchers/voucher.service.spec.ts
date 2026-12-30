import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { VoucherPage, VoucherWriteRequest } from './voucher.models';
import { VoucherService } from './voucher.service';

describe('VoucherService', () => {
  let service: VoucherService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(VoucherService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('sends paging, search and filters to the vouchers endpoint', () => {
    let response: VoucherPage | undefined;
    service
      .getPage(' 0000 ', 2, 20, {
        status: 1,
        dateFrom: '2026-12-01',
        dateTo: '2026-12-31',
      })
      .subscribe((value) => {
        response = value;
      });

    const request = httpTesting.expectOne((candidate) => candidate.url === '/api/v1/vouchers');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('search')).toBe('0000');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('pageSize')).toBe('20');
    expect(request.request.params.get('status')).toBe('1');
    expect(request.request.params.get('dateFrom')).toBe('2026-12-01');
    expect(request.request.params.get('dateTo')).toBe('2026-12-31');
    request.flush({
      items: [
        {
          voucherId: '9223372036854775807',
          code: '000001',
          occurredAt: '2026-12-20T10:30:00',
          clientId: '11',
          clientName: 'Maria Aparecida',
          type: 3,
          value: 10,
          status: 1,
          barcode: '2612270001',
        },
      ],
      page: 2,
      pageSize: 20,
      totalCount: 21,
    });

    expect(response?.items[0].voucherId).toBe('9223372036854775807');
    expect(response?.items[0].code).toBe('000001');
    expect(response?.totalCount).toBe(21);
  });

  it('omits empty search and undefined filters', () => {
    service.getPage('   ', 1, 20).subscribe();

    const request = httpTesting.expectOne((candidate) => candidate.url === '/api/v1/vouchers');
    expect(request.request.params.has('search')).toBe(false);
    expect(request.request.params.has('status')).toBe(false);
    expect(request.request.params.has('dateFrom')).toBe(false);
    expect(request.request.params.has('dateTo')).toBe(false);
    request.flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
  });

  it('reads details, clients and coupon', () => {
    service.getById('601').subscribe();
    const detailRequest = httpTesting.expectOne('/api/v1/vouchers/601');
    expect(detailRequest.request.method).toBe('GET');
    detailRequest.flush({ voucherId: '601' });

    service.searchClients('  maria ').subscribe();
    const clientsRequest = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/vouchers/client-options',
    );
    expect(clientsRequest.request.params.get('search')).toBe('maria');
    clientsRequest.flush([]);

    service.searchClients('  ').subscribe();
    const allClientsRequest = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/vouchers/client-options',
    );
    expect(allClientsRequest.request.params.has('search')).toBe(false);
    allClientsRequest.flush([]);

    service.getCoupon('601').subscribe();
    const couponRequest = httpTesting.expectOne('/api/v1/vouchers/601/coupon');
    expect(couponRequest.request.method).toBe('GET');
    couponRequest.flush({ voucherId: '601' });
  });

  it('creates, updates and cancels vouchers', () => {
    const payload: VoucherWriteRequest = {
      clientId: '11',
      code: null,
      type: 3,
      value: 10,
    };

    let created: { id: string; code?: string | null; barcode?: string | null } | undefined;
    service.create(payload).subscribe((value) => (created = value));
    const createRequest = httpTesting.expectOne('/api/v1/vouchers');
    expect(createRequest.request.method).toBe('POST');
    expect(createRequest.request.body).toEqual(payload);
    createRequest.flush({ id: '605', code: '000005', barcode: '2612300001' });
    expect(created?.id).toBe('605');
    expect(created?.code).toBe('000005');

    service.update('605', payload).subscribe();
    const updateRequest = httpTesting.expectOne('/api/v1/vouchers/605');
    expect(updateRequest.request.method).toBe('PUT');
    expect(updateRequest.request.body).toEqual(payload);
    updateRequest.flush({ id: '605', code: '000005', barcode: '2612300001' });

    service.cancel('605').subscribe();
    const cancelRequest = httpTesting.expectOne('/api/v1/vouchers/605/cancel');
    expect(cancelRequest.request.method).toBe('POST');
    expect(cancelRequest.request.body).toBeNull();
    cancelRequest.flush({ id: '605', code: '000005', barcode: '2612300001' });
  });
});
