import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { UnitPage, UnitWriteRequest } from './unit-directory.models';
import { UnitDirectoryService } from './unit-directory.service';

describe('UnitDirectoryService', () => {
  let service: UnitDirectoryService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(UnitDirectoryService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('sends paging, search and status filter to the units endpoint', () => {
    let response: UnitPage | undefined;
    service.getPage(' caixa ', 2, 20, { status: 1 }).subscribe((value) => {
      response = value;
    });

    const request = httpTesting.expectOne((candidate) => candidate.url === '/api/v1/units');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('search')).toBe('caixa');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('pageSize')).toBe('20');
    expect(request.request.params.get('status')).toBe('1');
    request.flush({
      items: [
        { unitId: '9223372036854775807', sigla: 'CX', description: 'Caixa', status: 1 },
      ],
      page: 2,
      pageSize: 20,
      totalCount: 21,
    });

    expect(response?.items[0].unitId).toBe('9223372036854775807');
    expect(response?.items[0].sigla).toBe('CX');
    expect(response?.totalCount).toBe(21);
  });

  it('omits empty search and undefined filters', () => {
    service.getPage('   ', 1, 20).subscribe();

    const request = httpTesting.expectOne((candidate) => candidate.url === '/api/v1/units');
    expect(request.request.params.has('search')).toBe(false);
    expect(request.request.params.has('status')).toBe(false);
    request.flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
  });

  it('creates, reads, updates and deletes units', () => {
    const payload: UnitWriteRequest = { sigla: 'PC', description: 'Peça', status: 1 };

    let created: { id: string } | undefined;
    service.create(payload).subscribe((value) => (created = value));
    const createRequest = httpTesting.expectOne('/api/v1/units');
    expect(createRequest.request.method).toBe('POST');
    expect(createRequest.request.body).toEqual(payload);
    createRequest.flush({ id: '305' });
    expect(created?.id).toBe('305');

    service.getById('305').subscribe();
    const detailRequest = httpTesting.expectOne('/api/v1/units/305');
    expect(detailRequest.request.method).toBe('GET');
    detailRequest.flush({ unitId: '305', sigla: 'PC', description: 'Peça', status: 1 });

    service.update('305', payload).subscribe();
    const updateRequest = httpTesting.expectOne('/api/v1/units/305');
    expect(updateRequest.request.method).toBe('PUT');
    expect(updateRequest.request.body).toEqual(payload);
    updateRequest.flush({ id: '305' });

    service.delete('305').subscribe();
    const deleteRequest = httpTesting.expectOne('/api/v1/units/305');
    expect(deleteRequest.request.method).toBe('DELETE');
    deleteRequest.flush(null);
  });
});
