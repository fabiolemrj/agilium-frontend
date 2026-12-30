import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { SuppliersPageComponent } from './suppliers-page.component';

describe('SuppliersPageComponent', () => {
  let fixture: ComponentFixture<SuppliersPageComponent>;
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

  const supplier = {
    supplierId: '401',
    code: '000001',
    corporateName: 'Alpha Distribuidora LTDA',
    tradeName: 'Alpha Dist',
    type: 'J',
    document: '11.222.333/0001-44',
    city: 'Contagem',
    state: 'MG',
    status: 1,
    taxType: 1,
  };

  const detail = {
    supplierId: '401',
    code: '000001',
    corporateName: 'Alpha Distribuidora LTDA',
    tradeName: 'Alpha Dist',
    type: 'J',
    document: '11.222.333/0001-44',
    stateRegistration: 'IS555',
    taxType: 1,
    status: 1,
    address: {
      addressId: '7501',
      street: 'Rodovia A',
      number: '10',
      complement: null,
      district: 'Distrito Industrial',
      zipCode: null,
      city: 'Contagem',
      state: 'MG',
      country: 'Brasil',
      ibge: null,
      reference: null,
    },
    contacts: [{ contactId: '8501', type: 2, description1: '(31) 3333-4444', description2: null }],
  };

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [SuppliersPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SuppliersPageComponent);
    httpTesting = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('shows loading and then the explicit empty state', () => {
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/suppliers?page=1&pageSize=20').flush({
      items: [],
      page: 1,
      pageSize: 20,
      totalCount: 0,
    });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="empty"]')?.textContent).toContain(
      'Nenhum fornecedor encontrado',
    );
  });

  it('renders supplier rows with fiscal labels', () => {
    httpTesting
      .expectOne('/api/v1/suppliers?page=1&pageSize=20')
      .flush({ items: [supplier], page: 1, pageSize: 20, totalCount: 1 });
    fixture.detectChanges();

    const text = element().textContent ?? '';
    expect(text).toContain('000001');
    expect(text).toContain('Alpha Distribuidora LTDA');
    expect(text).toContain('Alpha Dist');
    expect(text).toContain('Jurídica');
    expect(text).toContain('11.222.333/0001-44');
    expect(text).toContain('Distribuição');
    expect(text).toContain('Contagem');
    expect(text).toContain('Ativo');
    expect(text).not.toContain('Novo fornecedor');
  });

  it('keeps edit and delete aligned in the actions column', () => {
    authenticatedWith(['TAG:2029', 'TAG:2027']);
    httpTesting
      .expectOne('/api/v1/suppliers?page=1&pageSize=20')
      .flush({ items: [supplier], page: 1, pageSize: 20, totalCount: 1 });
    fixture.detectChanges();

    const headings = Array.from(element().querySelectorAll('thead th')).map((cell) =>
      (cell.textContent ?? '').trim(),
    );
    expect(headings).toContain('Cidade / UF');
    expect(headings[headings.length - 1]).toBe('Ações');

    const row = element().querySelector('[data-supplier-row="401"]')!;
    const actions = row.querySelector('.actions-cell .row-actions')!;
    expect(actions.querySelector('[data-edit-supplier="401"]')?.textContent).toContain('Editar');
    expect(actions.querySelector('[data-delete-supplier="401"]')?.textContent).toContain('Excluir');
    expect(row.querySelector('.type-tag')?.textContent).toContain('Jurídica');
    expect((row.querySelector('.city-cell')?.textContent ?? '').replace(/\s+/g, ' ').trim()).toBe(
      'Contagem / MG',
    );
  });

  it('shows tags-gated actions and opens the create dialog', () => {
    authenticatedWith(['TAG:2026']);
    httpTesting
      .expectOne('/api/v1/suppliers?page=1&pageSize=20')
      .flush({ items: [supplier], page: 1, pageSize: 20, totalCount: 1 });
    fixture.detectChanges();

    const createButton = element().querySelector<HTMLButtonElement>(
      '[data-action="new-supplier"]',
    );
    expect(createButton).not.toBeNull();
    expect(element().querySelector('[data-edit-supplier]')).toBeNull();

    createButton!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-modal="backdrop"]')).not.toBeNull();
    expect(element().textContent).toContain('Novo fornecedor');

    element().querySelector<HTMLButtonElement>('.modal-close')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-modal="backdrop"]')).toBeNull();
  });

  it('opens the edit dialog and loads the supplier detail', () => {
    authenticatedWith(['TAG:2029', 'TAG:2027']);
    httpTesting
      .expectOne('/api/v1/suppliers?page=1&pageSize=20')
      .flush({ items: [supplier], page: 1, pageSize: 20, totalCount: 1 });
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-edit-supplier="401"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-form="loading"]')).not.toBeNull();
    httpTesting.expectOne('/api/v1/suppliers/401').flush(detail);
    fixture.detectChanges();

    expect(element().querySelector<HTMLInputElement>('#supplier-form-corporate-name')?.value).toBe(
      'Alpha Distribuidora LTDA',
    );
  });

  it('deletes a supplier after confirmation and surfaces in-use conflicts', () => {
    authenticatedWith(['TAG:2027']);
    httpTesting
      .expectOne('/api/v1/suppliers?page=1&pageSize=20')
      .flush({ items: [supplier], page: 1, pageSize: 20, totalCount: 1 });
    fixture.detectChanges();

    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      element().querySelector<HTMLButtonElement>('[data-delete-supplier="401"]')!.click();
      fixture.detectChanges();
      const conflict = httpTesting.expectOne('/api/v1/suppliers/401');
      expect(conflict.request.method).toBe('DELETE');
      conflict.flush({ error: 'SUPPLIER_IN_USE' }, { status: 409, statusText: 'Conflict' });
      fixture.detectChanges();
      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'possui vínculos',
      );
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('shows a forbidden state when the supplier list is denied', () => {
    httpTesting
      .expectOne('/api/v1/suppliers?page=1&pageSize=20')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar fornecedores',
    );
  });
});
