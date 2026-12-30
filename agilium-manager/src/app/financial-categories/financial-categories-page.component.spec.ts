import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { FinancialCategoriesPageComponent } from './financial-categories-page.component';

describe('FinancialCategoriesPageComponent', () => {
  let fixture: ComponentFixture<FinancialCategoriesPageComponent>;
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

  function categoriesPage(items: unknown[]) {
    return { items, page: 1, pageSize: 20, totalCount: items.length };
  }

  const category = { id: '3101', name: 'CLIENTE', status: 1 };
  const listUrl = '/api/v1/finance/categories?page=1&pageSize=20';

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [FinancialCategoriesPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(FinancialCategoriesPageComponent);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('shows loading and then the explicit empty state', () => {
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();

    httpTesting.expectOne(listUrl).flush(categoriesPage([]));
    fixture.detectChanges();

    expect(element().querySelector('[data-state="empty"]')?.textContent).toContain(
      'Nenhuma categoria encontrada',
    );
  });

  it('renders the categories and hides write actions without permissions', () => {
    authenticatedWith(['TAG:1011']);
    httpTesting.expectOne(listUrl).flush(categoriesPage([category]));
    fixture.detectChanges();

    const row = element().querySelector('[data-category-row="3101"]');
    expect(row?.textContent).toContain('CLIENTE');
    expect(row?.textContent).toContain('Ativo');
    expect(element().querySelector('[data-action="new-category"]')).toBeNull();
    expect(element().querySelector('[data-edit-category="3101"]')).toBeNull();
    expect(element().querySelector('[data-delete-category="3101"]')).toBeNull();
    expect(element().querySelector('.readonly-badge')).not.toBeNull();
  });

  it('creates a category through the form dialog and reloads the list', () => {
    authenticatedWith(['TAG:1011', 'TAG:2096', 'TAG:2099', 'TAG:2097']);
    httpTesting.expectOne(listUrl).flush(categoriesPage([category]));
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-action="new-category"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('#category-form-title')?.textContent).toContain('Nova categoria');

    const nameInput = element().querySelector<HTMLInputElement>('#category-form-name')!;
    nameInput.value = '  IMPOSTOS  ';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    element()
      .querySelector<HTMLFormElement>('[data-modal="backdrop"] form')!
      .dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const postRequest = httpTesting.expectOne('/api/v1/finance/categories');
    expect(postRequest.request.method).toBe('POST');
    expect(postRequest.request.body).toEqual({ name: 'IMPOSTOS', status: 1 });
    postRequest.flush({ id: '4200' });
    fixture.detectChanges();

    expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
      'Categoria incluída com sucesso.',
    );
    httpTesting.expectOne(listUrl).flush(categoriesPage([category]));
  });

  it('maps the in-use conflict when deleting a category', () => {
    authenticatedWith(['TAG:1011', 'TAG:2099', 'TAG:2097']);
    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      httpTesting.expectOne(listUrl).flush(categoriesPage([category]));
      fixture.detectChanges();

      element().querySelector<HTMLButtonElement>('[data-delete-category="3101"]')!.click();
      fixture.detectChanges();

      const deleteRequest = httpTesting.expectOne('/api/v1/finance/categories/3101');
      expect(deleteRequest.request.method).toBe('DELETE');
      deleteRequest.flush(
        { error: 'FINANCIAL_CATEGORY_IN_USE' },
        { status: 409, statusText: 'Conflict' },
      );
      fixture.detectChanges();

      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'Não é possível excluir: a categoria está vinculada a contas a pagar ou a receber.',
      );
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('deletes a category after confirmation and reloads the list', () => {
    authenticatedWith(['TAG:1011', 'TAG:2099', 'TAG:2097']);
    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      httpTesting.expectOne(listUrl).flush(categoriesPage([category]));
      fixture.detectChanges();

      element().querySelector<HTMLButtonElement>('[data-delete-category="3101"]')!.click();
      fixture.detectChanges();
      httpTesting.expectOne('/api/v1/finance/categories/3101').flush(null);
      fixture.detectChanges();

      expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
        'Categoria excluída com sucesso.',
      );
      httpTesting.expectOne(listUrl).flush(categoriesPage([]));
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
      'Sem permissão para consultar categorias financeiras.',
    );
  });
});
