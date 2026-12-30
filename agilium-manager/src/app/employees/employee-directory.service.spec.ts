import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { EmployeePage } from './employee-directory.models';
import { EmployeeDirectoryService } from './employee-directory.service';

describe('EmployeeDirectoryService', () => {
  let service: EmployeeDirectoryService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(EmployeeDirectoryService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('lists employees with trimmed search, status and pagination', () => {
    let page: EmployeePage | undefined;
    service.getPage('  ana  ', 2, 20, 1).subscribe((value) => (page = value));

    const request = httpTesting.expectOne(
      '/api/v1/employees?page=2&pageSize=20&search=ana&status=1',
    );
    expect(request.request.method).toBe('GET');
    request.flush({ items: [], page: 2, pageSize: 20, totalCount: 0 });

    expect(page).toEqual({ items: [], page: 2, pageSize: 20, totalCount: 0 });
  });

  it('omits empty search and undefined status from the query string', () => {
    service.getPage('   ', 1, 20).subscribe();

    const request = httpTesting.expectOne('/api/v1/employees?page=1&pageSize=20');
    expect(request.request.params.has('search')).toBe(false);
    expect(request.request.params.has('status')).toBe(false);
    request.flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
  });

  it('loads the available users with and without the employee filter', () => {
    let names: string[] | undefined;
    service.getLookups().subscribe((value) => (names = value.users.map((user) => user.userName)));
    const plain = httpTesting.expectOne('/api/v1/employees/lookups');
    expect(plain.request.method).toBe('GET');
    plain.flush({ users: [{ id: '903', userName: 'carla', name: 'Carla' }] });
    expect(names).toEqual(['carla']);

    service.getLookups('6201').subscribe();
    const filtered = httpTesting.expectOne('/api/v1/employees/lookups?employeeId=6201');
    expect(filtered.request.params.get('employeeId')).toBe('6201');
    filtered.flush({ users: [] });
  });

  it('creates, loads, updates and deletes employees', () => {
    const payload = {
      code: null,
      name: 'Ana',
      status: 1,
      shift: 1,
      nightShift: 0,
      role: 1,
      cpf: null,
      rg: null,
      hiredAt: null,
      dismissedAt: null,
      rfidCode: null,
      userId: null,
      address: null,
    };

    let created: { id: string } | undefined;
    service.create(payload).subscribe((value) => (created = value));
    const postRequest = httpTesting.expectOne('/api/v1/employees');
    expect(postRequest.request.method).toBe('POST');
    expect(postRequest.request.body).toEqual(payload);
    postRequest.flush({ id: '6300' });
    expect(created).toEqual({ id: '6300' });

    service.getById('6201').subscribe();
    const getRequest = httpTesting.expectOne('/api/v1/employees/6201');
    expect(getRequest.request.method).toBe('GET');
    getRequest.flush({
      employeeId: '6201',
      code: '000001',
      name: 'Ana',
      status: 1,
      shift: 1,
      nightShift: 0,
      role: 1,
      cpf: null,
      rg: null,
      hiredAt: null,
      dismissedAt: null,
      rfidCode: null,
      userId: null,
      userName: null,
      profileName: null,
      address: null,
    });

    service.update('6201', payload).subscribe();
    const putRequest = httpTesting.expectOne('/api/v1/employees/6201');
    expect(putRequest.request.method).toBe('PUT');
    expect(putRequest.request.body).toEqual(payload);
    putRequest.flush({ id: '6201' });

    service.delete('6201').subscribe();
    const deleteRequest = httpTesting.expectOne('/api/v1/employees/6201');
    expect(deleteRequest.request.method).toBe('DELETE');
    deleteRequest.flush(null);
  });
});
