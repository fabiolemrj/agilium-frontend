import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { CustomersPageComponent } from './customers-page.component';

describe('CustomersPageComponent', () => {
  let fixture: ComponentFixture<CustomersPageComponent>;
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

  const customer = {
    clientId: '101',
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
  };

  const detail = {
    ...customer,
    cpf: '12345678901',
    rg: null,
    birthDate: null,
    corporateName: null,
    cnpj: null,
    stateRegistration: null,
    address: null,
    billingAddress: null,
    invoiceAddress: null,
    deliveryAddress: null,
    contacts: [],
  };

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [CustomersPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CustomersPageComponent);
    httpTesting = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('shows loading and then the explicit empty state', () => {
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/clients?page=1&pageSize=20').flush({
      items: [],
      page: 1,
      pageSize: 20,
      totalCount: 0,
    });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="empty"]')?.textContent).toContain(
      'Nenhum cliente encontrado',
    );
  });

  it('renders customer rows and maps filters into the query', () => {
    httpTesting.expectOne('/api/v1/clients?page=1&pageSize=20').flush({
      items: [customer],
      page: 1,
      pageSize: 20,
      totalCount: 1,
    });
    fixture.detectChanges();

    const text = element().textContent ?? '';
    expect(text).toContain('000001');
    expect(text).toContain('Alpha Cliente');
    expect(text).toContain('Física');
    expect(text).toContain('12345678901');
    expect(text).toContain('Belo Horizonte');
    expect(text).toContain('MG');
    expect(text).toContain('Ativo');
    expect(text).not.toContain('Novo cliente');

    const typeSelect = element().querySelector<HTMLSelectElement>('#customer-type-filter')!;
    typeSelect.value = 'J';
    typeSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/clients?page=1&pageSize=20&type=J')
      .flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
    fixture.detectChanges();
  });

  it('shows tags-gated actions and opens the create dialog', () => {
    authenticatedWith(['TAG:2020']);
    httpTesting
      .expectOne('/api/v1/clients?page=1&pageSize=20')
      .flush({ items: [customer], page: 1, pageSize: 20, totalCount: 1 });
    fixture.detectChanges();

    const createButton = element().querySelector<HTMLButtonElement>('[data-action="new-customer"]');
    expect(createButton).not.toBeNull();
    expect(element().querySelector('[data-edit-customer]')).toBeNull();

    createButton!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-modal="backdrop"]')).not.toBeNull();
    expect(element().textContent).toContain('Novo cliente');

    element().querySelector<HTMLButtonElement>('.modal-close')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-modal="backdrop"]')).toBeNull();
  });

  it('opens the edit dialog and loads the client detail', () => {
    authenticatedWith(['TAG:2023', 'TAG:2021']);
    httpTesting
      .expectOne('/api/v1/clients?page=1&pageSize=20')
      .flush({ items: [customer], page: 1, pageSize: 20, totalCount: 1 });
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-edit-customer="101"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-form="loading"]')).not.toBeNull();
    httpTesting.expectOne('/api/v1/clients/101').flush(detail);
    fixture.detectChanges();

    expect(element().querySelector<HTMLInputElement>('#customer-form-name')?.value).toBe(
      'Alpha Cliente',
    );
  });

  it('deletes a client after confirmation and surfaces in-use conflicts', () => {
    authenticatedWith(['TAG:2021']);
    httpTesting
      .expectOne('/api/v1/clients?page=1&pageSize=20')
      .flush({ items: [customer], page: 1, pageSize: 20, totalCount: 1 });
    fixture.detectChanges();

    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      element().querySelector<HTMLButtonElement>('[data-delete-customer="101"]')!.click();
      fixture.detectChanges();
      const conflict = httpTesting.expectOne('/api/v1/clients/101');
      expect(conflict.request.method).toBe('DELETE');
      conflict.flush({ error: 'CLIENT_IN_USE' }, { status: 409, statusText: 'Conflict' });
      fixture.detectChanges();
      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'possui vínculos',
      );
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('shows a forbidden state when the client list is denied', () => {
    httpTesting
      .expectOne('/api/v1/clients?page=1&pageSize=20')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar clientes',
    );
  });
});
