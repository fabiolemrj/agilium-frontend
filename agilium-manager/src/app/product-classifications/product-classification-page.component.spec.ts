import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { ProductClassificationPageComponent } from './product-classification-page.component';

describe('ProductClassificationPageComponent', () => {
  let fixture: ComponentFixture<ProductClassificationPageComponent>;
  let httpTesting: HttpTestingController;
  const userSignal = signal<AuthenticatedUser | null>(null);
  let routeKind: 'departments' | 'brands' = 'departments';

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

  function classificationPage(items: unknown[]) {
    return { items, page: 1, pageSize: 20, totalCount: items.length };
  }

  function createPage(): void {
    fixture = TestBed.createComponent(ProductClassificationPageComponent);
    fixture.detectChanges();
  }

  const department = { id: '9001', code: '000001', name: 'Mercearia', status: 1, productCount: 4 };
  const brand = { id: '9501', code: '000001', name: 'Marca A', status: 1, productCount: 1 };

  beforeEach(async () => {
    userSignal.set(null);
    routeKind = 'departments';
    await TestBed.configureTestingModule({
      imports: [ProductClassificationPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              get data() {
                return { kind: routeKind };
              },
            },
          },
        },
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('shows loading and then the explicit empty state', () => {
    createPage();
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();

    httpTesting
      .expectOne('/api/v1/products/departments?page=1&pageSize=20')
      .flush(classificationPage([]));
    fixture.detectChanges();

    expect(element().querySelector('[data-state="empty"]')?.textContent).toContain(
      'Nenhum registro encontrado',
    );
    expect(element().querySelector('h1')?.textContent).toContain('Departamentos');
  });

  it('renders the departments and hides write actions without permissions', () => {
    authenticatedWith(['TAG:1011']);
    createPage();
    httpTesting
      .expectOne('/api/v1/products/departments?page=1&pageSize=20')
      .flush(classificationPage([department]));
    fixture.detectChanges();

    const row = element().querySelector('[data-classification-row="9001"]');
    expect(row?.textContent).toContain('000001');
    expect(row?.textContent).toContain('Mercearia');
    expect(row?.textContent).toContain('Ativo');
    expect(element().querySelector('[data-action="new-item"]')).toBeNull();
    expect(element().querySelector('[data-edit-item="9001"]')).toBeNull();
    expect(element().querySelector('[data-delete-item="9001"]')).toBeNull();
    expect(element().querySelector('.readonly-badge')).not.toBeNull();
  });

  it('creates a department through the form dialog and reloads the list', () => {
    authenticatedWith(['TAG:1011', 'TAG:2176', 'TAG:2179', 'TAG:2177']);
    createPage();
    httpTesting
      .expectOne('/api/v1/products/departments?page=1&pageSize=20')
      .flush(classificationPage([department]));
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-action="new-item"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('#classification-form-title')?.textContent).toContain(
      'Novo departamento',
    );

    const nameInput = element().querySelector<HTMLInputElement>('#classification-form-name')!;
    nameInput.value = '  Bebidas  ';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    element()
      .querySelector<HTMLFormElement>('[data-modal="backdrop"] form')!
      .dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const postRequest = httpTesting.expectOne('/api/v1/products/departments');
    expect(postRequest.request.method).toBe('POST');
    expect(postRequest.request.body).toEqual({ name: 'Bebidas', status: 1 });
    postRequest.flush({ id: '9002' });
    fixture.detectChanges();

    expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
      'Departamento incluído(a) com sucesso.',
    );
    httpTesting
      .expectOne('/api/v1/products/departments?page=1&pageSize=20')
      .flush(classificationPage([department]));
  });

  it('maps the in-use conflict when deleting a department', () => {
    authenticatedWith(['TAG:1011', 'TAG:2179', 'TAG:2177']);
    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      createPage();
      httpTesting
        .expectOne('/api/v1/products/departments?page=1&pageSize=20')
        .flush(classificationPage([department]));
      fixture.detectChanges();

      element().querySelector<HTMLButtonElement>('[data-delete-item="9001"]')!.click();
      fixture.detectChanges();

      const deleteRequest = httpTesting.expectOne('/api/v1/products/departments/9001');
      expect(deleteRequest.request.method).toBe('DELETE');
      deleteRequest.flush(
        { error: 'PRODUCT_DEPARTMENT_IN_USE' },
        { status: 409, statusText: 'Conflict' },
      );
      fixture.detectChanges();

      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'Não é possível excluir: o departamento está associado a produtos.',
      );
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('deletes a department after confirmation and reloads the list', () => {
    authenticatedWith(['TAG:1011', 'TAG:2179', 'TAG:2177']);
    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      createPage();
      httpTesting
        .expectOne('/api/v1/products/departments?page=1&pageSize=20')
        .flush(classificationPage([department]));
      fixture.detectChanges();

      element().querySelector<HTMLButtonElement>('[data-delete-item="9001"]')!.click();
      fixture.detectChanges();
      httpTesting.expectOne('/api/v1/products/departments/9001').flush(null);
      fixture.detectChanges();

      expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
        'Departamento excluído(a) com sucesso.',
      );
      httpTesting
        .expectOne('/api/v1/products/departments?page=1&pageSize=20')
        .flush(classificationPage([]));
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('shows the forbidden state when the list request is denied', () => {
    createPage();
    httpTesting
      .expectOne('/api/v1/products/departments?page=1&pageSize=20')
      .flush({ error: 'forbidden' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar departamentos.',
    );
  });

  it('uses the brands route data for the title, path and write dialog', () => {
    authenticatedWith(['TAG:1011', 'TAG:2182', 'TAG:2185', 'TAG:2183']);
    routeKind = 'brands';
    createPage();
    httpTesting
      .expectOne('/api/v1/products/brands?page=1&pageSize=20')
      .flush(classificationPage([brand]));
    fixture.detectChanges();

    expect(element().querySelector('h1')?.textContent).toContain('Marcas');
    expect(element().querySelector('[data-classification-row="9501"]')?.textContent).toContain(
      'Marca A',
    );

    element().querySelector<HTMLButtonElement>('[data-action="new-item"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector<HTMLInputElement>('#classification-form-name')?.maxLength).toBe(
      30,
    );

    const nameInput = element().querySelector<HTMLInputElement>('#classification-form-name')!;
    nameInput.value = 'Marca B';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    element()
      .querySelector<HTMLFormElement>('[data-modal="backdrop"] form')!
      .dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const postRequest = httpTesting.expectOne('/api/v1/products/brands');
    expect(postRequest.request.method).toBe('POST');
    expect(postRequest.request.body).toEqual({ name: 'Marca B', status: 1 });
    postRequest.flush({ id: '9502' });
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/products/brands?page=1&pageSize=20')
      .flush(classificationPage([brand]));
  });
});
