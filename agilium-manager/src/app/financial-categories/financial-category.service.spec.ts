import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FinancialCategoryPage } from './financial-category.models';
import { FinancialCategoryService } from './financial-category.service';

describe('FinancialCategoryService', () => {
  let service: FinancialCategoryService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(FinancialCategoryService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  const emptyPage: FinancialCategoryPage = {
    items: [],
    page: 1,
    pageSize: 20,
    totalCount: 0,
  };

  it('lists categories with trimmed search, status and pagination', () => {
    let page: FinancialCategoryPage | undefined;
    service.getPage('  cliente  ', 2, 20, 1).subscribe((value) => (page = value));

    const request = httpTesting.expectOne(
      '/api/v1/finance/categories?page=2&pageSize=20&search=cliente&status=1',
    );
    expect(request.request.method).toBe('GET');
    request.flush(emptyPage);

    expect(page).toEqual(emptyPage);
  });

  it('omits empty search and undefined status', () => {
    service.getPage('   ', 1, 20).subscribe();

    const request = httpTesting.expectOne('/api/v1/finance/categories?page=1&pageSize=20');
    expect(request.request.params.has('search')).toBe(false);
    expect(request.request.params.has('status')).toBe(false);
    request.flush(emptyPage);
  });

  it('creates, loads, updates and deletes categories', () => {
    const payload = { name: 'CLIENTE', status: 1 };

    let created: { id: string } | undefined;
    service.create(payload).subscribe((value) => (created = value));
    const post = httpTesting.expectOne('/api/v1/finance/categories');
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual(payload);
    post.flush({ id: '3101' });
    expect(created).toEqual({ id: '3101' });

    service.getById('3101').subscribe();
    const detail = httpTesting.expectOne('/api/v1/finance/categories/3101');
    expect(detail.request.method).toBe('GET');
    detail.flush({ id: '3101', name: 'CLIENTE', status: 1 });

    service.update('3101', { name: 'CLIENTES', status: 0 }).subscribe();
    const put = httpTesting.expectOne('/api/v1/finance/categories/3101');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ name: 'CLIENTES', status: 0 });
    put.flush({ id: '3101' });

    service.delete('3101').subscribe();
    const remove = httpTesting.expectOne('/api/v1/finance/categories/3101');
    expect(remove.request.method).toBe('DELETE');
    remove.flush(null);
  });
});
