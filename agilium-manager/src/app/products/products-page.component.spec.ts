import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { ProductsPageComponent } from './products-page.component';

describe('ProductsPageComponent', () => {
  let fixture: ComponentFixture<ProductsPageComponent>;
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

  function productsPage(items: unknown[], totalCount = items.length) {
    return { items, page: 1, pageSize: 20, totalCount };
  }

  const product = {
    productId: '101',
    code: '000001',
    name: 'Alpha Product',
    classification: '1',
    type: 2,
    purchaseUnit: 'UN',
    saleUnit: 'UN',
    price: 10.5,
    minQuantity: 2,
    status: 1,
    ncm: '09012100',
    cest: null,
    groupName: 'Bebidas',
    subGroupName: null,
    departmentName: null,
    brandName: null,
    volume: null,
  };

  const detail = {
    ...product,
    relation: 1,
    sefaz: null,
    anp: null,
    serviceCode: null,
    volume: null,
    stockReturns: 1,
    scale: 0,
    groupId: '10',
    subGroupId: null,
    departmentId: null,
    brandId: null,
    ibptFederal: 0,
    ibptState: 0,
    ibptMunicipal: 0,
    ibptImported: 0,
    lastPurchasePrice: 0,
    averageCost: 0,
    barcodes: [],
    icmsCst: '00',
    icmsRate: 18,
    icmsReduction: 0,
    icmsStRate: 0,
    icmsStMva: 0,
    icmsStReduction: 0,
    ipiCst: null,
    ipiRate: 0,
    pisCst: '01',
    pisRate: 1.65,
    cofinsCst: '01',
    cofinsRate: 7.6,
    nuCfop: 5102,
    storageOrigin: 0,
  };

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [ProductsPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProductsPageComponent);
    httpTesting = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('shows loading and then the explicit empty state', () => {
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/products?page=1&pageSize=20').flush({
      items: [],
      page: 1,
      pageSize: 20,
      totalCount: 0,
    });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="empty"]')?.textContent).toContain(
      'Nenhum produto encontrado',
    );
  });

  it('renders labels, prices and paginates without mutation controls', () => {
    httpTesting.expectOne('/api/v1/products?page=1&pageSize=20').flush(productsPage([product], 21));
    fixture.detectChanges();

    const text = element().textContent ?? '';
    expect(text).toContain('000001');
    expect(text).toContain('Alpha Product');
    expect(text).toContain('Mercadoria');
    expect(text).toContain('Simples');
    expect(text).toContain('10,50');
    expect(text).toContain('Ativo');
    expect(text).toContain('Bebidas');
    expect(text).not.toContain('Novo produto');
    expect(element().querySelector('.readonly-badge')).not.toBeNull();
    expect(element().querySelector('[data-actions-menu]')).toBeNull();

    element().querySelector<HTMLButtonElement>('[data-actions-trigger="101"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-actions-menu]')).not.toBeNull();
    expect(element().querySelector('[data-edit-product]')).toBeNull();
    expect(element().querySelector('[data-delete-product]')).toBeNull();
    expect(element().querySelector('[data-stock-product="101"]')).not.toBeNull();

    element().querySelector<HTMLButtonElement>('[aria-label="Próxima página"]')!.click();
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/products?page=2&pageSize=20').flush({
      items: [],
      page: 2,
      pageSize: 20,
      totalCount: 21,
    });
    fixture.detectChanges();
    expect(element().querySelector('[data-state="empty"]')).not.toBeNull();
  });

  it('shows tags-gated actions and opens the create dialog only with the create tag', () => {
    authenticatedWith(['TAG:2057']);
    httpTesting.expectOne('/api/v1/products?page=1&pageSize=20').flush(productsPage([product]));
    fixture.detectChanges();

    const createButton = element().querySelector<HTMLButtonElement>('[data-action="new-product"]');
    expect(createButton).not.toBeNull();

    element().querySelector<HTMLButtonElement>('[data-actions-trigger="101"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-actions-menu]')).not.toBeNull();
    expect(element().querySelector('[data-edit-product]')).toBeNull();
    expect(element().querySelector('[data-delete-product]')).toBeNull();
    expect(element().querySelector('[data-client-prices-product="101"]')).not.toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(element().querySelector('[data-actions-menu]')).toBeNull();

    createButton!.click();
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/products/lookups')
      .flush({ units: [{ sigla: 'UN', description: 'Unidade' }] });
    fixture.detectChanges();
    expect(element().querySelector('[data-modal="backdrop"]')).not.toBeNull();
    expect(element().textContent).toContain('Novo produto');

    element().querySelector<HTMLButtonElement>('.modal-close')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-modal="backdrop"]')).toBeNull();
  });

  it('opens the edit dialog and loads the product detail', () => {
    authenticatedWith(['TAG:2059', 'TAG:2058']);
    httpTesting.expectOne('/api/v1/products?page=1&pageSize=20').flush(productsPage([product]));
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-edit-product="101"]')!.click();
    fixture.detectChanges();

    expect(element().querySelector('[data-form="loading"]')).not.toBeNull();
    httpTesting
      .expectOne('/api/v1/products/lookups')
      .flush({ units: [{ sigla: 'UN', description: 'Unidade' }] });
    httpTesting.expectOne('/api/v1/products/101').flush(detail);
    fixture.detectChanges();

    const nameInput = element().querySelector<HTMLInputElement>('#product-form-name');
    expect(nameInput?.value).toBe('Alpha Product');
    const priceInput = element().querySelector<HTMLInputElement>('#product-form-price');
    expect(priceInput?.value).toBe('10.5');
  });

  it('deletes a product after confirmation and surfaces in-use conflicts', () => {
    authenticatedWith(['TAG:2058']);
    httpTesting.expectOne('/api/v1/products?page=1&pageSize=20').flush(productsPage([product]));
    fixture.detectChanges();

    const originalConfirm = window.confirm;
    let confirmAnswer = false;
    window.confirm = () => confirmAnswer;
    const clickDelete = (): void => {
      element().querySelector<HTMLButtonElement>('[data-delete-product="101"]')!.click();
      fixture.detectChanges();
    };
    try {
      clickDelete();
      httpTesting.expectNone('/api/v1/products/101');

      confirmAnswer = true;
      clickDelete();
      const conflict = httpTesting.expectOne('/api/v1/products/101');
      expect(conflict.request.method).toBe('DELETE');
      conflict.flush(
        { error: 'PRODUCT_IN_USE' },
        { status: 409, statusText: 'Conflict' },
      );
      fixture.detectChanges();
      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'possui vínculos',
      );

      clickDelete();
      const success = httpTesting.expectOne('/api/v1/products/101');
      expect(success.request.method).toBe('DELETE');
      success.flush(null);
      fixture.detectChanges();
      expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
        'Produto excluído com sucesso',
      );
      httpTesting.expectOne('/api/v1/products?page=1&pageSize=20').flush({
        items: [],
        page: 1,
        pageSize: 20,
        totalCount: 0,
      });
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('opens the barcode and photo sublists from the actions menu for read-only users', () => {
    authenticatedWith(['TAG:1011']);
    httpTesting.expectOne('/api/v1/products?page=1&pageSize=20').flush(productsPage([product]));
    fixture.detectChanges();

    const openMenu = (): void => {
      element().querySelector<HTMLButtonElement>('[data-actions-trigger="101"]')!.click();
      fixture.detectChanges();
    };

    openMenu();
    expect(element().querySelector('[data-edit-product]')).toBeNull();
    element().querySelector<HTMLButtonElement>('[data-barcodes-product="101"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-actions-menu]')).toBeNull();
    httpTesting
      .expectOne('/api/v1/products/101/barcodes')
      .flush([{ id: '9001', code: '7891234567890' }]);
    fixture.detectChanges();
    expect(element().querySelector('[data-barcode-row="9001"]')?.textContent).toContain(
      '7891234567890',
    );
    expect(element().textContent).toContain('000001 — Alpha Product');
    expect(element().querySelector('[data-action="add-barcode"]')).toBeNull();

    element().querySelector<HTMLButtonElement>('.modal-close')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-barcode-row]')).toBeNull();

    openMenu();
    element().querySelector<HTMLButtonElement>('[data-photos-product="101"]')!.click();
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/products/101/photos').flush([]);
    fixture.detectChanges();
    expect(element().textContent).toContain('Nenhuma foto cadastrada');

    element().querySelector<HTMLButtonElement>('.modal-close')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-list="photos"]')).toBeNull();
  });

  it('keeps edit and delete in the row and lists the sublists in the menu', () => {
    authenticatedWith(['TAG:2059', 'TAG:2058']);
    httpTesting.expectOne('/api/v1/products?page=1&pageSize=20').flush(productsPage([product]));
    fixture.detectChanges();

    const openMenu = (): void => {
      element().querySelector<HTMLButtonElement>('[data-actions-trigger="101"]')!.click();
      fixture.detectChanges();
    };

    expect(element().querySelector('[data-edit-product="101"]')).not.toBeNull();
    expect(element().querySelector('[data-delete-product="101"]')).not.toBeNull();
    expect(element().querySelector('[data-actions-menu]')).toBeNull();
    openMenu();
    const menu = element().querySelector('[data-actions-menu]');
    expect(menu?.querySelector('[data-edit-product]')).toBeNull();
    expect(menu?.querySelector('[data-delete-product]')).toBeNull();
    expect(menu?.querySelector('[data-barcodes-product="101"]')).not.toBeNull();
    expect(menu?.querySelector('[data-photos-product="101"]')).not.toBeNull();
    expect(menu?.querySelector('[data-stock-product="101"]')).not.toBeNull();
    expect(menu?.querySelector('[data-price-history-product="101"]')).not.toBeNull();
    expect(menu?.querySelector('[data-client-prices-product="101"]')).not.toBeNull();
    expect(menu?.textContent).not.toContain('Editar');
    const trigger = element().querySelector<HTMLButtonElement>('[data-actions-trigger="101"]');
    expect(trigger?.getAttribute('aria-expanded')).toBe('true');
    expect(trigger?.getAttribute('aria-label')).toBe('Ações do produto 000001');
    expect(trigger?.getAttribute('title')).toBe(
      'Ações da lista de produtos: 000001 — Alpha Product',
    );
    expect(trigger?.querySelector('svg.actions-icon')).not.toBeNull();
    expect(trigger?.textContent?.trim()).toBe('');
    expect(menu?.getAttribute('aria-label')).toBe('Ações do produto 000001');

    element().querySelector<HTMLButtonElement>('[data-stock-product="101"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-actions-menu]')).toBeNull();
    httpTesting.expectOne('/api/v1/products/101/stock-movements').flush([
      {
        id: '7002',
        movedAt: '2026-12-22T15:30:00Z',
        userName: 'tester',
        type: 2,
        description: 'Venda 000010',
        quantity: 2.5,
        stockName: 'Almoxarifado',
      },
    ]);
    fixture.detectChanges();
    expect(element().textContent).toContain('Movimentação de estoque');
    expect(element().querySelector('[data-stock-row="7002"]')?.textContent).toContain('Saída');

    element().querySelector<HTMLButtonElement>('.modal-close')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-stock-row]')).toBeNull();

    openMenu();
    element().querySelector<HTMLButtonElement>('[data-price-history-product="101"]')!.click();
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/products/101/price-history').flush([
      {
        id: '8001',
        userName: 'tester',
        newPrice: 10.5,
        oldPrice: 9.5,
        changedAt: '2026-12-21T16:45:00Z',
      },
    ]);
    fixture.detectChanges();
    expect(element().querySelector('[data-price-row="8001"]')?.textContent).toContain('10,50');
    element().querySelector<HTMLButtonElement>('.modal-close')!.click();
    fixture.detectChanges();

    openMenu();
    element().querySelector<HTMLButtonElement>('[data-client-prices-product="101"]')!.click();
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/products/101/client-prices').flush([
      {
        id: '9502',
        clientId: '501',
        clientName: 'Cliente A',
        differenceType: 2,
        valueType: 2,
        value: 5,
        userName: 'tester',
        createdAt: '2026-12-23T09:30:00Z',
      },
    ]);
    httpTesting
      .expectOne('/api/v1/products/101/client-lookups')
      .flush([{ id: '501', name: 'Cliente A' }]);
    fixture.detectChanges();
    const clientRow = element().querySelector('[data-client-price-row="9502"]');
    expect(clientRow?.textContent).toContain('Cliente A');
    expect(clientRow?.textContent).toContain('15,50');
    expect(element().querySelector('#client-price-client')).not.toBeNull();
    expect(element().querySelector('[data-remove-client-price="9502"]')).not.toBeNull();

    element().querySelector<HTMLButtonElement>('.modal-close')!.click();
    fixture.detectChanges();
  });

  it('closes the actions menu on toggling the trigger and on outside click', () => {
    authenticatedWith(['TAG:2059', 'TAG:2058']);
    httpTesting.expectOne('/api/v1/products?page=1&pageSize=20').flush(productsPage([product]));
    fixture.detectChanges();

    const trigger = (): HTMLButtonElement =>
      element().querySelector<HTMLButtonElement>('[data-actions-trigger="101"]')!;
    trigger().click();
    fixture.detectChanges();
    expect(element().querySelector('[data-actions-menu]')).not.toBeNull();
    expect(trigger().getAttribute('aria-expanded')).toBe('true');

    trigger().click();
    fixture.detectChanges();
    expect(element().querySelector('[data-actions-menu]')).toBeNull();
    expect(trigger().getAttribute('aria-expanded')).toBe('false');

    trigger().click();
    fixture.detectChanges();
    document.body.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-actions-menu]')).toBeNull();
  });

  it('shows a forbidden state when the product list is denied', () => {
    httpTesting
      .expectOne('/api/v1/products?page=1&pageSize=20')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar produtos',
    );
  });
});
