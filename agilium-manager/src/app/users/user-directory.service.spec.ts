import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  UserCompanyAccess,
  UserDirectoryEntry,
  UserDirectoryPage,
} from './user-directory.models';
import { UserDirectoryService } from './user-directory.service';

describe('UserDirectoryService', () => {
  let service: UserDirectoryService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(UserDirectoryService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('sends a bounded read-only search and paging request', () => {
    let response: UserDirectoryPage | undefined;
    service.getPage('alpha', 3, 25).subscribe((value) => (response = value));

    const request = httpTesting.expectOne((candidate) => candidate.url === '/api/v1/users');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('search')).toBe('alpha');
    expect(request.request.params.get('page')).toBe('3');
    expect(request.request.params.get('pageSize')).toBe('25');
    request.flush({
      items: [
        {
          userId: '9223372036854775807',
          displayName: 'Synthetic User',
          userName: 'synthetic',
          email: null,
          profileName: null,
          active: true,
        },
      ],
      page: 3,
      pageSize: 25,
      totalCount: 1,
    });

    expect(response?.items[0].userId).toBe('9223372036854775807');
    expect(response?.page).toBe(3);
    expect(response?.pageSize).toBe(25);
  });

  it('omits empty search text while preserving the page parameters', () => {
    service.getPage('   ', 1, 20).subscribe();

    const request = httpTesting.expectOne((candidate) => candidate.url === '/api/v1/users');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.has('search')).toBe(false);
    expect(request.request.params.get('page')).toBe('1');
    expect(request.request.params.get('pageSize')).toBe('20');
    request.flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
  });

  it('maps status and profile filters into query parameters', () => {
    service.getPage('alpha', 2, 20, { active: true, profileId: '2' }).subscribe();

    const request = httpTesting.expectOne((candidate) => candidate.url === '/api/v1/users');
    expect(request.request.params.get('active')).toBe('true');
    expect(request.request.params.get('profileId')).toBe('2');
    request.flush({ items: [], page: 2, pageSize: 20, totalCount: 0 });
  });

  it('serializes the inactive filter and omits an empty profile filter', () => {
    service.getPage('', 1, 20, { active: false }).subscribe();

    const request = httpTesting.expectOne((candidate) => candidate.url === '/api/v1/users');
    expect(request.request.params.get('active')).toBe('false');
    expect(request.request.params.has('profileId')).toBe(false);
    request.flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
  });

  it('requests the read-only detail by id', () => {
    let response: UserDirectoryEntry | undefined;
    service.getById('9223372036854775807').subscribe((value) => (response = value));

    const request = httpTesting.expectOne('/api/v1/users/9223372036854775807');
    expect(request.request.method).toBe('GET');
    request.flush({
      userId: '9223372036854775807',
      displayName: 'Synthetic User',
      userName: 'synthetic',
      email: null,
      profileName: null,
      active: true,
    });

    expect(response?.userId).toBe('9223372036854775807');
  });

  it('requests the read-only company access for a user', () => {
    let response: UserCompanyAccess | undefined;
    service.getCompanies('9').subscribe((value) => (response = value));

    const request = httpTesting.expectOne('/api/v1/users/9/companies');
    expect(request.request.method).toBe('GET');
    request.flush({
      userId: '9',
      displayName: 'Synthetic User',
      companies: [{ companyId: '1', displayName: 'Main Company', authorized: true }],
    });

    expect(response?.companies[0].authorized).toBe(true);
  });

  it('updates a user with the approved payload only', () => {
    let response: { id: string } | undefined;
    service
      .update('9223372036854775807', {
        displayName: 'Gamma Updated',
        userName: 'gamma2',
        email: 'gamma2@example.test',
        profileId: '2',
      })
      .subscribe((value) => (response = value));

    const request = httpTesting.expectOne('/api/v1/users/9223372036854775807');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      displayName: 'Gamma Updated',
      userName: 'gamma2',
      email: 'gamma2@example.test',
      profileId: '2',
    });
    request.flush({ id: '9223372036854775807' });

    expect(response?.id).toBe('9223372036854775807');
  });

  it('calls the matching activate or deactivate action', () => {
    let result: { id: string; active: boolean } | undefined;
    service.setActive('9', false).subscribe((value) => (result = value));
    const deactivate = httpTesting.expectOne('/api/v1/users/9/deactivate');
    expect(deactivate.request.method).toBe('POST');
    deactivate.flush({ id: '9', active: false });
    expect(result?.active).toBe(false);

    service.setActive('9', true).subscribe((value) => (result = value));
    const activate = httpTesting.expectOne('/api/v1/users/9/activate');
    expect(activate.request.method).toBe('POST');
    activate.flush({ id: '9', active: true });
    expect(result?.active).toBe(true);
  });

  it('replaces the authorized companies of a user', () => {
    let result: { authorizedCount: number } | undefined;
    service.replaceCompanies('9', ['1', '2']).subscribe((value) => (result = value));

    const request = httpTesting.expectOne('/api/v1/users/9/companies');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ companyIds: ['1', '2'] });
    request.flush({ userId: '9', authorizedCount: 2, allCompaniesAuthorized: false });

    expect(result?.authorizedCount).toBe(2);
  });
});
