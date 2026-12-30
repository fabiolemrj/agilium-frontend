import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { InventoryRecordsDialogComponent } from './inventory-records-dialog.component';

describe('InventoryRecordsDialogComponent', () => {
  let fixture: ComponentFixture<InventoryRecordsDialogComponent>;
  let httpTesting: HttpTestingController;
  let cancelled: boolean;

  const product = {
    productId: '1001',
    code: '000001',
    name: 'Gasolina Comum',
    quantity: 12000.5,
    averageCost: 5.1,
    lastPurchasePrice: 5,
  };

  function page(items: unknown[], pageNumber: number, totalCount: number) {
    return { items, page: pageNumber, pageSize: 50, totalCount };
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function selectTab(tab: string): void {
    element().querySelector<HTMLButtonElement>(`[data-tab="${tab}"]`)!.click();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InventoryRecordsDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    cancelled = false;
    fixture = TestBed.createComponent(InventoryRecordsDialogComponent);
    fixture.componentRef.setInput('stockId', '601');
    fixture.componentRef.setInput('stockLabel', 'Tanque 01');
    fixture.componentInstance.cancelled.subscribe(() => (cancelled = true));
  });

  afterEach(() => httpTesting.verify());

  it('opens on the products tab and lazily loads the other sublists', () => {
    fixture.detectChanges();
    expect(element().textContent).toContain('Sublistas do estoque');
    expect(element().textContent).toContain('Tanque 01');
    expect(element().querySelector('[data-records="loading"]')).not.toBeNull();

    httpTesting
      .expectOne('/api/v1/inventory/601/products?page=1&pageSize=50')
      .flush(page([product], 1, 1));
    fixture.detectChanges();
    const productRow = element().querySelector('[data-inventory-product="1001"]')!;
    expect(productRow.textContent).toContain('000001');
    expect(productRow.textContent).toContain('Gasolina Comum');
    expect(element().querySelector('[data-records-count]')?.textContent).toContain('Página 1 de 1');

    selectTab('movements');
    httpTesting.expectOne('/api/v1/inventory/601/movements?page=1&pageSize=50').flush(
      page(
        [
          {
            id: '701',
            movedAt: '2026-12-20T08:30:00',
            productCode: '000001',
            productName: 'Gasolina Comum',
            type: 1,
            quantity: 1000,
            userName: 'tester',
            description: 'Compra inicial',
          },
        ],
        1,
        1,
      ),
    );
    fixture.detectChanges();
    const movementRow = element().querySelector('[data-inventory-movement="701"]')!;
    expect(movementRow.textContent).toContain('Entrada');
    expect(movementRow.textContent).toContain('Compra inicial');
    expect(movementRow.textContent).toContain('tester');

    selectTab('composition');
    httpTesting.expectOne('/api/v1/inventory/601/composition?page=1&pageSize=50').flush(
      page(
        [
          {
            id: '801',
            productCode: '000010',
            productName: 'Kit Revisão',
            componentCode: '000011',
            componentName: 'Óleo 5W30',
            quantity: 2,
            price: 45.5,
          },
        ],
        1,
        1,
      ),
    );
    fixture.detectChanges();
    const compositionRow = element().querySelector('[data-inventory-composition="801"]')!;
    expect(compositionRow.textContent).toContain('Kit Revisão');
    expect(compositionRow.textContent).toContain('Óleo 5W30');

    selectTab('products');
    httpTesting.expectNone((candidate) => candidate.url === '/api/v1/inventory/601/products');
    expect(element().querySelector('[data-inventory-product="1001"]')).not.toBeNull();
  });

  it('pages through the products sublist', () => {
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/inventory/601/products?page=1&pageSize=50')
      .flush(page([product], 1, 120));
    fixture.detectChanges();

    const previous = element().querySelector<HTMLButtonElement>('[data-pager="prev"]')!;
    const next = element().querySelector<HTMLButtonElement>('[data-pager="next"]')!;
    expect(previous.disabled).toBe(true);
    expect(next.disabled).toBe(false);
    expect(element().querySelector('[data-records-count]')?.textContent).toContain('Página 1 de 3');

    next.click();
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/inventory/601/products?page=2&pageSize=50')
      .flush(page([{ ...product, productId: '1002', name: 'Etanol Hidratado' }], 2, 120));
    fixture.detectChanges();
    expect(element().querySelector('[data-inventory-product="1002"]')).not.toBeNull();
    expect(element().querySelector('[data-records-count]')?.textContent).toContain('Página 2 de 3');
    expect(
      element().querySelector<HTMLButtonElement>('[data-pager="prev"]')!.disabled,
    ).toBe(false);

    element().querySelector<HTMLButtonElement>('[data-pager="prev"]')!.click();
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/inventory/601/products?page=1&pageSize=50')
      .flush(page([product], 1, 120));
  });

  it('searches the products sublist by name or code from the first page', () => {
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/inventory/601/products?page=1&pageSize=50')
      .flush(page([product], 1, 120));
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-pager="next"]')!.click();
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/inventory/601/products?page=2&pageSize=50')
      .flush(page([product], 2, 120));
    fixture.detectChanges();

    const search = element().querySelector<HTMLInputElement>('#inventory-records-search')!;
    search.value = '  etanol ';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    element().querySelector('form[role="search"]')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    httpTesting
      .expectOne('/api/v1/inventory/601/products?page=1&pageSize=50&search=etanol')
      .flush(page([], 1, 0));
    fixture.detectChanges();
    expect(element().querySelector('[data-records="empty"]')?.textContent).toContain(
      'Nenhum produto com saldo neste estoque',
    );
  });

  it('shows the empty state for an empty sublist', () => {
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/inventory/601/products?page=1&pageSize=50').flush(page([], 1, 0));
    fixture.detectChanges();
    expect(element().querySelector('[data-records="empty"]')?.textContent).toContain(
      'Nenhum produto com saldo neste estoque',
    );

    selectTab('movements');
    httpTesting
      .expectOne('/api/v1/inventory/601/movements?page=1&pageSize=50')
      .flush(page([], 1, 0));
    fixture.detectChanges();
    expect(element().querySelector('[data-records="empty"]')?.textContent).toContain(
      'Nenhuma movimentação registrada para este estoque',
    );
  });

  it('shows the error state and retries', () => {
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/inventory/601/products?page=1&pageSize=50')
      .flush({ error: 'INVENTORY_DIRECTORY_UNAVAILABLE' }, { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges();
    expect(element().querySelector('[data-records="error"]')?.textContent).toContain(
      'Não foi possível carregar os produtos do estoque',
    );

    element().querySelector<HTMLButtonElement>('.secondary-button')!.click();
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/inventory/601/products?page=1&pageSize=50').flush(page([], 1, 0));
    fixture.detectChanges();
    expect(element().querySelector('[data-records="empty"]')).not.toBeNull();
  });

  it('shows a forbidden state on the active sublist', () => {
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/inventory/601/products?page=1&pageSize=50')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(element().querySelector('[data-records="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar os produtos do estoque',
    );
  });

  it('closes on escape and backdrop click', () => {
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/inventory/601/products?page=1&pageSize=50').flush(page([], 1, 0));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(cancelled).toBe(true);

    cancelled = false;
    fixture.detectChanges();
    element().querySelector<HTMLElement>('[data-modal="backdrop"]')!.click();
    expect(cancelled).toBe(true);
  });
});
