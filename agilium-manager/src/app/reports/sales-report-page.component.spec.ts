import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { SalesReportPageComponent } from './sales-report-page.component';
import {
  SalesReportResult,
  SalesReportSale,
  salesReportPeriodDefaults,
} from './sales-report.models';

describe('SalesReportPageComponent', () => {
  let fixture: ComponentFixture<SalesReportPageComponent> | null;
  let httpTesting: HttpTestingController;
  const userSignal = signal<AuthenticatedUser | null>(null);
  const routeData: { detailed?: boolean } = {};

  const defaults = salesReportPeriodDefaults();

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
    return fixture!.nativeElement as HTMLElement;
  }

  const activeSale: SalesReportSale = {
    saleId: '801',
    number: 12,
    soldAt: '2026-12-20T10:30:00',
    status: 1,
    amount: 100,
    increase: 5,
    discount: 2,
    total: 103,
    returned: 10,
    netTotal: 93,
    registerNumber: 2388,
    operatorName: 'Maria',
    pointOfSaleName: 'PDV001',
    customerName: 'Cliente A',
    customerDocument: '12345678900',
    turnNumber: 1,
    turnDate: '2026-12-20',
    cancelledBy: null,
    cancelledAt: null,
    items: [
      {
        sequence: 1,
        productName: 'Café <Especial>',
        unitPrice: 10,
        quantity: 2,
        total: 20,
        status: 1,
      },
    ],
    payments: [{ currencyName: 'DINHEIRO', amount: 103 }],
  };

  const cancelledSale: SalesReportSale = {
    ...activeSale,
    saleId: '802',
    number: 13,
    soldAt: '2026-12-21T11:00:00',
    status: 0,
    amount: 50,
    increase: 0,
    discount: 0,
    total: 50,
    returned: 0,
    netTotal: 50,
    registerNumber: 2389,
    operatorName: 'João',
    pointOfSaleName: 'PDV002',
    customerName: null,
    customerDocument: null,
    turnNumber: 2,
    cancelledBy: 'Administrador',
    cancelledAt: '2026-12-21T12:00:00',
    items: [],
    payments: [],
  };

  function reportResult(
    items: SalesReportSale[],
    overrides: Partial<SalesReportResult> = {},
  ): SalesReportResult {
    return {
      dateFrom: '2026-12-01',
      dateTo: '2026-12-31',
      companyName: 'Empresa Teste',
      summary: {
        count: 2,
        amount: 150,
        increase: 5,
        discount: 2,
        total: 153,
        returned: 10,
        netTotal: 143,
      },
      currencies: [
        { currencyName: 'DINHEIRO', total: 153 },
        { currencyName: 'PIX', total: 43 },
      ],
      items,
      page: 1,
      pageSize: 50,
      totalCount: items.length,
      ...overrides,
    };
  }

  function reportRequests(mode: 'simplified' | 'detailed') {
    return httpTesting.match((request) => request.url === `/api/v1/reports/sales/${mode}`);
  }

  function pendingReport(mode: 'simplified' | 'detailed') {
    return httpTesting.expectOne((request) => request.url === `/api/v1/reports/sales/${mode}`);
  }

  function flushLookups(): void {
    const lookups = httpTesting.match(
      (request) => request.url === '/api/v1/reports/sales/lookups',
    );
    if (lookups.length > 0) {
      lookups[0].flush({
        employees: [
          { employeeId: '11', name: 'Maria' },
          { employeeId: '12', name: 'João' },
        ],
      });
    }
  }

  function create(): void {
    fixture = TestBed.createComponent(SalesReportPageComponent);
    fixture.detectChanges();
  }

  beforeEach(async () => {
    userSignal.set(null);
    routeData.detailed = false;
    fixture = null;

    await TestBed.configureTestingModule({
      imports: [SalesReportPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
        { provide: ActivatedRoute, useValue: { snapshot: { data: routeData } } },
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('shows forbidden without calling the API when the report tag is missing', () => {
    authenticatedWith(['TAG:1011']);
    routeData.detailed = false;
    create();

    expect(element().querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para gerar este relatório',
    );
    httpTesting.expectNone((request) => request.url.startsWith('/api/v1/reports/'));
  });

  it('loads the simplified report and renders the legacy columns without details', () => {
    authenticatedWith(['TAG:2189']);
    routeData.detailed = false;
    create();

    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();

    flushLookups();
    const request = pendingReport('simplified');
    expect(request.request.params.get('dateFrom')).toBe(defaults.dateFrom);
    expect(request.request.params.get('dateTo')).toBe(defaults.dateTo);
    expect(request.request.params.get('page')).toBe('1');
    expect(request.request.params.get('pageSize')).toBe('50');
    expect(request.request.params.get('status')).toBe('0,1');
    request.flush(reportResult([activeSale, cancelledSale]));
    fixture!.detectChanges();

    const text = element().textContent ?? '';
    expect(text).toContain('Lista de Vendas Simplificada');
    expect(element().querySelector('[data-report="company"]')?.textContent).toContain(
      'Empresa Teste',
    );
    expect(text).toContain('Período: 01/12/2026 a 31/12/2026');
    expect(text).toContain('Relatório de Vendas — Simplificado');

    expect(element().querySelector('[data-summary="count"]')?.textContent?.trim()).toBe('2');
    expect(element().querySelector('[data-summary="amount"]')?.textContent?.trim()).toBe('150,00');
    expect(element().querySelector('[data-summary="increase"]')?.textContent?.trim()).toBe('5,00');
    expect(element().querySelector('[data-summary="discount"]')?.textContent?.trim()).toBe('2,00');
    expect(element().querySelector('[data-summary="returned"]')?.textContent?.trim()).toBe('10,00');
    expect(element().querySelector('[data-summary="total"]')?.textContent?.trim()).toBe('143,00');

    const currencyRows = element().querySelectorAll('[data-currency-row]');
    expect(currencyRows.length).toBe(2);
    expect(currencyRows[0].textContent).toContain('DINHEIRO');
    expect(currencyRows[0].textContent).toContain('153,00');

    const saleRows = element().querySelectorAll('[data-sale-row]');
    expect(saleRows.length).toBe(2);
    const firstRow = saleRows[0].textContent ?? '';
    expect(firstRow).toContain('0012');
    expect(firstRow).toContain('20/12/2026 10:30:00');
    expect(firstRow).toContain('Ativa');
    expect(firstRow).toContain('100,00');
    expect(firstRow).toContain('5,00');
    expect(firstRow).toContain('2,00');
    expect(firstRow).toContain('10,00');
    expect(firstRow).toContain('93,00');
    expect(firstRow).toContain('2388');
    expect(firstRow).toContain('Maria');
    expect(firstRow).toContain('PDV001');

    const secondRow = saleRows[1].textContent ?? '';
    expect(secondRow).toContain('0013');
    expect(secondRow).toContain('Cancelada');
    expect(secondRow).toContain('João');

    const cancelledStatus = element().querySelector('[data-sale-status="0"]');
    expect(cancelledStatus?.classList).toContain('sale-status-cancelled');
    expect(cancelledStatus?.getAttribute('title')).toContain('Cancelada em 21/12/2026 12:00:00');
    expect(cancelledStatus?.getAttribute('title')).toContain('Administrador');

    expect(element().querySelector('[data-sale-detail]')).toBeNull();
    expect(element().querySelector('[data-action="print-report"]')).not.toBeNull();
  });

  it('shows items and payments under each sale in the detailed report', () => {
    authenticatedWith(['TAG:2188']);
    routeData.detailed = true;
    create();

    flushLookups();
    pendingReport('detailed').flush(reportResult([activeSale, cancelledSale]));
    fixture!.detectChanges();

    const text = element().textContent ?? '';
    expect(text).toContain('Lista de Vendas Detalhada');
    expect(text).toContain('Relatório de Vendas — Detalhado');

    const detailRows = element().querySelectorAll('[data-sale-detail]');
    expect(detailRows.length).toBe(2);

    const firstDetail = element().querySelector('[data-sale-detail="801"]')?.textContent ?? '';
    expect(firstDetail).toContain('Itens');
    expect(firstDetail).toContain('01');
    expect(firstDetail).toContain('10,00');
    expect(firstDetail).toContain('Café <Especial>');
    expect(firstDetail).toContain('2,000');
    expect(firstDetail).toContain('20,00');
    expect(firstDetail).toContain('Ativo');
    expect(firstDetail).toContain('Pagamentos');
    expect(firstDetail).toContain('DINHEIRO');
    expect(firstDetail).toContain('103,00');

    const secondDetail = element().querySelector('[data-sale-detail="802"]')?.textContent ?? '';
    expect(secondDetail).toContain('Nenhum item ativo nesta venda.');
    expect(secondDetail).toContain('Nenhum pagamento registrado nesta venda.');
  });

  it('validates the period before requesting the report', () => {
    authenticatedWith(['TAG:2189']);
    create();
    flushLookups();
    pendingReport('simplified').flush(reportResult([activeSale]));
    fixture!.detectChanges();

    const from = element().querySelector<HTMLInputElement>('#sales-report-date-from')!;
    const to = element().querySelector<HTMLInputElement>('#sales-report-date-to')!;
    from.value = '2026-12-31';
    from.dispatchEvent(new Event('input'));
    to.value = '2026-12-01';
    to.dispatchEvent(new Event('input'));
    fixture!.detectChanges();

    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture!.detectChanges();

    expect(element().querySelector('[data-filter-error]')?.textContent).toContain(
      'A data final deve ser maior ou igual à data inicial',
    );
    httpTesting.expectNone((request) => request.url === '/api/v1/reports/sales/simplified');
  });

  it('sends employee, turn and status filters when generating the report', () => {
    authenticatedWith(['TAG:2189']);
    create();
    flushLookups();
    pendingReport('simplified').flush(reportResult([activeSale]));
    fixture!.detectChanges();

    const employee = element().querySelector<HTMLSelectElement>('#sales-report-employee')!;
    employee.value = '11';
    employee.dispatchEvent(new Event('change'));
    const turn = element().querySelector<HTMLInputElement>('#sales-report-turn')!;
    turn.value = '3';
    turn.dispatchEvent(new Event('input'));
    const cancelled = element().querySelector<HTMLInputElement>(
      '[data-filter="status-cancelled"]',
    )!;
    cancelled.checked = false;
    cancelled.dispatchEvent(new Event('change'));
    fixture!.detectChanges();

    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture!.detectChanges();

    const request = pendingReport('simplified');
    expect(request.request.params.get('dateFrom')).toBe(defaults.dateFrom);
    expect(request.request.params.get('dateTo')).toBe(defaults.dateTo);
    expect(request.request.params.get('employeeId')).toBe('11');
    expect(request.request.params.get('turnNumber')).toBe('3');
    expect(request.request.params.get('status')).toBe('1');
    expect(request.request.params.get('page')).toBe('1');
    request.flush(reportResult([activeSale]));
    fixture!.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-action="toggle-statuses"]')!.click();
    fixture!.detectChanges();
    expect(
      element().querySelector<HTMLInputElement>('[data-filter="status-active"]')!.checked,
    ).toBe(true);
    expect(
      element().querySelector<HTMLInputElement>('[data-filter="status-cancelled"]')!.checked,
    ).toBe(true);

    element().querySelector<HTMLButtonElement>('[data-action="toggle-statuses"]')!.click();
    fixture!.detectChanges();
    expect(
      element().querySelector<HTMLInputElement>('[data-filter="status-active"]')!.checked,
    ).toBe(false);
    expect(
      element().querySelector<HTMLInputElement>('[data-filter="status-cancelled"]')!.checked,
    ).toBe(false);
  });

  it('paginates the report preserving the filters', () => {
    authenticatedWith(['TAG:2189']);
    create();
    flushLookups();
    pendingReport('simplified').flush(
      reportResult([activeSale], { totalCount: 120 }),
    );
    fixture!.detectChanges();

    const text = element().textContent ?? '';
    expect(text).toContain('120 vendas');
    expect(text).toContain('Página 1 de 3');

    element().querySelector<HTMLButtonElement>('[aria-label="Próxima página"]')!.click();
    fixture!.detectChanges();
    const second = pendingReport('simplified');
    expect(second.request.params.get('page')).toBe('2');
    second.flush(reportResult([activeSale], { page: 2, totalCount: 120 }));
    fixture!.detectChanges();
    expect(element().textContent).toContain('Página 2 de 3');

    element().querySelector<HTMLButtonElement>('[aria-label="Página anterior"]')!.click();
    fixture!.detectChanges();
    const first = pendingReport('simplified');
    expect(first.request.params.get('page')).toBe('1');
    first.flush(reportResult([activeSale], { totalCount: 120 }));
    fixture!.detectChanges();
  });

  it('shows the empty message when the period has no sales', () => {
    authenticatedWith(['TAG:2189']);
    create();
    flushLookups();
    pendingReport('simplified').flush(
      reportResult([], {
        summary: {
          count: 0,
          amount: 0,
          increase: 0,
          discount: 0,
          total: 0,
          returned: 0,
          netTotal: 0,
        },
        currencies: [],
        totalCount: 0,
      }),
    );
    fixture!.detectChanges();

    expect(element().querySelector('[data-state="empty"]')?.textContent).toContain(
      'Não existe dados para exibição desse relatório.',
    );
    expect(element().querySelector('[data-summary="count"]')?.textContent?.trim()).toBe('0');
    expect(element().querySelector('[data-currency-row]')).toBeNull();
  });

  it('shows the error state and retries the report', () => {
    authenticatedWith(['TAG:2189']);
    create();
    flushLookups();
    pendingReport('simplified').flush(
      { error: 'SALES_REPORT_UNAVAILABLE' },
      { status: 503, statusText: 'Service Unavailable' },
    );
    fixture!.detectChanges();

    expect(element().querySelector('[data-state="error"]')?.textContent).toContain(
      'Não foi possível gerar o relatório',
    );

    element().querySelector<HTMLButtonElement>('[data-state="error"] button')!.click();
    fixture!.detectChanges();
    pendingReport('simplified').flush(reportResult([activeSale]));
    fixture!.detectChanges();
    expect(element().querySelector('[data-sale-row="801"]')).not.toBeNull();
  });

  it('maps a 403 from the API to the forbidden state', () => {
    authenticatedWith(['TAG:2189']);
    create();
    flushLookups();
    pendingReport('simplified').flush(
      { error: 'FORBIDDEN' },
      { status: 403, statusText: 'Forbidden' },
    );
    fixture!.detectChanges();

    expect(element().querySelector('[data-state="forbidden"]')).not.toBeNull();
  });

  it('prints the report in a new window escaping the content', () => {
    authenticatedWith(['TAG:2188']);
    routeData.detailed = true;
    create();
    flushLookups();
    pendingReport('detailed').flush(reportResult([activeSale]));
    fixture!.detectChanges();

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
      fixture!.detectChanges();

      expect(printed).toBe(true);
      expect(written).toContain('Relatório de Vendas');
      expect(written).toContain('Empresa Teste');
      expect(written).toContain('0012');
      expect(written).toContain('Detalhamento das Vendas por Moeda');
      expect(written).toContain('Café &lt;Especial&gt;');
      expect(written).not.toContain('Café <Especial>');
      expect(element().querySelector('[data-print-error]')).toBeNull();
    } finally {
      window.open = originalOpen;
    }
  });

  it('shows an error when the print window is blocked', () => {
    authenticatedWith(['TAG:2189']);
    create();
    flushLookups();
    pendingReport('simplified').flush(reportResult([activeSale]));
    fixture!.detectChanges();

    const originalOpen = window.open;
    window.open = (() => null) as unknown as typeof window.open;
    try {
      element().querySelector<HTMLButtonElement>('[data-action="print-report"]')!.click();
      fixture!.detectChanges();

      expect(element().querySelector('[data-print-error]')?.textContent).toContain(
        'bloqueador de pop-ups',
      );
    } finally {
      window.open = originalOpen;
    }
  });

  it('uses the detailed endpoint on the detailed route and the simplified endpoint on the simplified route', () => {
    authenticatedWith(['TAG:2188', 'TAG:2189']);
    routeData.detailed = true;
    create();
    flushLookups();
    const detailed = reportRequests('detailed');
    expect(detailed.length).toBe(1);
    detailed[0].flush(reportResult([activeSale]));
    fixture!.detectChanges();

    fixture!.destroy();
    routeData.detailed = false;
    create();
    flushLookups();
    const simplified = reportRequests('simplified');
    expect(simplified.length).toBe(1);
    simplified[0].flush(reportResult([activeSale]));
    fixture!.detectChanges();
    expect(element().querySelector('[data-sale-detail]')).toBeNull();
  });
});
