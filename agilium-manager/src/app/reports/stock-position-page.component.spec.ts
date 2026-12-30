import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { StockPositionPageComponent } from './stock-position-page.component';
import { StockPositionResult } from './stock-position.models';

describe('StockPositionPageComponent', () => {
  let fixture: ComponentFixture<StockPositionPageComponent>;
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

  const lookups = {
    stocks: [
      { stockId: '301', description: 'Principal', type: 2 },
      { stockId: '302', description: 'Depósito', type: 1 },
    ],
    groups: [
      { groupId: '11', name: 'Alimentos' },
      { groupId: '12', name: 'Limpeza' },
    ],
  };

  function reportResult(overrides: Partial<StockPositionResult> = {}): StockPositionResult {
    return {
      stockId: '301',
      stockDescription: 'Principal',
      stockType: 2,
      companyName: 'Empresa Teste',
      summary: { productCount: 3, totalQuantity: 6.5, totalFinancialValue: 56.3 },
      items: [
        {
          productId: '402',
          productCode: '000002',
          productName: 'Açúcar',
          groupName: 'Alimentos',
          quantity: 1.5,
          averageCost: 4.2,
          financialValue: 6.3,
          minimumQuantity: 5,
          belowMinimum: true,
          situation: 'Abaixo do mínimo',
        },
        {
          productId: '401',
          productCode: '000001',
          productName: 'Café <Torrado>',
          groupName: 'Alimentos',
          quantity: 5,
          averageCost: 10,
          financialValue: 50,
          minimumQuantity: 2,
          belowMinimum: false,
          situation: 'Normal',
        },
      ],
      page: 1,
      pageSize: 50,
      totalCount: 3,
      ...overrides,
    };
  }

  function flushLookups(): void {
    const request = httpTesting.expectOne('/api/v1/reports/stock-position/lookups');
    request.flush(lookups);
    fixture.detectChanges();
  }

  function reportRequests() {
    return httpTesting.match(
      (request) =>
        request.url === '/api/v1/reports/stock-position' &&
        request.params.has('stockId'),
    );
  }

  function pendingReport() {
    return httpTesting.expectOne(
      (request) =>
        request.url === '/api/v1/reports/stock-position' &&
        request.params.has('stockId'),
    );
  }

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [StockPositionPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(StockPositionPageComponent);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('shows forbidden without calling the API when the report tag is missing', () => {
    expect(element().querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para gerar este relatório',
    );
    httpTesting.expectNone((request) => request.url.startsWith('/api/v1/reports/stock-position'));
  });

  it('loads lookups, selects the first stock and renders the legacy columns', () => {
    authenticatedWith(['TAG:2195']);
    fixture.destroy();
    fixture = TestBed.createComponent(StockPositionPageComponent);
    fixture.detectChanges();

    flushLookups();

    const request = pendingReport();
    expect(request.request.params.get('stockId')).toBe('301');
    expect(request.request.params.get('page')).toBe('1');
    expect(request.request.params.get('pageSize')).toBe('50');
    expect(request.request.params.has('groupId')).toBe(false);
    expect(request.request.params.has('onlyBelowMinimum')).toBe(false);
    request.flush(reportResult());
    fixture.detectChanges();

    const text = element().textContent ?? '';
    expect(text).toContain('Posição de Estoque Geral');
    expect(element().querySelector('[data-report="company"]')?.textContent).toContain(
      'Empresa Teste',
    );
    expect(element().querySelector('[data-report="stock"]')?.textContent).toContain(
      'Estoque: Principal',
    );
    expect(element().querySelector('[data-report="type"]')?.textContent).toContain(
      'Tipo: Almoxarifado',
    );

    expect(element().querySelector('[data-summary="count"]')?.textContent?.trim()).toBe('3');
    expect(element().querySelector('[data-summary="quantity"]')?.textContent?.trim()).toBe('6,500');
    expect(element().querySelector('[data-summary="financial"]')?.textContent?.trim()).toBe(
      '56,30',
    );

    const rows = element().querySelectorAll('[data-product-row]');
    expect(rows.length).toBe(2);

    const sugar = rows[0].textContent ?? '';
    expect(sugar).toContain('000002');
    expect(sugar).toContain('Açúcar');
    expect(sugar).toContain('Alimentos');
    expect(sugar).toContain('1,500');
    expect(sugar).toContain('4,20');
    expect(sugar).toContain('6,30');
    expect(sugar).toContain('5,000');
    expect(sugar).toContain('Abaixo do mínimo');

    const below = element().querySelector('[data-below-minimum="true"]');
    expect(below?.classList).toContain('situation-below');
    expect(below?.textContent).toContain('Abaixo do mínimo');
    expect(element().querySelector('[data-below-minimum="false"]')?.classList).not.toContain(
      'situation-below',
    );

    const coffee = rows[1].textContent ?? '';
    expect(coffee).toContain('000001');
    expect(coffee).toContain('Café <Torrado>');
    expect(coffee).toContain('50,00');
    expect(coffee).toContain('Normal');

    expect(text).toContain('3 produtos');
    expect(text).toContain('Página 1 de 1');
  });

  it('validates the required stock before requesting the report', () => {
    authenticatedWith(['TAG:2195']);
    fixture.destroy();
    fixture = TestBed.createComponent(StockPositionPageComponent);
    fixture.detectChanges();
    flushLookups();
    pendingReport().flush(reportResult());
    fixture.detectChanges();

    const stock = element().querySelector<HTMLSelectElement>('#stock-position-stock')!;
    stock.value = '';
    stock.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(element().querySelector('[data-filter-error]')?.textContent).toContain(
      'É obrigatório selecionar um estoque.',
    );
    httpTesting.expectNone(
      (request) =>
        request.url === '/api/v1/reports/stock-position' && request.params.has('stockId'),
    );
  });

  it('sends stock, group and below-minimum filters when generating the report', () => {
    authenticatedWith(['TAG:2195']);
    fixture.destroy();
    fixture = TestBed.createComponent(StockPositionPageComponent);
    fixture.detectChanges();
    flushLookups();
    pendingReport().flush(reportResult());
    fixture.detectChanges();

    const stock = element().querySelector<HTMLSelectElement>('#stock-position-stock')!;
    stock.value = '302';
    stock.dispatchEvent(new Event('change'));
    const group = element().querySelector<HTMLSelectElement>('#stock-position-group')!;
    group.value = '11';
    group.dispatchEvent(new Event('change'));
    const below = element().querySelector<HTMLInputElement>(
      '[data-filter="only-below-minimum"]',
    )!;
    below.checked = true;
    below.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const request = pendingReport();
    expect(request.request.params.get('stockId')).toBe('302');
    expect(request.request.params.get('groupId')).toBe('11');
    expect(request.request.params.get('onlyBelowMinimum')).toBe('true');
    expect(request.request.params.get('page')).toBe('1');
    request.flush(
      reportResult({ stockId: '302', stockDescription: 'Depósito', stockType: 1 }),
    );
    fixture.detectChanges();
    expect(element().querySelector('[data-report="stock"]')?.textContent).toContain(
      'Estoque: Depósito',
    );
    expect(element().querySelector('[data-report="type"]')?.textContent).toContain(
      'Tipo: Combustível',
    );
  });

  it('paginates the report preserving the filters', () => {
    authenticatedWith(['TAG:2195']);
    fixture.destroy();
    fixture = TestBed.createComponent(StockPositionPageComponent);
    fixture.detectChanges();
    flushLookups();
    pendingReport().flush(reportResult({ totalCount: 120, summary: { productCount: 120, totalQuantity: 100, totalFinancialValue: 500 } }));
    fixture.detectChanges();

    expect(element().textContent).toContain('120 produtos');
    expect(element().textContent).toContain('Página 1 de 3');

    element().querySelector<HTMLButtonElement>('[aria-label="Próxima página"]')!.click();
    fixture.detectChanges();
    const second = pendingReport();
    expect(second.request.params.get('page')).toBe('2');
    expect(second.request.params.get('stockId')).toBe('301');
    second.flush(reportResult({ page: 2, totalCount: 120 }));
    fixture.detectChanges();
    expect(element().textContent).toContain('Página 2 de 3');

    element().querySelector<HTMLButtonElement>('[aria-label="Página anterior"]')!.click();
    fixture.detectChanges();
    const first = pendingReport();
    expect(first.request.params.get('page')).toBe('1');
    first.flush(reportResult({ totalCount: 120 }));
    fixture.detectChanges();
  });

  it('shows the empty message when the filter returns no products', () => {
    authenticatedWith(['TAG:2195']);
    fixture.destroy();
    fixture = TestBed.createComponent(StockPositionPageComponent);
    fixture.detectChanges();
    flushLookups();
    pendingReport().flush(
      reportResult({
        items: [],
        totalCount: 0,
        summary: { productCount: 0, totalQuantity: 0, totalFinancialValue: 0 },
      }),
    );
    fixture.detectChanges();

    expect(element().querySelector('[data-state="empty"]')?.textContent).toContain(
      'Não existe dados para exibição desse relatório.',
    );
    expect(element().querySelector('[data-summary="count"]')?.textContent?.trim()).toBe('0');
  });

  it('shows the error state and retries the report', () => {
    authenticatedWith(['TAG:2195']);
    fixture.destroy();
    fixture = TestBed.createComponent(StockPositionPageComponent);
    fixture.detectChanges();
    flushLookups();
    pendingReport().flush(
      { error: 'STOCK_POSITION_UNAVAILABLE' },
      { status: 503, statusText: 'Service Unavailable' },
    );
    fixture.detectChanges();

    expect(element().querySelector('[data-state="error"]')?.textContent).toContain(
      'Não foi possível gerar o relatório',
    );

    element().querySelector<HTMLButtonElement>('[data-state="error"] button')!.click();
    fixture.detectChanges();
    pendingReport().flush(reportResult());
    fixture.detectChanges();
    expect(element().querySelector('[data-product-row="402"]')).not.toBeNull();
  });

  it('maps a 404 to a stock not found message', () => {
    authenticatedWith(['TAG:2195']);
    fixture.destroy();
    fixture = TestBed.createComponent(StockPositionPageComponent);
    fixture.detectChanges();
    flushLookups();
    pendingReport().flush(
      { error: 'STOCK_POSITION_STOCK_NOT_FOUND' },
      { status: 404, statusText: 'Not Found' },
    );
    fixture.detectChanges();

    expect(element().querySelector('[data-filter-error]')?.textContent).toContain(
      'Estoque não encontrado nesta empresa.',
    );
  });

  it('prints the report in a new window escaping the content', () => {
    authenticatedWith(['TAG:2195']);
    fixture.destroy();
    fixture = TestBed.createComponent(StockPositionPageComponent);
    fixture.detectChanges();
    flushLookups();
    pendingReport().flush(reportResult());
    fixture.detectChanges();

    const originalOpen = window.open;
    let written = '';
    let printed = false;
    const fakeWindow = {
      document: {
        open: () => undefined,
        write: (value: string) => {
          written += value;
        },
        close: () => undefined,
      },
      focus: () => undefined,
      print: () => {
        printed = true;
      },
    };
    window.open = (() => fakeWindow) as unknown as typeof window.open;
    try {
      element().querySelector<HTMLButtonElement>('[data-action="print-report"]')!.click();
      fixture.detectChanges();

      expect(printed).toBe(true);
      expect(written).toContain('Relatório de Posição de Estoque');
      expect(written).toContain('Empresa Teste');
      expect(written).toContain('Estoque: Principal');
      expect(written).toContain('Tipo: Almoxarifado');
      expect(written).toContain('Café &lt;Torrado&gt;');
      expect(written).not.toContain('Café <Torrado>');
      expect(written).toContain('Abaixo do mínimo');
      expect(element().querySelector('[data-print-error]')).toBeNull();
    } finally {
      window.open = originalOpen;
    }
  });

  it('shows an error when the print window is blocked', () => {
    authenticatedWith(['TAG:2195']);
    fixture.destroy();
    fixture = TestBed.createComponent(StockPositionPageComponent);
    fixture.detectChanges();
    flushLookups();
    pendingReport().flush(reportResult());
    fixture.detectChanges();

    const originalOpen = window.open;
    window.open = (() => null) as unknown as typeof window.open;
    try {
      element().querySelector<HTMLButtonElement>('[data-action="print-report"]')!.click();
      fixture.detectChanges();

      expect(element().querySelector('[data-print-error]')?.textContent).toContain(
        'bloqueador de pop-ups',
      );
    } finally {
      window.open = originalOpen;
    }
  });
});
