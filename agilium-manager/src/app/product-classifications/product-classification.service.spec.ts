import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ProductClassificationItem, ProductClassificationPage } from './product-classification.models';
import { ProductClassificationService } from './product-classification.service';

describe('ProductClassificationService', () => {
  let service: ProductClassificationService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ProductClassificationService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('lists departments with trimmed search, status and pagination', () => {
    let page: ProductClassificationPage | undefined;
    service.getPage('departments', '  mercearia  ', 2, 20, 1).subscribe((value) => (page = value));

    const request = httpTesting.expectOne(
      '/api/v1/products/departments?page=2&pageSize=20&search=mercearia&status=1',
    );
    expect(request.request.method).toBe('GET');
    request.flush({ items: [], page: 2, pageSize: 20, totalCount: 0 });

    expect(page).toEqual({ items: [], page: 2, pageSize: 20, totalCount: 0 });
  });

  it('omits empty search and undefined status from the query string', () => {
    service.getPage('brands', '   ', 1, 20).subscribe();

    const request = httpTesting.expectOne('/api/v1/products/brands?page=1&pageSize=20');
    expect(request.request.params.has('search')).toBe(false);
    expect(request.request.params.has('status')).toBe(false);
    request.flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
  });

  it('creates, loads, updates and deletes brands on the brands base path', () => {
    let created: { id: string } | undefined;
    service.create('brands', { name: 'Marca A', status: 1 }).subscribe((value) => (created = value));
    const postRequest = httpTesting.expectOne('/api/v1/products/brands');
    expect(postRequest.request.method).toBe('POST');
    expect(postRequest.request.body).toEqual({ name: 'Marca A', status: 1 });
    postRequest.flush({ id: '9501' });
    expect(created).toEqual({ id: '9501' });

    const detail: ProductClassificationItem = {
      id: '9501',
      code: '000001',
      name: 'Marca A',
      status: 1,
      productCount: 1,
    };
    let loaded: ProductClassificationItem | undefined;
    service.getById('brands', '9501').subscribe((value) => (loaded = value));
    const getRequest = httpTesting.expectOne('/api/v1/products/brands/9501');
    expect(getRequest.request.method).toBe('GET');
    getRequest.flush(detail);
    expect(loaded).toEqual(detail);

    service.update('brands', '9501', { name: 'Marca B', status: 0 }).subscribe();
    const putRequest = httpTesting.expectOne('/api/v1/products/brands/9501');
    expect(putRequest.request.method).toBe('PUT');
    expect(putRequest.request.body).toEqual({ name: 'Marca B', status: 0 });
    putRequest.flush({ id: '9501' });

    service.delete('brands', '9501').subscribe();
    const deleteRequest = httpTesting.expectOne('/api/v1/products/brands/9501');
    expect(deleteRequest.request.method).toBe('DELETE');
    deleteRequest.flush(null);
  });
});
