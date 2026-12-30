import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ProfilePermissions, ProfileSummary } from './profile-directory.models';
import { ProfileDirectoryService } from './profile-directory.service';

describe('ProfileDirectoryService', () => {
  let service: ProfileDirectoryService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ProfileDirectoryService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('requests the read-only profile list', () => {
    let response: ProfileSummary[] | undefined;
    service.list().subscribe((value) => (response = value));

    const request = httpTesting.expectOne('/api/v1/profiles');
    expect(request.request.method).toBe('GET');
    request.flush([{ profileId: '1', description: 'Manager', userCount: 1 }]);

    expect(response).toEqual([{ profileId: '1', description: 'Manager', userCount: 1 }]);
  });

  it('requests the read-only profile permissions', () => {
    let response: ProfilePermissions | undefined;
    service.getPermissions('7').subscribe((value) => (response = value));

    const request = httpTesting.expectOne('/api/v1/profiles/7/permissions');
    expect(request.request.method).toBe('GET');
    request.flush({
      profileId: '7',
      profileName: 'Manager',
      areas: [],
    });

    expect(response?.profileId).toBe('7');
  });

  it('creates a profile with only the description', () => {
    let response: { id: string } | undefined;
    service.create('Auditor').subscribe((value) => (response = value));

    const request = httpTesting.expectOne('/api/v1/profiles');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ description: 'Auditor' });
    request.flush({ id: '3' });

    expect(response?.id).toBe('3');
  });

  it('renames a profile with PUT and deletes it with DELETE', () => {
    let renamed: { id: string; description: string } | undefined;
    service.rename('2', 'Operador').subscribe((value) => (renamed = value));

    const rename = httpTesting.expectOne('/api/v1/profiles/2');
    expect(rename.request.method).toBe('PUT');
    expect(rename.request.body).toEqual({ description: 'Operador' });
    rename.flush({ id: '2', description: 'Operador' });
    expect(renamed?.description).toBe('Operador');

    service.remove('2').subscribe();
    const remove = httpTesting.expectOne('/api/v1/profiles/2');
    expect(remove.request.method).toBe('DELETE');
    remove.flush(null);
  });

  it('replaces the profile permissions with the selected area ids', () => {
    let response: { selectedCount: number } | undefined;
    service.replacePermissions('2', ['10', '12']).subscribe((value) => (response = value));

    const request = httpTesting.expectOne('/api/v1/profiles/2/permissions');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ areaIds: ['10', '12'] });
    request.flush({ profileId: '2', selectedCount: 2, allAreasSelected: false });

    expect(response?.selectedCount).toBe(2);
  });
});
