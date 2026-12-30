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

  it('requests the read-only company list', () => {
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
});
