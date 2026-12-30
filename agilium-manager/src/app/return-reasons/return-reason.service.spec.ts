import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ReturnReasonPage } from './return-reason.models';
import { ReturnReasonService } from './return-reason.service';

describe('ReturnReasonService', () => {
  let service: ReturnReasonService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ReturnReasonService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('lists reasons with trimmed search, status and pagination', () => {
    let page: ReturnReasonPage | undefined;
    service.getPage('  desist  ', 2, 20, 1).subscribe((value) => (page = value));

    const request = httpTesting.expectOne(
      '/api/v1/returns/reasons?page=2&pageSize=20&search=desist&status=1',
    );
    expect(request.request.method).toBe('GET');
    request.flush({ items: [], page: 2, pageSize: 20, totalCount: 0 });

    expect(page).toEqual({ items: [], page: 2, pageSize: 20, totalCount: 0 });
  });

  it('omits empty search and undefined status from the query string', () => {
    service.getPage('   ', 1, 20).subscribe();

    const request = httpTesting.expectOne('/api/v1/returns/reasons?page=1&pageSize=20');
    expect(request.request.params.has('search')).toBe(false);
    expect(request.request.params.has('status')).toBe(false);
    request.flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
  });

  it('creates, loads, updates and deletes reasons', () => {
    let created: { id: string } | undefined;
    service.create({ name: 'DESISTÊNCIA', status: 1 }).subscribe((value) => (created = value));
    const postRequest = httpTesting.expectOne('/api/v1/returns/reasons');
    expect(postRequest.request.method).toBe('POST');
    expect(postRequest.request.body).toEqual({ name: 'DESISTÊNCIA', status: 1 });
    postRequest.flush({ id: '4701' });
    expect(created).toEqual({ id: '4701' });

    service.getById('4701').subscribe();
    const getRequest = httpTesting.expectOne('/api/v1/returns/reasons/4701');
    expect(getRequest.request.method).toBe('GET');
    getRequest.flush({ id: '4701', name: 'DESISTÊNCIA', status: 1, returnCount: 3 });

    service.update('4701', { name: 'DESISTÊNCIA 2', status: 0 }).subscribe();
    const putRequest = httpTesting.expectOne('/api/v1/returns/reasons/4701');
    expect(putRequest.request.method).toBe('PUT');
    expect(putRequest.request.body).toEqual({ name: 'DESISTÊNCIA 2', status: 0 });
    putRequest.flush({ id: '4701' });

    service.delete('4701').subscribe();
    const deleteRequest = httpTesting.expectOne('/api/v1/returns/reasons/4701');
    expect(deleteRequest.request.method).toBe('DELETE');
    deleteRequest.flush(null);
  });
});
