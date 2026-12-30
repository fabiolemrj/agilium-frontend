import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SupplierPage, SupplierWriteRequest } from './supplier-directory.models';
import { SupplierDirectoryService } from './supplier-directory.service';

describe('SupplierDirectoryService', () => {
  let service: SupplierDirectoryService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SupplierDirectoryService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('sends paging, search and filters to the suppliers endpoint', () => {
    let response: SupplierPage | undefined;
    service.getPage(' alpha ', 2, 20, { status: 1, type: 'J' }).subscribe((value) => {
      response = value;
    });

    const request = httpTesting.expectOne((candidate) => candidate.url === '/api/v1/suppliers');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('search')).toBe('alpha');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('pageSize')).toBe('20');
    expect(request.request.params.get('status')).toBe('1');
    expect(request.request.params.get('type')).toBe('J');
    request.flush({
      items: [
        {
          supplierId: '9223372036854775807',
          code: '000001',
          corporateName: 'Alpha Distribuidora LTDA',
          tradeName: 'Alpha Dist',
          type: 'J',
          document: '11.222.333/0001-44',
          city: 'Contagem',
          state: 'MG',
          status: 1,
          taxType: 1,
        },
      ],
      page: 2,
      pageSize: 20,
      totalCount: 21,
    });

    expect(response?.items[0].supplierId).toBe('9223372036854775807');
    expect(response?.totalCount).toBe(21);
  });

  it('omits empty search and undefined filters', () => {
    service.getPage('   ', 1, 20).subscribe();

    const request = httpTesting.expectOne((candidate) => candidate.url === '/api/v1/suppliers');
    expect(request.request.params.has('search')).toBe(false);
    expect(request.request.params.has('status')).toBe(false);
    expect(request.request.params.has('type')).toBe(false);
    request.flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
  });

  it('creates, updates and deletes suppliers', () => {
    const payload: SupplierWriteRequest = {
      corporateName: 'Nova Distribuidora',
      tradeName: null,
      type: 'J',
      document: '12345678000199',
      stateRegistration: null,
      taxType: 1,
      status: 1,
      address: {
        street: 'Av Central',
        number: null,
        complement: null,
        district: null,
        zipCode: null,
        city: null,
        state: null,
        country: null,
        ibge: null,
        reference: null,
      },
      contacts: [],
    };

    let created: { id: string } | undefined;
    service.create(payload).subscribe((value) => (created = value));
    const createRequest = httpTesting.expectOne('/api/v1/suppliers');
    expect(createRequest.request.method).toBe('POST');
    expect(createRequest.request.body).toEqual(payload);
    createRequest.flush({ id: '501' });
    expect(created?.id).toBe('501');

    service.getById('501').subscribe();
    const detailRequest = httpTesting.expectOne('/api/v1/suppliers/501');
    expect(detailRequest.request.method).toBe('GET');
    detailRequest.flush({ supplierId: '501', code: '000004', corporateName: 'Nova Distribuidora' });

    service.update('501', payload).subscribe();
    const updateRequest = httpTesting.expectOne('/api/v1/suppliers/501');
    expect(updateRequest.request.method).toBe('PUT');
    expect(updateRequest.request.body).toEqual(payload);
    updateRequest.flush({ id: '501' });

    service.delete('501').subscribe();
    const deleteRequest = httpTesting.expectOne('/api/v1/suppliers/501');
    expect(deleteRequest.request.method).toBe('DELETE');
    deleteRequest.flush(null);
  });
});
