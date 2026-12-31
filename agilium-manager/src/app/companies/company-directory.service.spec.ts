import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CompanySummary, CompanyUsers } from './company-directory.models';
import { CompanyDirectoryService } from './company-directory.service';

describe('CompanyDirectoryService', () => {
  let service: CompanyDirectoryService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CompanyDirectoryService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('requests the company list', () => {
    let response: CompanySummary[] | undefined;
    service.list().subscribe((value) => (response = value));

    const request = httpTesting.expectOne('/api/v1/companies');
    expect(request.request.method).toBe('GET');
    request.flush([{ companyId: '1', displayName: 'Main Company', authorizedUserCount: 2 }]);

    expect(response).toEqual([
      { companyId: '1', displayName: 'Main Company', authorizedUserCount: 2 },
    ]);
  });

  it('requests the authorized users of a company', () => {
    let response: CompanyUsers | undefined;
    service.getUsers('1').subscribe((value) => (response = value));

    const request = httpTesting.expectOne('/api/v1/companies/1/users');
    expect(request.request.method).toBe('GET');
    request.flush({ companyId: '1', displayName: 'Main Company', users: [] });

    expect(response?.companyId).toBe('1');
  });

  it('loads, creates, updates and removes a company registration', () => {
    service.getById('170125212778496001').subscribe();
    const detail = httpTesting.expectOne('/api/v1/companies/170125212778496001');
    expect(detail.request.method).toBe('GET');
    detail.flush({
      companyId: '170125212778496001',
      code: '000001',
      corporateName: 'EMPRESA TESTE LTDA',
      fantasyName: 'EMPRESA TESTE',
      cnpj: '12.345.678/0001-90',
      stateRegistration: null,
      stateRegistrationLinked: null,
      municipalRegistration: null,
      distributorName: null,
      juntaRegistration: null,
      storageCapacity: null,
      isMicroCompany: 0,
      isPresumedProfit: 0,
      companyType: 2,
      crt: 1,
      cscId: null,
      hasCsc: false,
      cnae: null,
      cscHomologId: null,
      hasCscHomolog: false,
      siteMercadoStoreId: null,
      siteMercadoClientId: null,
      hasSiteMercadoClientSecret: false,
      address: {
        addressId: '7001',
        street: 'Rua Principal',
        number: '100',
        complement: null,
        district: null,
        zipCode: null,
        city: 'Sao Paulo',
        state: 'SP',
        country: 'Brasil',
        ibge: null,
        reference: null,
      },
      contacts: [],
    });

    const payload = {
      code: null,
      corporateName: 'NOVA EMPRESA LTDA',
      fantasyName: 'Nova Empresa',
      cnpj: '11.222.333/0001-44',
      stateRegistration: null,
      stateRegistrationLinked: null,
      municipalRegistration: null,
      distributorName: null,
      juntaRegistration: null,
      storageCapacity: null,
      isMicroCompany: 0,
      isPresumedProfit: 0,
      companyType: 2,
      crt: 1,
      cscId: null,
      csc: null,
      cnae: null,
      cscHomologId: null,
      cscHomolog: null,
      siteMercadoStoreId: null,
      siteMercadoClientId: null,
      siteMercadoClientSecret: null,
      address: {
        street: 'Rua Nova',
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

    let created: { id: string; code: string | null } | undefined;
    service.create(payload).subscribe((value) => (created = value));
    const post = httpTesting.expectOne('/api/v1/companies');
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual(payload);
    post.flush({ id: '900000000000000123', code: '000002' });
    expect(created).toEqual({ id: '900000000000000123', code: '000002' });

    service.update('900000000000000123', payload).subscribe();
    const put = httpTesting.expectOne('/api/v1/companies/900000000000000123');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual(payload);
    put.flush({ id: '900000000000000123', code: '000002' });

    service.remove('900000000000000123').subscribe();
    const remove = httpTesting.expectOne('/api/v1/companies/900000000000000123');
    expect(remove.request.method).toBe('DELETE');
    remove.flush(null);
  });
});
