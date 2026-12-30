import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EmployeeFormDialogComponent } from './employee-form-dialog.component';

describe('EmployeeFormDialogComponent', () => {
  let fixture: ComponentFixture<EmployeeFormDialogComponent>;
  let httpTesting: HttpTestingController;

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function input(id: string): HTMLInputElement {
    return element().querySelector<HTMLInputElement>(`#${id}`)!;
  }

  function type(id: string, value: string): void {
    const target = input(id);
    target.value = value;
    target.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function select(id: string, value: string): void {
    const target = element().querySelector<HTMLSelectElement>(`#${id}`)!;
    target.value = value;
    target.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  function openTab(tab: 'general' | 'access' | 'address'): void {
    element().querySelector<HTMLButtonElement>(`[data-tab="${tab}"]`)!.click();
    fixture.detectChanges();
  }

  function submit(): void {
    element()
      .querySelector<HTMLFormElement>('[data-modal="backdrop"] form')!
      .dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  async function createFixture(employeeId: string | null = null): Promise<void> {
    fixture = TestBed.createComponent(EmployeeFormDialogComponent);
    fixture.componentRef.setInput('employeeId', employeeId);
    fixture.detectChanges();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [EmployeeFormDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('creates an employee linking a user and an address', async () => {
    await createFixture();
    httpTesting
      .expectOne('/api/v1/employees/lookups')
      .flush({ users: [{ id: '903', userName: 'carla', name: 'Carla' }] });
    fixture.detectChanges();

    type('employee-form-name', '  Carla  ');
    type('employee-form-cpf', ' 12345678901 ');
    type('employee-form-hired-at', '2024-02-01');
    const nightShift = input('employee-form-night-shift');
    nightShift.checked = true;
    nightShift.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    openTab('access');
    const userSelect = element().querySelector<HTMLSelectElement>('#employee-form-user')!;
    expect([...userSelect.options].map((option) => option.textContent?.trim())).toContain('carla');
    select('employee-form-user', '903');

    openTab('address');
    type('employee-form-street', ' Rua B ');
    type('employee-form-number', ' 25 ');
    type('employee-form-city', 'São Paulo');
    type('employee-form-state', 'SP');

    let saved: boolean | undefined;
    fixture.componentInstance.saved.subscribe((value) => (saved = value));
    submit();

    const request = httpTesting.expectOne('/api/v1/employees');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      code: null,
      name: 'Carla',
      status: 1,
      shift: 1,
      nightShift: 1,
      role: 1,
      cpf: '12345678901',
      rg: null,
      hiredAt: '2024-02-01',
      dismissedAt: null,
      rfidCode: null,
      userId: '903',
      address: {
        street: 'Rua B',
        number: '25',
        complement: null,
        district: null,
        zipCode: null,
        city: 'São Paulo',
        state: 'SP',
        country: null,
        ibge: null,
        reference: null,
      },
    });
    request.flush({ id: '6300' });

    expect(saved).toBe(true);
  });

  it('requires the employee name and the street when any address field is filled', async () => {
    await createFixture();
    httpTesting.expectOne('/api/v1/employees/lookups').flush({ users: [] });
    fixture.detectChanges();

    submit();
    expect(element().querySelector('[data-field-error="name"]')?.textContent).toContain(
      'Informe o nome do funcionário.',
    );
    httpTesting.expectNone('/api/v1/employees');

    type('employee-form-name', 'Carla');
    openTab('address');
    type('employee-form-district', 'Centro');
    submit();

    httpTesting.expectNone('/api/v1/employees');
    expect(element().querySelector('[data-panel="address"]')).not.toBeNull();
    expect(element().querySelector('[data-field-error="street"]')?.textContent).toContain(
      'Informe o endereço (rua).',
    );
  });

  it('rejects a dismissed date before the hire date', async () => {
    await createFixture();
    httpTesting.expectOne('/api/v1/employees/lookups').flush({ users: [] });
    fixture.detectChanges();

    type('employee-form-name', 'Carla');
    type('employee-form-hired-at', '2024-05-10');
    type('employee-form-dismissed-at', '2024-05-01');
    submit();

    httpTesting.expectNone('/api/v1/employees');
    expect(element().querySelector('[data-field-error="dismissedAt"]')?.textContent).toContain(
      'A data de demissão não pode ser anterior à data de admissão.',
    );
  });

  it('loads the employee, normalizes legacy nulls and keeps the address identifier data', async () => {
    await createFixture('6201');
    httpTesting
      .expectOne('/api/v1/employees/lookups?employeeId=6201')
      .flush({ users: [{ id: '903', userName: 'carla', name: 'Carla' }] });
    const detailRequest = httpTesting.expectOne('/api/v1/employees/6201');
    expect(detailRequest.request.method).toBe('GET');
    detailRequest.flush({
      employeeId: '6201',
      code: '000001',
      name: 'Ana',
      status: 1,
      shift: 0,
      nightShift: 0,
      role: 0,
      cpf: '12345678901',
      rg: 'RG1',
      hiredAt: '2024-01-10',
      dismissedAt: null,
      rfidCode: null,
      userId: '901',
      userName: 'ana',
      profileName: 'Operador',
      address: {
        addressId: '701',
        street: 'Rua A',
        number: '10',
        complement: null,
        district: null,
        zipCode: null,
        city: 'São Paulo',
        state: 'SP',
        country: 'Brasil',
        ibge: 3550308,
        reference: 'Portão azul',
      },
    });
    fixture.detectChanges();

    expect(input('employee-form-shift').value).toBe('1');
    expect(input('employee-form-role').value).toBe('1');
    expect(element().querySelector('#employee-form-title')?.textContent).toContain(
      'Editar funcionário',
    );

    openTab('access');
    const userSelect = element().querySelector<HTMLSelectElement>('#employee-form-user')!;
    expect(userSelect.value).toBe('901');
    expect([...userSelect.options].map((option) => option.textContent?.trim())).toContain('ana');

    submit();
    const request = httpTesting.expectOne('/api/v1/employees/6201');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      code: '000001',
      name: 'Ana',
      status: 1,
      shift: 1,
      nightShift: 0,
      role: 1,
      cpf: '12345678901',
      rg: 'RG1',
      hiredAt: '2024-01-10',
      dismissedAt: null,
      rfidCode: null,
      userId: '901',
      address: {
        street: 'Rua A',
        number: '10',
        complement: null,
        district: null,
        zipCode: null,
        city: 'São Paulo',
        state: 'SP',
        country: 'Brasil',
        ibge: 3550308,
        reference: 'Portão azul',
      },
    });
    request.flush({ id: '6201' });
  });

  it('maps the code and user conflicts to the right fields and tabs', async () => {
    await createFixture();
    httpTesting
      .expectOne('/api/v1/employees/lookups')
      .flush({ users: [{ id: '903', userName: 'carla', name: 'Carla' }] });
    fixture.detectChanges();

    type('employee-form-name', 'Carla');
    openTab('access');
    select('employee-form-user', '903');
    submit();

    const userConflict = httpTesting.expectOne('/api/v1/employees');
    userConflict.flush({ error: 'EMPLOYEE_USER_IN_USE' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(element().querySelector('[data-field-error="userId"]')?.textContent).toContain(
      'já está vinculado a outro funcionário',
    );
    expect(element().querySelector('[data-panel="access"]')).not.toBeNull();

    openTab('general');
    type('employee-form-code', '000001');
    submit();

    const codeConflict = httpTesting.expectOne('/api/v1/employees');
    codeConflict.flush({ error: 'EMPLOYEE_CODE_IN_USE' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(element().querySelector('[data-field-error="code"]')?.textContent).toContain(
      'Já existe um funcionário com este código.',
    );
  });

  it('maps server validation errors on address fields and jumps to the address tab', async () => {
    await createFixture();
    httpTesting.expectOne('/api/v1/employees/lookups').flush({ users: [] });
    fixture.detectChanges();

    type('employee-form-name', 'Carla');
    openTab('address');
    type('employee-form-street', 'Rua B');
    submit();

    const request = httpTesting.expectOne('/api/v1/employees');
    request.flush(
      { errors: { 'address.street': ['too long'] } },
      { status: 400, statusText: 'Bad Request' },
    );
    fixture.detectChanges();

    expect(element().querySelector('[data-panel="address"]')).not.toBeNull();
    expect(element().querySelector('[data-field-error="street"]')?.textContent).toContain(
      'Valor inválido.',
    );
  });

  it('shows the forbidden message when saving is denied and the load error state', async () => {
    await createFixture();
    httpTesting.expectOne('/api/v1/employees/lookups').flush({ users: [] });
    fixture.detectChanges();

    type('employee-form-name', 'Carla');
    submit();
    httpTesting
      .expectOne('/api/v1/employees')
      .flush({ error: 'forbidden' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Sem permissão para salvar funcionários.',
    );

    fixture.destroy();
    await createFixture('6201');
    httpTesting.expectOne('/api/v1/employees/lookups?employeeId=6201').flush({ users: [] });
    httpTesting
      .expectOne('/api/v1/employees/6201')
      .flush({ error: 'boom' }, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="load-error"]')?.textContent).toContain(
      'Não foi possível carregar o funcionário.',
    );
  });
});
