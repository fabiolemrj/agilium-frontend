import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { InventoryPageComponent } from './inventory-page.component';

describe('InventoryPageComponent', () => {
  let fixture: ComponentFixture<InventoryPageComponent>;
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

  function inventoryPage(items: unknown[], totalCount = items.length) {
    return { items, page: 1, pageSize: 20, totalCount };
  }

  const stock = {
    stockId: '601',
    description: 'Tanque 01',
    type: 1,
    capacity: 15000,
    status: 1,
    productCount: 2,
  };

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [InventoryPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(InventoryPageComponent);
    httpTesting = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('shows loading and then the explicit empty state', () => {
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/inventory?page=1&pageSize=20').flush({
      items: [],
      page: 1,
      pageSize: 20,
      totalCount: 0,
    });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="empty"]')?.textContent).toContain(
      'Nenhum estoque encontrado',
    );
  });

  it('renders stocks with type, capacity, status and product count', () => {
    httpTesting.expectOne('/api/v1/inventory?page=1&pageSize=20').flush(inventoryPage([stock]));
    fixture.detectChanges();

    const text = element().textContent ?? '';
    expect(text).toContain('Tanque 01');
    expect(text).toContain('Combustível');
    expect(text).toContain('Ativo');
    expect(text).not.toContain('Novo estoque');
    expect(element().querySelector('[data-edit-stock]')).toBeNull();
    expect(element().querySelector('[data-delete-stock]')).toBeNull();
    expect(element().querySelector('.readonly-badge')).not.toBeNull();

    const row = element().querySelector('[data-stock-row="601"]')!;
    expect(row.querySelectorAll('td')[4].textContent?.trim()).toBe('2');
    const sublistTrigger = row.querySelector<HTMLButtonElement>('[data-inventory-records="601"]')!;
    expect(sublistTrigger.getAttribute('title')).toBe('Sublistas do estoque: Tanque 01');
    expect(sublistTrigger.getAttribute('aria-label')).toBe('Sublistas do estoque Tanque 01');

    element().querySelector<HTMLSelectElement>('#inventory-type-filter')!.value = '2';
    element()
      .querySelector<HTMLSelectElement>('#inventory-type-filter')!
      .dispatchEvent(new Event('change'));
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/inventory?page=1&pageSize=20&type=2')
      .flush(inventoryPage([], 0));
  });

  it('shows tags-gated actions and opens the create dialog', () => {
    authenticatedWith(['TAG:2051']);
    httpTesting.expectOne('/api/v1/inventory?page=1&pageSize=20').flush(inventoryPage([stock]));
    fixture.detectChanges();

    const createButton = element().querySelector<HTMLButtonElement>('[data-action="new-stock"]');
    expect(createButton).not.toBeNull();
    expect(element().querySelector('[data-edit-stock]')).toBeNull();

    createButton!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-modal="backdrop"]')).not.toBeNull();
    expect(element().textContent).toContain('Novo estoque');

    element().querySelector<HTMLButtonElement>('.modal-close')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-modal="backdrop"]')).toBeNull();
  });

  it('opens the edit dialog and loads the stock detail', () => {
    authenticatedWith(['TAG:2054', 'TAG:2052']);
    httpTesting.expectOne('/api/v1/inventory?page=1&pageSize=20').flush(inventoryPage([stock]));
    fixture.detectChanges();

    const row = element().querySelector('[data-stock-row="601"]')!;
    expect(row.querySelector('[data-edit-stock="601"]')?.textContent).toContain('Editar');
    expect(row.querySelector('[data-delete-stock="601"]')?.textContent).toContain('Excluir');
    row.querySelector<HTMLButtonElement>('[data-edit-stock="601"]')!.click();
    fixture.detectChanges();

    expect(element().querySelector('[data-form="loading"]')).not.toBeNull();
    httpTesting.expectOne('/api/v1/inventory/601').flush(stock);
    fixture.detectChanges();

    expect(element().querySelector<HTMLInputElement>('#inventory-form-description')?.value).toBe(
      'Tanque 01',
    );
  });

  it('opens the sublists dialog and loads the stock products', () => {
    httpTesting.expectOne('/api/v1/inventory?page=1&pageSize=20').flush(inventoryPage([stock]));
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-inventory-records="601"]')!.click();
    fixture.detectChanges();

    expect(element().textContent).toContain('Sublistas do estoque');
    httpTesting.expectOne('/api/v1/inventory/601/products?page=1&pageSize=50').flush({
      items: [
        {
          productId: '1001',
          code: '000001',
          name: 'Gasolina Comum',
          quantity: 12000.5,
          averageCost: 5.1,
          lastPurchasePrice: 5,
        },
      ],
      page: 1,
      pageSize: 50,
      totalCount: 1,
    });
    fixture.detectChanges();
    expect(element().querySelector('[data-inventory-product="1001"]')?.textContent).toContain(
      'Gasolina Comum',
    );

    element().querySelector<HTMLButtonElement>('.modal-close')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-modal="backdrop"]')).toBeNull();
  });

  it('deletes a stock after confirmation and surfaces in-use conflicts', () => {
    authenticatedWith(['TAG:2052']);
    httpTesting.expectOne('/api/v1/inventory?page=1&pageSize=20').flush(inventoryPage([stock]));
    fixture.detectChanges();

    const originalConfirm = window.confirm;
    let confirmAnswer = false;
    window.confirm = () => confirmAnswer;
    try {
      element().querySelector<HTMLButtonElement>('[data-delete-stock="601"]')!.click();
      httpTesting.expectNone('/api/v1/inventory/601');

      confirmAnswer = true;
      element().querySelector<HTMLButtonElement>('[data-delete-stock="601"]')!.click();
      fixture.detectChanges();
      const conflict = httpTesting.expectOne('/api/v1/inventory/601');
      expect(conflict.request.method).toBe('DELETE');
      conflict.flush({ error: 'INVENTORY_IN_USE' }, { status: 409, statusText: 'Conflict' });
      fixture.detectChanges();
      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'possui produtos, movimentações ou composição vinculados',
      );

      element().querySelector<HTMLButtonElement>('[data-delete-stock="601"]')!.click();
      fixture.detectChanges();
      const success = httpTesting.expectOne('/api/v1/inventory/601');
      expect(success.request.method).toBe('DELETE');
      success.flush(null);
      fixture.detectChanges();
      expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
        'Estoque excluído com sucesso',
      );
      httpTesting.expectOne('/api/v1/inventory?page=1&pageSize=20').flush(inventoryPage([], 0));
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('shows a forbidden state when the stock list is denied', () => {
    httpTesting
      .expectOne('/api/v1/inventory?page=1&pageSize=20')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar estoques',
    );
  });
});
