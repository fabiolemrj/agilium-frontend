import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CurrencyPage } from './currency-directory.models';
import { CurrencyDirectoryService } from './currency-directory.service';

describe('CurrencyDirectoryService', () => {
  let service: CurrencyDirectoryService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CurrencyDirectoryService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('lists currencies with trimmed search, status and pagination', () => {
    let page: CurrencyPage | undefined;
    service.getPage('  dinheiro  ', 2, 20, 1).subscribe((value) => (page = value));

    const request = httpTesting.expectOne(
      '/api/v1/currencies?page=2&pageSize=20&search=dinheiro&status=1',
    );
    expect(request.request.method).toBe('GET');
    request.flush({ items: [], page: 2, pageSize: 20, totalCount: 0 });

    expect(page).toEqual({ items: [], page: 2, pageSize: 20, totalCount: 0 });
  });

  it('omits empty search and undefined status from the query string', () => {
    service.getPage('   ', 1, 20).subscribe();

    const request = httpTesting.expectOne('/api/v1/currencies?page=1&pageSize=20');
    expect(request.request.params.has('search')).toBe(false);
    expect(request.request.params.has('status')).toBe(false);
    request.flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
  });

  it('creates, loads, updates and deletes currencies', () => {
    const payload = {
      code: null,
      name: 'DINHEIRO',
      status: 1,
      documentType: 1,
      type: 1,
      rate: null,
      changeStatus: 1,
      shortcutKey: 'F3',
      buttonColor: '#008000',
      fontColor: '#ffffff',
    };

    let created: { id: string } | undefined;
    service.create(payload).subscribe((value) => (created = value));
    const postRequest = httpTesting.expectOne('/api/v1/currencies');
    expect(postRequest.request.method).toBe('POST');
    expect(postRequest.request.body).toEqual(payload);
    postRequest.flush({ id: '5001' });
    expect(created).toEqual({ id: '5001' });

    service.getById('5001').subscribe();
    const getRequest = httpTesting.expectOne('/api/v1/currencies/5001');
    expect(getRequest.request.method).toBe('GET');
    getRequest.flush({
      currencyId: '5001',
      code: '000001',
      name: 'DINHEIRO',
      status: 1,
      documentType: 1,
      type: 1,
      rate: null,
      changeStatus: 1,
      shortcutKey: 'F3',
      buttonColor: '#008000',
      fontColor: '#ffffff',
    });

    service.update('5001', payload).subscribe();
    const putRequest = httpTesting.expectOne('/api/v1/currencies/5001');
    expect(putRequest.request.method).toBe('PUT');
    expect(putRequest.request.body).toEqual(payload);
    putRequest.flush({ id: '5001' });

    service.delete('5001').subscribe();
    const deleteRequest = httpTesting.expectOne('/api/v1/currencies/5001');
    expect(deleteRequest.request.method).toBe('DELETE');
    deleteRequest.flush(null);
  });
});
