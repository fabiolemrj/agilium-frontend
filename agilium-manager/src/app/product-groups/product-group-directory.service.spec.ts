import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ProductGroupDirectoryService } from './product-group-directory.service';
import { ProductGroupPage, ProductSubGroupItem } from './product-group-directory.models';

describe('ProductGroupDirectoryService', () => {
  let service: ProductGroupDirectoryService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ProductGroupDirectoryService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('lists groups with trimmed search, status and pagination', () => {
    let page: ProductGroupPage | undefined;
    service.getPage('  bebidas  ', 1, 20, 0).subscribe((value) => (page = value));

    const request = httpTesting.expectOne(
      '/api/v1/products/groups?page=1&pageSize=20&search=bebidas&status=0',
    );
    expect(request.request.method).toBe('GET');
    request.flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
    expect(page?.items).toEqual([]);
  });

  it('omits empty search and undefined status from the query string', () => {
    service.getPage('  ', 3, 20).subscribe();

    const request = httpTesting.expectOne('/api/v1/products/groups?page=3&pageSize=20');
    expect(request.request.params.has('search')).toBe(false);
    expect(request.request.params.has('status')).toBe(false);
    request.flush({ items: [], page: 3, pageSize: 20, totalCount: 0 });
  });

  it('creates, loads, updates and deletes groups', () => {
    service.create({ name: 'Bebidas', status: 1 }).subscribe();
    const postRequest = httpTesting.expectOne('/api/v1/products/groups');
    expect(postRequest.request.method).toBe('POST');
    expect(postRequest.request.body).toEqual({ name: 'Bebidas', status: 1 });
    postRequest.flush({ id: '7001' });

    service.getById('7001').subscribe();
    const getRequest = httpTesting.expectOne('/api/v1/products/groups/7001');
    expect(getRequest.request.method).toBe('GET');
    getRequest.flush({
      groupId: '7001',
      code: '000001',
      name: 'Bebidas',
      status: 1,
      productCount: 3,
      subGroupCount: 1,
    });

    service.update('7001', { name: 'Bebidas 2', status: 0 }).subscribe();
    const putRequest = httpTesting.expectOne('/api/v1/products/groups/7001');
    expect(putRequest.request.method).toBe('PUT');
    expect(putRequest.request.body).toEqual({ name: 'Bebidas 2', status: 0 });
    putRequest.flush({ id: '7001' });

    service.delete('7001').subscribe();
    const deleteRequest = httpTesting.expectOne('/api/v1/products/groups/7001');
    expect(deleteRequest.request.method).toBe('DELETE');
    deleteRequest.flush(null);
  });

  it('manages subgroups under the group path', () => {
    let rows: ProductSubGroupItem[] | undefined;
    service.getSubGroups('7001').subscribe((value) => (rows = value));
    const listRequest = httpTesting.expectOne('/api/v1/products/groups/7001/subgroups');
    expect(listRequest.request.method).toBe('GET');
    const items: ProductSubGroupItem[] = [
      { subGroupId: '8001', groupId: '7001', name: 'Refrigerantes', status: 1, productCount: 2 },
    ];
    listRequest.flush(items);
    expect(rows).toEqual(items);

    service.createSubGroup('7001', { name: 'Cervejas', status: 1 }).subscribe();
    const postRequest = httpTesting.expectOne('/api/v1/products/groups/7001/subgroups');
    expect(postRequest.request.method).toBe('POST');
    expect(postRequest.request.body).toEqual({ name: 'Cervejas', status: 1 });
    postRequest.flush({ id: '8002' });

    service.updateSubGroup('7001', '8002', { name: 'Cerveja', status: 0 }).subscribe();
    const putRequest = httpTesting.expectOne('/api/v1/products/groups/7001/subgroups/8002');
    expect(putRequest.request.method).toBe('PUT');
    expect(putRequest.request.body).toEqual({ name: 'Cerveja', status: 0 });
    putRequest.flush({ id: '8002' });

    service.deleteSubGroup('7001', '8002').subscribe();
    const deleteRequest = httpTesting.expectOne('/api/v1/products/groups/7001/subgroups/8002');
    expect(deleteRequest.request.method).toBe('DELETE');
    deleteRequest.flush(null);
  });
});
