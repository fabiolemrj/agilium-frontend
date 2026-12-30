import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { InventoryPage, InventoryWriteRequest } from './inventory-directory.models';
import { InventoryDirectoryService } from './inventory-directory.service';

describe('InventoryDirectoryService', () => {
  let service: InventoryDirectoryService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(InventoryDirectoryService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('sends paging, search and filters to the inventory endpoint', () => {
    let response: InventoryPage | undefined;
    service.getPage(' tanque ', 2, 20, { status: 1, type: 2 }).subscribe((value) => {
      response = value;
    });

    const request = httpTesting.expectOne((candidate) => candidate.url === '/api/v1/inventory');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('search')).toBe('tanque');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('pageSize')).toBe('20');
    expect(request.request.params.get('status')).toBe('1');
    expect(request.request.params.get('type')).toBe('2');
    request.flush({
      items: [
        {
          stockId: '9223372036854775807',
          description: 'Tanque 01',
          type: 1,
          capacity: 15000,
          status: 1,
          productCount: 2,
        },
      ],
      page: 2,
      pageSize: 20,
      totalCount: 21,
    });

    expect(response?.items[0].stockId).toBe('9223372036854775807');
    expect(response?.items[0].capacity).toBe(15000);
    expect(response?.items[0].productCount).toBe(2);
  });

  it('omits empty search and undefined filters', () => {
    service.getPage('   ', 1, 20).subscribe();

    const request = httpTesting.expectOne((candidate) => candidate.url === '/api/v1/inventory');
    expect(request.request.params.has('search')).toBe(false);
    expect(request.request.params.has('status')).toBe(false);
    expect(request.request.params.has('type')).toBe(false);
    request.flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
  });

  it('creates, reads, updates and deletes stocks', () => {
    const payload: InventoryWriteRequest = {
      description: 'Tanque 01',
      type: 1,
      capacity: 15000,
      status: 1,
    };

    let created: { id: string } | undefined;
    service.create(payload).subscribe((value) => (created = value));
    const createRequest = httpTesting.expectOne('/api/v1/inventory');
    expect(createRequest.request.method).toBe('POST');
    expect(createRequest.request.body).toEqual(payload);
    createRequest.flush({ id: '605' });
    expect(created?.id).toBe('605');

    service.getById('605').subscribe();
    const detailRequest = httpTesting.expectOne('/api/v1/inventory/605');
    expect(detailRequest.request.method).toBe('GET');
    detailRequest.flush({
      stockId: '605',
      description: 'Tanque 01',
      type: 1,
      capacity: 15000,
      status: 1,
      productCount: 0,
    });

    service.update('605', payload).subscribe();
    const updateRequest = httpTesting.expectOne('/api/v1/inventory/605');
    expect(updateRequest.request.method).toBe('PUT');
    expect(updateRequest.request.body).toEqual(payload);
    updateRequest.flush({ id: '605' });

    service.delete('605').subscribe();
    const deleteRequest = httpTesting.expectOne('/api/v1/inventory/605');
    expect(deleteRequest.request.method).toBe('DELETE');
    deleteRequest.flush(null);
  });

  it('reads the paged stock sublists', () => {
    service.getProducts('601', ' gás ', 2, 50).subscribe();
    const products = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/inventory/601/products',
    );
    expect(products.request.method).toBe('GET');
    expect(products.request.params.get('search')).toBe('gás');
    expect(products.request.params.get('page')).toBe('2');
    expect(products.request.params.get('pageSize')).toBe('50');
    products.flush({ items: [], page: 2, pageSize: 50, totalCount: 0 });

    service.getProducts('601', '   ', 1, 50).subscribe();
    const withoutSearch = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/inventory/601/products',
    );
    expect(withoutSearch.request.params.has('search')).toBe(false);
    withoutSearch.flush({ items: [], page: 1, pageSize: 50, totalCount: 0 });

    service.getMovements('601', 1, 50).subscribe();
    const movements = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/inventory/601/movements',
    );
    expect(movements.request.method).toBe('GET');
    expect(movements.request.params.get('page')).toBe('1');
    expect(movements.request.params.get('pageSize')).toBe('50');
    movements.flush({ items: [], page: 1, pageSize: 50, totalCount: 0 });

    service.getComposition('601', 1, 50).subscribe();
    const composition = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/inventory/601/composition',
    );
    expect(composition.request.method).toBe('GET');
    expect(composition.request.params.get('page')).toBe('1');
    expect(composition.request.params.get('pageSize')).toBe('50');
    composition.flush({ items: [], page: 1, pageSize: 50, totalCount: 0 });
  });
});
