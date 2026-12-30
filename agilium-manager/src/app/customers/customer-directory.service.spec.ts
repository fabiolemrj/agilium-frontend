import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CustomerPage, CustomerWriteRequest } from './customer-directory.models';
import { CustomerDirectoryService } from './customer-directory.service';

describe('CustomerDirectoryService', () => {
  let service: CustomerDirectoryService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CustomerDirectoryService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('sends paging, search and filters to the clients endpoint', () => {
    let response: CustomerPage | undefined;
    service.getPage('  alpha  ', 2, 20, { status: 1, type: 'F' }).subscribe((value) => {
      response = value;
    });

    const request = httpTesting.expectOne((candidate) => candidate.url === '/api/v1/clients');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('search')).toBe('alpha');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('pageSize')).toBe('20');
    expect(request.request.params.get('status')).toBe('1');
    expect(request.request.params.get('type')).toBe('F');
    request.flush({
      items: [
        {
          clientId: '9223372036854775807',
          code: '000001',
          name: 'Alpha Cliente',
          type: 'F',
          status: 1,
          document: '12345678901',
          city: 'Belo Horizonte',
          state: 'MG',
          publicEmail: 0,
          publicSms: 0,
          createdAt: '2026-01-10T08:30:00',
        },
      ],
      page: 2,
      pageSize: 20,
      totalCount: 21,
    });

    expect(response?.items[0].clientId).toBe('9223372036854775807');
    expect(response?.totalCount).toBe(21);
  });

  it('omits empty search and undefined filters', () => {
    service.getPage('  ', 1, 20).subscribe();

    const request = httpTesting.expectOne((candidate) => candidate.url === '/api/v1/clients');
    expect(request.request.params.has('search')).toBe(false);
    expect(request.request.params.has('status')).toBe(false);
    expect(request.request.params.has('type')).toBe(false);
    request.flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
  });

  it('creates, updates and deletes clients', () => {
    const payload: CustomerWriteRequest = {
      name: 'Novo Cliente',
      type: 'F',
      status: 1,
      publicEmail: 0,
      publicSms: 0,
      cpf: '12345678901',
      rg: null,
      birthDate: null,
      corporateName: null,
      cnpj: null,
      stateRegistration: null,
      address: { street: 'Rua A', number: null, complement: null, district: null, zipCode: null, city: null, state: null, country: null, ibge: null, reference: null },
      billingAddress: null,
      invoiceAddress: null,
      deliveryAddress: null,
      contacts: [{ type: 6, description1: 'a@b.com', description2: null }],
    };

    let created: { id: string } | undefined;
    service.create(payload).subscribe((value) => (created = value));
    const createRequest = httpTesting.expectOne('/api/v1/clients');
    expect(createRequest.request.method).toBe('POST');
    expect(createRequest.request.body).toEqual(payload);
    createRequest.flush({ id: '301' });
    expect(created?.id).toBe('301');

    service.getById('301').subscribe();
    const detailRequest = httpTesting.expectOne('/api/v1/clients/301');
    expect(detailRequest.request.method).toBe('GET');
    detailRequest.flush({ clientId: '301', code: '000004', name: 'Novo Cliente' });

    service.update('301', payload).subscribe();
    const updateRequest = httpTesting.expectOne('/api/v1/clients/301');
    expect(updateRequest.request.method).toBe('PUT');
    expect(updateRequest.request.body).toEqual(payload);
    updateRequest.flush({ id: '301' });

    service.delete('301').subscribe();
    const deleteRequest = httpTesting.expectOne('/api/v1/clients/301');
    expect(deleteRequest.request.method).toBe('DELETE');
    deleteRequest.flush(null);
  });
});
