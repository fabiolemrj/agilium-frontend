import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { LossPage, LossWriteRequest } from './loss.models';
import { LossService } from './loss.service';

describe('LossService', () => {
  let service: LossService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(LossService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('sends paging, search and filters to the losses endpoint', () => {
    let response: LossPage | undefined;
    service
      .getPage(' café ', 2, 20, {
        movement: 1,
        reason: 3,
        dateFrom: '2026-12-01',
        dateTo: '2026-12-31',
      })
      .subscribe((value) => {
        response = value;
      });

    const request = httpTesting.expectOne((candidate) => candidate.url === '/api/v1/losses');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('search')).toBe('café');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('pageSize')).toBe('20');
    expect(request.request.params.get('movement')).toBe('1');
    expect(request.request.params.get('reason')).toBe('3');
    expect(request.request.params.get('dateFrom')).toBe('2026-12-01');
    expect(request.request.params.get('dateTo')).toBe('2026-12-31');
    request.flush({
      items: [
        {
          lossId: '9223372036854775807',
          code: '000001',
          occurredAt: '2026-12-20T10:30:00',
          productId: '401',
          productName: 'Café Torrado',
          unit: 'UN',
          stockId: '301',
          stockDescription: 'Loja',
          quantity: 5,
          movement: 1,
          reason: 1,
          userName: 'Maria',
          observation: 'Quebra no transporte',
        },
      ],
      page: 2,
      pageSize: 20,
      totalCount: 21,
    });

    expect(response?.items[0].lossId).toBe('9223372036854775807');
    expect(response?.items[0].code).toBe('000001');
    expect(response?.totalCount).toBe(21);
  });

  it('omits empty search and undefined filters', () => {
    service.getPage('   ', 1, 20).subscribe();

    const request = httpTesting.expectOne((candidate) => candidate.url === '/api/v1/losses');
    expect(request.request.params.has('search')).toBe(false);
    expect(request.request.params.has('movement')).toBe(false);
    expect(request.request.params.has('reason')).toBe(false);
    expect(request.request.params.has('dateFrom')).toBe(false);
    expect(request.request.params.has('dateTo')).toBe(false);
    request.flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
  });

  it('reads details, lookups and product options', () => {
    service.getById('501').subscribe();
    const detailRequest = httpTesting.expectOne('/api/v1/losses/501');
    expect(detailRequest.request.method).toBe('GET');
    detailRequest.flush({ lossId: '501' });

    service.getLookups().subscribe();
    const lookupsRequest = httpTesting.expectOne('/api/v1/losses/lookups');
    expect(lookupsRequest.request.method).toBe('GET');
    lookupsRequest.flush({ stocks: [{ stockId: '301', description: 'Loja' }] });

    service.searchProducts('  café ').subscribe();
    const searchRequest = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/losses/product-options',
    );
    expect(searchRequest.request.params.get('search')).toBe('café');
    searchRequest.flush([]);

    service.searchProducts('  ').subscribe();
    const allRequest = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/losses/product-options',
    );
    expect(allRequest.request.params.has('search')).toBe(false);
    allRequest.flush([]);
  });

  it('creates, updates and deletes losses', () => {
    const payload: LossWriteRequest = {
      stockId: '301',
      productId: '401',
      movement: 1,
      reason: 1,
      quantity: 2.5,
      observation: 'Quebra',
    };

    let created: { id: string; code?: string | null } | undefined;
    service.create(payload).subscribe((value) => (created = value));
    const createRequest = httpTesting.expectOne('/api/v1/losses');
    expect(createRequest.request.method).toBe('POST');
    expect(createRequest.request.body).toEqual(payload);
    createRequest.flush({ id: '505', code: '000004' });
    expect(created?.id).toBe('505');
    expect(created?.code).toBe('000004');

    service.update('505', payload).subscribe();
    const updateRequest = httpTesting.expectOne('/api/v1/losses/505');
    expect(updateRequest.request.method).toBe('PUT');
    expect(updateRequest.request.body).toEqual(payload);
    updateRequest.flush({ id: '505', code: '000004' });

    service.delete('505').subscribe();
    const deleteRequest = httpTesting.expectOne('/api/v1/losses/505');
    expect(deleteRequest.request.method).toBe('DELETE');
    deleteRequest.flush(null);
  });
});
