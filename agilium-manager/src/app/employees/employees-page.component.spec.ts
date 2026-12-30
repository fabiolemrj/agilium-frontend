import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { EmployeesPageComponent } from './employees-page.component';

describe('EmployeesPageComponent', () => {
  let fixture: ComponentFixture<EmployeesPageComponent>;
  let httpTesting: HttpTestingController;
  const userSignal = signal<AuthenticatedUser | null>(null);

  function authenticatedWith(permissions: string[]): void {
    userSignal.set({
      id: 9,
      userName: 'tester',
      displayName: 'Tester',
      companyId: 1,
      roles: [],
      permissions,
    });
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function employeesPage(items: unknown[]) {
    return { items, page: 1, pageSize: 20, totalCount: items.length };
  }

  const employee = {
    employeeId: '6201',
    code: '000001',
    name: 'Ana',
    status: 1,
    shift: 1,
    document: '12345678901',
    rfidCode: null,
    userName: 'ana',
    profileName: 'Operador',
    companyName: 'Empresa Teste',
  };
  const listUrl = '/api/v1/employees?page=1&pageSize=20';

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [EmployeesPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(EmployeesPageComponent);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('shows loading and then the explicit empty state', () => {
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();

    httpTesting.expectOne(listUrl).flush(employeesPage([]));
    fixture.detectChanges();

    expect(element().querySelector('[data-state="empty"]')?.textContent).toContain(
      'Nenhum funcionário encontrado',
    );
  });

  it('renders the employees with labels and hides write actions without permissions', () => {
    authenticatedWith(['TAG:1011']);
    httpTesting.expectOne(listUrl).flush(employeesPage([employee]));
    fixture.detectChanges();

    const row = element().querySelector('[data-employee-row="6201"]');
    expect(row?.textContent).toContain('000001');
    expect(row?.textContent).toContain('Ana');
    expect(row?.textContent).toContain('12345678901');
    expect(row?.textContent).toContain('Ativo');
    expect(row?.textContent).toContain('Diurno');
    expect(row?.textContent).toContain('ana');
    expect(row?.textContent).toContain('Operador');
    expect(row?.textContent).toContain('Empresa Teste');
    expect(element().querySelector('[data-action="new-employee"]')).toBeNull();
    expect(element().querySelector('[data-edit-employee="6201"]')).toBeNull();
    expect(element().querySelector('[data-delete-employee="6201"]')).toBeNull();
    expect(element().querySelector('.readonly-badge')).not.toBeNull();
  });

  it('creates an employee through the form dialog and reloads the list', () => {
    authenticatedWith(['TAG:1011', 'TAG:2032', 'TAG:2035', 'TAG:2033']);
    httpTesting.expectOne(listUrl).flush(employeesPage([employee]));
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-action="new-employee"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('#employee-form-title')?.textContent).toContain(
      'Novo funcionário',
    );

    httpTesting
      .expectOne('/api/v1/employees/lookups')
      .flush({ users: [{ id: '903', userName: 'carla', name: 'Carla' }] });
    fixture.detectChanges();

    const nameInput = element().querySelector<HTMLInputElement>('#employee-form-name')!;
    nameInput.value = '  Carla  ';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    element()
      .querySelector<HTMLFormElement>('[data-modal="backdrop"] form')!
      .dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const postRequest = httpTesting.expectOne('/api/v1/employees');
    expect(postRequest.request.method).toBe('POST');
    expect(postRequest.request.body).toEqual({
      code: null,
      name: 'Carla',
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
    });
    postRequest.flush({ id: '6300' });
    fixture.detectChanges();

    expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
      'Funcionário incluído com sucesso.',
    );
    httpTesting.expectOne(listUrl).flush(employeesPage([employee]));
  });

  it('maps the in-use conflict when deleting an employee', () => {
    authenticatedWith(['TAG:1011', 'TAG:2035', 'TAG:2033']);
    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      httpTesting.expectOne(listUrl).flush(employeesPage([employee]));
      fixture.detectChanges();

      element().querySelector<HTMLButtonElement>('[data-delete-employee="6201"]')!.click();
      fixture.detectChanges();

      const deleteRequest = httpTesting.expectOne('/api/v1/employees/6201');
      expect(deleteRequest.request.method).toBe('DELETE');
      deleteRequest.flush({ error: 'EMPLOYEE_IN_USE' }, { status: 409, statusText: 'Conflict' });
      fixture.detectChanges();

      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'Não é possível excluir: o funcionário está vinculado a caixas ou pedidos.',
      );
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('shows the forbidden state when the list request is denied', () => {
    httpTesting
      .expectOne(listUrl)
      .flush({ error: 'forbidden' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar funcionários.',
    );
  });
});
