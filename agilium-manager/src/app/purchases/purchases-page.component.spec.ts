import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { PurchasesPageComponent } from './purchases-page.component';

describe('PurchasesPageComponent', () => {
  let fixture: ComponentFixture<PurchasesPageComponent>;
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

  function purchasesPage(items: unknown[], totalCount = items.length) {
    return { items, page: 1, pageSize: 20, totalCount };
  }

  const openManualPurchase = {
    purchaseId: '9002',
    code: '000107',
    status: 1,
    purchasedAt: '2024-04-01T00:00:00',
    createdAt: '2024-04-01T09:00:00',
    supplierId: '502',
    supplierName: 'Atacado Beta',
    shiftDate: '2024-04-02T00:00:00',
    shiftNumber: '13',
    invoiceNumber: '6603888',
    invoiceSerie: '1',
    documentType: 1,
    totalProducts: 9,
    total: 9,
    imported: false,
    itemsCount: 1,
    pendingItemsCount: 0,
  };

  const importedOpenPurchase = {
    ...openManualPurchase,
    purchaseId: '9004',
    code: '000109',
    imported: true,
    itemsCount: 3,
    pendingItemsCount: 2,
  };

  const realizedPurchase = {
    ...openManualPurchase,
    purchaseId: '9001',
    code: '000106',
    status: 2,
    total: 95,
  };

  const cancelledPurchase = {
    ...openManualPurchase,
    purchaseId: '9003',
    code: '000108',
    status: 3,
  };

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [PurchasesPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PurchasesPageComponent);
    httpTesting = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('shows loading and then the explicit empty state', () => {
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/purchases?page=1&pageSize=20').flush({
      items: [],
      page: 1,
      pageSize: 20,
      totalCount: 0,
    });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="empty"]')?.textContent).toContain(
      'Nenhuma compra encontrada',
    );
  });

  it('renders purchases with supplier, shift, invoice and pending items columns', () => {
    httpTesting
      .expectOne('/api/v1/purchases?page=1&pageSize=20')
      .flush(purchasesPage([openManualPurchase, importedOpenPurchase, realizedPurchase]));
    fixture.detectChanges();

    const text = element().textContent ?? '';
    expect(text).toContain('000107');
    expect(text).toContain('Aberta');
    expect(text).toContain('01/04/2024');
    expect(text).toContain('Atacado Beta');
    expect(text).toContain('02/04/2024 · Nº 13');
    expect(text).toContain('Nº 6603888 · Série 1');
    expect(text).toContain('NFe');
    expect(text).toContain('Efetivada');
    expect(text).toContain('Importada');
    expect(text).toContain('2 pendente(s)');
    expect(text).not.toContain('Nova compra');
    expect(element().querySelector('[data-edit-purchase]')).toBeNull();
    expect(element().querySelector('[data-purchase-actions-trigger]')).toBeNull();
    expect(element().querySelector('.readonly-badge')).not.toBeNull();

    const row = element().querySelector('[data-purchase-row="9002"]')!;
    const sublistTrigger = row.querySelector<HTMLButtonElement>('[data-purchase-records="9002"]')!;
    expect(sublistTrigger.getAttribute('title')).toBe('Sublistas da compra: 000107');

    element().querySelector<HTMLSelectElement>('#purchase-status-filter')!.value = '2';
    element()
      .querySelector<HTMLSelectElement>('#purchase-status-filter')!
      .dispatchEvent(new Event('change'));
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/purchases?page=1&pageSize=20&status=2')
      .flush(purchasesPage([realizedPurchase]));
  });

  it('keeps edit and cancel on the row and gates the actions menu by status and tag', () => {
    authenticatedWith(['TAG:2070', 'TAG:2072', 'TAG:2068']);
    httpTesting
      .expectOne('/api/v1/purchases?page=1&pageSize=20')
      .flush(
        purchasesPage([
          openManualPurchase,
          importedOpenPurchase,
          realizedPurchase,
          cancelledPurchase,
        ]),
      );
    fixture.detectChanges();

    expect(element().querySelector('[data-edit-purchase="9002"]')).not.toBeNull();
    expect(element().querySelector('[data-edit-purchase="9004"]')).toBeNull();
    expect(element().querySelector('[data-edit-purchase="9001"]')).toBeNull();
    expect(element().querySelector('[data-cancel-purchase="9002"]')).not.toBeNull();
    expect(element().querySelector('[data-cancel-purchase="9001"]')).not.toBeNull();
    expect(element().querySelector('[data-cancel-purchase="9003"]')).toBeNull();
    expect(element().querySelector('[data-purchase-actions-trigger="9002"]')).not.toBeNull();
    expect(element().querySelector('[data-purchase-actions-trigger="9004"]')).not.toBeNull();
    expect(element().querySelector('[data-purchase-actions-trigger="9001"]')).toBeNull();
    expect(element().querySelector('[data-purchase-actions-trigger="9003"]')).toBeNull();
    expect(element().querySelector('[data-actions-menu]')).toBeNull();
  });

  it('opens the actions dropdown with only the applicable items and closes on outside click', () => {
    authenticatedWith(['TAG:2070', 'TAG:2072']);
    httpTesting
      .expectOne('/api/v1/purchases?page=1&pageSize=20')
      .flush(purchasesPage([openManualPurchase, importedOpenPurchase]));
    fixture.detectChanges();

    const manualTrigger = element().querySelector<HTMLButtonElement>(
      '[data-purchase-actions-trigger="9002"]',
    )!;
    expect(manualTrigger.textContent).toContain('Ações');
    expect(manualTrigger.getAttribute('aria-haspopup')).toBe('menu');
    manualTrigger.click();
    fixture.detectChanges();

    const menu = element().querySelector('[data-actions-menu]')!;
    expect(menu).not.toBeNull();
    expect(menu.getAttribute('role')).toBe('menu');
    expect(menu.querySelector('[data-realize-purchase="9002"]')?.textContent).toContain(
      'Efetivar compra',
    );
    expect(menu.querySelector('[data-purchase-products="9002"]')).toBeNull();
    expect(manualTrigger.getAttribute('aria-expanded')).toBe('true');

    element()
      .querySelector<HTMLButtonElement>('[data-purchase-actions-trigger="9004"]')!
      .click();
    fixture.detectChanges();
    const importedMenu = element().querySelector('[data-actions-menu]')!;
    expect(importedMenu.querySelector('[data-realize-purchase="9004"]')).not.toBeNull();
    expect(
      importedMenu.querySelector('[data-purchase-products="9004"]')?.textContent,
    ).toContain('Cadastrar produtos pendentes (2)');

    document.body.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-actions-menu]')).toBeNull();
  });

  it('realizes an open purchase from the actions menu after confirmation', () => {
    authenticatedWith(['TAG:2072']);
    httpTesting
      .expectOne('/api/v1/purchases?page=1&pageSize=20')
      .flush(purchasesPage([openManualPurchase]));
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-purchase-actions-trigger="9002"]')!.click();
    fixture.detectChanges();

    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      element().querySelector<HTMLButtonElement>('[data-realize-purchase="9002"]')!.click();
      fixture.detectChanges();
      expect(element().querySelector('[data-actions-menu]')).toBeNull();
      const realize = httpTesting.expectOne('/api/v1/purchases/9002/realize');
      expect(realize.request.method).toBe('POST');
      realize.flush({ id: '9002' });
      fixture.detectChanges();
      expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
        'Compra efetivada com sucesso',
      );
      httpTesting
        .expectOne('/api/v1/purchases?page=1&pageSize=20')
        .flush(purchasesPage([{ ...openManualPurchase, status: 2 }]));
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('registers pending products from the actions menu of an imported open purchase', () => {
    authenticatedWith(['TAG:2070']);
    httpTesting
      .expectOne('/api/v1/purchases?page=1&pageSize=20')
      .flush(purchasesPage([importedOpenPurchase]));
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-purchase-actions-trigger="9004"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-realize-purchase="9004"]')).toBeNull();

    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      element().querySelector<HTMLButtonElement>('[data-purchase-products="9004"]')!.click();
      fixture.detectChanges();
      const auto = httpTesting.expectOne('/api/v1/purchases/9004/auto-products');
      expect(auto.request.method).toBe('POST');
      auto.flush({ id: '9004', linkedItems: 2 });
      fixture.detectChanges();
      expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
        '2 produto(s) pendente(s) cadastrado(s)',
      );
      httpTesting
        .expectOne('/api/v1/purchases?page=1&pageSize=20')
        .flush(purchasesPage([{ ...importedOpenPurchase, pendingItemsCount: 0 }]));
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('maps realize and cancel conflicts to human readable messages', () => {
    authenticatedWith(['TAG:2072', 'TAG:2068']);
    httpTesting
      .expectOne('/api/v1/purchases?page=1&pageSize=20')
      .flush(purchasesPage([openManualPurchase, realizedPurchase]));
    fixture.detectChanges();

    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      element().querySelector<HTMLButtonElement>('[data-purchase-actions-trigger="9002"]')!.click();
      fixture.detectChanges();
      element().querySelector<HTMLButtonElement>('[data-realize-purchase="9002"]')!.click();
      fixture.detectChanges();
      httpTesting
        .expectOne('/api/v1/purchases/9002/realize')
        .flush({ error: 'PURCHASE_ITEM_WITHOUT_PRODUCT' }, { status: 409, statusText: 'Conflict' });
      fixture.detectChanges();
      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'itens sem produto vinculado',
      );

      element().querySelector<HTMLButtonElement>('[data-cancel-purchase="9001"]')!.click();
      fixture.detectChanges();
      httpTesting
        .expectOne('/api/v1/purchases/9001/cancel')
        .flush({ error: 'PURCHASE_HAS_ACCOUNTING_ENTRY' }, { status: 409, statusText: 'Conflict' });
      fixture.detectChanges();
      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'lançamento contábil vinculado',
      );

      element().querySelector<HTMLButtonElement>('[data-cancel-purchase="9002"]')!.click();
      fixture.detectChanges();
      httpTesting
        .expectOne('/api/v1/purchases/9002/cancel')
        .flush({ error: 'PURCHASE_NOT_CANCELLABLE' }, { status: 409, statusText: 'Conflict' });
      fixture.detectChanges();
      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'Somente compras com status ABERTA ou EFETIVADA podem ser canceladas',
      );
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('maps pending products failures to readable messages', () => {
    authenticatedWith(['TAG:2070']);
    httpTesting
      .expectOne('/api/v1/purchases?page=1&pageSize=20')
      .flush(purchasesPage([importedOpenPurchase]));
    fixture.detectChanges();

    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      element().querySelector<HTMLButtonElement>('[data-purchase-actions-trigger="9004"]')!.click();
      fixture.detectChanges();
      element().querySelector<HTMLButtonElement>('[data-purchase-products="9004"]')!.click();
      fixture.detectChanges();
      httpTesting
        .expectOne('/api/v1/purchases/9004/auto-products')
        .flush(
          { errors: { value: ['Value is too long.'] } },
          { status: 400, statusText: 'Bad Request' },
        );
      fixture.detectChanges();
      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'excede o tamanho permitido',
      );

      element().querySelector<HTMLButtonElement>('[data-purchase-actions-trigger="9004"]')!.click();
      fixture.detectChanges();
      element().querySelector<HTMLButtonElement>('[data-purchase-products="9004"]')!.click();
      fixture.detectChanges();
      httpTesting
        .expectOne('/api/v1/purchases/9004/auto-products')
        .flush(
          { error: 'PURCHASE_WRITE_UNAVAILABLE' },
          { status: 503, statusText: 'Service Unavailable' },
        );
      fixture.detectChanges();
      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'serviço indisponível',
      );
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('opens the create dialog with the create tag and loads the lookups', () => {
    authenticatedWith(['TAG:2067']);
    httpTesting
      .expectOne('/api/v1/purchases?page=1&pageSize=20')
      .flush(purchasesPage([openManualPurchase]));
    fixture.detectChanges();

    const createButton = element().querySelector<HTMLButtonElement>('[data-action="new-purchase"]');
    expect(createButton).not.toBeNull();
    createButton!.click();
    fixture.detectChanges();
    expect(element().textContent).toContain('Nova compra');

    httpTesting.expectOne((candidate) => candidate.url === '/api/v1/purchases/lookups').flush({
      suppliers: [{ id: '501', name: 'Distribuidora Alfa' }],
      shifts: [],
      stocks: [],
      units: [],
    });
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('.modal-close')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-modal="backdrop"]')).toBeNull();
  });

  it('opens the NFe import dialog with the create tag', () => {
    authenticatedWith(['TAG:2067']);
    httpTesting
      .expectOne('/api/v1/purchases?page=1&pageSize=20')
      .flush(purchasesPage([openManualPurchase]));
    fixture.detectChanges();

    const importButton = element().querySelector<HTMLButtonElement>('[data-action="import-nfe"]');
    expect(importButton).not.toBeNull();
    importButton!.click();
    fixture.detectChanges();
    expect(element().querySelector('app-purchase-nfe-import-dialog')).not.toBeNull();
    expect(element().textContent).toContain('Importar XML da NFe');

    element()
      .querySelector<HTMLButtonElement>('app-purchase-nfe-import-dialog .modal-close')!
      .click();
    fixture.detectChanges();
    expect(element().querySelector('app-purchase-nfe-import-dialog')).toBeNull();
  });

  it('hides the NFe import button without the create tag', () => {
    httpTesting
      .expectOne('/api/v1/purchases?page=1&pageSize=20')
      .flush(purchasesPage([openManualPurchase]));
    fixture.detectChanges();

    expect(element().querySelector('[data-action="import-nfe"]')).toBeNull();
  });

  it('opens the sublists dialog and loads the purchase items', () => {
    httpTesting
      .expectOne('/api/v1/purchases?page=1&pageSize=20')
      .flush(purchasesPage([openManualPurchase]));
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-purchase-records="9002"]')!.click();
    fixture.detectChanges();
    expect(element().textContent).toContain('Sublistas da compra');

    httpTesting.expectOne('/api/v1/purchases/9002/items').flush([]);
    fixture.detectChanges();
    expect(element().querySelector('[data-records="empty"]')?.textContent).toContain(
      'Esta compra não possui itens',
    );

    element().querySelector<HTMLButtonElement>('.modal-close')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-modal="backdrop"]')).toBeNull();
  });

  it('shows a forbidden state when the purchase list is denied', () => {
    httpTesting
      .expectOne('/api/v1/purchases?page=1&pageSize=20')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar compras',
    );
  });
});
