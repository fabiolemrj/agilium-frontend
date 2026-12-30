import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { CashDifferencePageComponent } from './cash-difference-page.component';
import { CashDifferenceResult, cashDifferencePeriodDefaults } from './cash-difference.models';

describe('CashDifferencePageComponent', () => {
  let fixture: ComponentFixture<CashDifferencePageComponent>;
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
    employees: [
      { employeeId: '15', name: 'Gilberto' },
      { employeeId: '16', name: 'Aline' },
    ],
  };

  function reportResult(overrides: Partial<CashDifferenceResult> = {}): CashDifferenceResult {
    return {
      dateFrom: '2024-03-07',
      dateTo: '2024-03-07',
      companyName: 'Empresa Teste',
      summary: {
        registerCount: 2,
        missingCount: 1,
        surplusCount: 1,
        totalMissing: 105,
        totalSurplus: 527.61,
      },
      items: [
        {
          cashRegisterId: '2388',
          registerNumber: 2388,
          operatorId: '15',
          operatorName: 'Gilberto',
          openingAmount: 100,
          closingAmount: 205,
          amount: 105,
          type: 1,
          classification: 'Faltando',
          openedAt: '2024-03-07T08:00:00',
          closedAt: '2024-03-07T18:30:00',
        },
        {
          cashRegisterId: '2389',
          registerNumber: 2389,
          operatorId: '16',
          operatorName: 'Aline <Caixa>',
          openingAmount: 200,
          closingAmount: -327.61,
          amount: 527.61,
          type: 2,
          classification: 'Sobrando',
          openedAt: '2024-03-07T08:05:00',
          closedAt: '2024-03-07T18:45:00',
        },
      ],
      page: 1,
      pageSize: 50,
      totalCount: 2,
      ...overrides,
    };
  }

  function flushLookups(): void {
    const request = httpTesting.expectOne('/api/v1/reports/cash-difference/lookups');
    request.flush(lookups);
    fixture.detectChanges();
  }

  function pendingReport() {
    return httpTesting.expectOne(
      (request) =>
        request.url === '/api/v1/reports/cash-difference' && request.params.has('dateFrom'),
    );
  }

  function createPage(): void {
    fixture.destroy();
    fixture = TestBed.createComponent(CashDifferencePageComponent);
    fixture.detectChanges();
  }

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [CashDifferencePageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CashDifferencePageComponent);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('shows forbidden without calling the API when the report tag is missing', () => {
    expect(element().querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para gerar este relatório',
    );
    httpTesting.expectNone((request) => request.url.startsWith('/api/v1/reports/cash-difference'));
  });

  it('loads lookups, defaults to today and renders the legacy columns', () => {
    authenticatedWith(['TAG:2190']);
    createPage();

    flushLookups();

    const request = pendingReport();
    const defaults = cashDifferencePeriodDefaults();
    expect(request.request.params.get('dateFrom')).toBe(defaults.dateFrom);
    expect(request.request.params.get('dateTo')).toBe(defaults.dateTo);
    expect(request.request.params.get('page')).toBe('1');
    expect(request.request.params.get('pageSize')).toBe('50');
    expect(request.request.params.has('employeeId')).toBe(false);
    request.flush(reportResult());
    fixture.detectChanges();

    const text = element().textContent ?? '';
    expect(text).toContain('Diferença de Caixa');
    expect(element().querySelector('[data-report="company"]')?.textContent).toContain(
      'Empresa Teste',
    );
    expect(text).toContain('Período: 07/03/2024 a 07/03/2024');

    expect(element().querySelector('[data-summary="count"]')?.textContent?.trim()).toBe('2');
    expect(element().querySelector('[data-summary="missing"]')?.textContent).toContain('1');
    expect(element().querySelector('[data-summary="missing"]')?.textContent).toContain('105,00');
    expect(element().querySelector('[data-summary="surplus"]')?.textContent).toContain('1');
    expect(element().querySelector('[data-summary="surplus"]')?.textContent).toContain('527,61');

    const rows = element().querySelectorAll('[data-register-row]');
    expect(rows.length).toBe(2);

    const missingRow = rows[0].textContent ?? '';
    expect(missingRow).toContain('2388');
    expect(missingRow).toContain('Gilberto');
    expect(missingRow).toContain('105,00');
    expect(missingRow).toContain('Faltando');
    expect(missingRow).toContain('07/03/2024 08:00:00');
    expect(missingRow).toContain('07/03/2024 18:30:00');

    const missing = element().querySelector('[data-classification="1"]');
    expect(missing?.classList).toContain('classification-missing');

    const surplus = element().querySelector('[data-classification="2"]');
    expect(surplus?.classList).toContain('classification-surplus');
    expect(surplus?.textContent).toContain('Sobrando');

    expect(rows[1].textContent ?? '').toContain('Aline <Caixa>');
    expect(rows[1].textContent ?? '').toContain('527,61');

    expect(text).toContain('2 caixas');
    expect(text).toContain('Página 1 de 1');
  });

  it('validates the required dates before requesting the report', () => {
    authenticatedWith(['TAG:2190']);
    createPage();
    flushLookups();
    pendingReport().flush(reportResult());
    fixture.detectChanges();

    const dateFrom = element().querySelector<HTMLInputElement>('#cash-difference-date-from')!;
    dateFrom.value = '';
    dateFrom.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(element().querySelector('[data-filter-error]')?.textContent).toContain(
      'Informe o período de fechamento',
    );
    httpTesting.expectNone(
      (request) =>
        request.url === '/api/v1/reports/cash-difference' && request.params.has('dateFrom'),
    );
  });

  it('rejects an inverted period', () => {
    authenticatedWith(['TAG:2190']);
    createPage();
    flushLookups();
    pendingReport().flush(reportResult());
    fixture.detectChanges();

    const dateFrom = element().querySelector<HTMLInputElement>('#cash-difference-date-from')!;
    dateFrom.value = '2024-03-07';
    dateFrom.dispatchEvent(new Event('input'));
    const dateTo = element().querySelector<HTMLInputElement>('#cash-difference-date-to')!;
    dateTo.value = '2024-03-01';
    dateTo.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(element().querySelector('[data-filter-error]')?.textContent).toContain(
      'A data final deve ser maior ou igual à data inicial.',
    );
    httpTesting.expectNone(
      (request) =>
        request.url === '/api/v1/reports/cash-difference' && request.params.has('dateFrom'),
    );
  });

  it('sends the period and employee filters when generating the report', () => {
    authenticatedWith(['TAG:2190']);
    createPage();
    flushLookups();
    pendingReport().flush(reportResult());
    fixture.detectChanges();

    const dateFrom = element().querySelector<HTMLInputElement>('#cash-difference-date-from')!;
    dateFrom.value = '2024-03-01';
    dateFrom.dispatchEvent(new Event('input'));
    const dateTo = element().querySelector<HTMLInputElement>('#cash-difference-date-to')!;
    dateTo.value = '2024-03-07';
    dateTo.dispatchEvent(new Event('input'));
    const employee = element().querySelector<HTMLSelectElement>('#cash-difference-employee')!;
    employee.value = '15';
    employee.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const request = pendingReport();
    expect(request.request.params.get('dateFrom')).toBe('2024-03-01');
    expect(request.request.params.get('dateTo')).toBe('2024-03-07');
    expect(request.request.params.get('employeeId')).toBe('15');
    expect(request.request.params.get('page')).toBe('1');
    request.flush(reportResult({ dateFrom: '2024-03-01', dateTo: '2024-03-07' }));
    fixture.detectChanges();
    expect(element().textContent).toContain('Período: 01/03/2024 a 07/03/2024');
  });

  it('paginates the report preserving the filters', () => {
    authenticatedWith(['TAG:2190']);
    createPage();
    flushLookups();
    const defaults = cashDifferencePeriodDefaults();
    pendingReport().flush(
      reportResult({
        dateFrom: defaults.dateFrom,
        dateTo: defaults.dateTo,
        totalCount: 120,
        summary: {
          registerCount: 120,
          missingCount: 60,
          surplusCount: 60,
          totalMissing: 1000,
          totalSurplus: 2000,
        },
      }),
    );
    fixture.detectChanges();

    expect(element().textContent).toContain('120 caixas');
    expect(element().textContent).toContain('Página 1 de 3');

    element().querySelector<HTMLButtonElement>('[aria-label="Próxima página"]')!.click();
    fixture.detectChanges();
    const second = pendingReport();
    expect(second.request.params.get('page')).toBe('2');
    expect(second.request.params.get('dateFrom')).toBe(defaults.dateFrom);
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

  it('shows the empty message when the filter returns no registers', () => {
    authenticatedWith(['TAG:2190']);
    createPage();
    flushLookups();
    pendingReport().flush(
      reportResult({
        items: [],
        totalCount: 0,
        summary: {
          registerCount: 0,
          missingCount: 0,
          surplusCount: 0,
          totalMissing: 0,
          totalSurplus: 0,
        },
      }),
    );
    fixture.detectChanges();

    expect(element().querySelector('[data-state="empty"]')?.textContent).toContain(
      'Não existe dados para exibição desse relatório.',
    );
    expect(element().querySelector('[data-summary="count"]')?.textContent?.trim()).toBe('0');
  });

  it('shows the error state and retries the report', () => {
    authenticatedWith(['TAG:2190']);
    createPage();
    flushLookups();
    pendingReport().flush(
      { error: 'CASH_DIFFERENCE_UNAVAILABLE' },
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
    expect(element().querySelector('[data-register-row="2388"]')).not.toBeNull();
  });

  it('prints the report in a new window escaping the content', () => {
    authenticatedWith(['TAG:2190']);
    createPage();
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
      expect(written).toContain('Relatório de Diferença de Caixa');
      expect(written).toContain('Empresa Teste');
      expect(written).toContain('Aline &lt;Caixa&gt;');
      expect(written).not.toContain('Aline <Caixa>');
      expect(written).toContain('Faltando');
      expect(written).toContain('Sobrando');
      expect(written).toContain('527,61');
      expect(element().querySelector('[data-print-error]')).toBeNull();
    } finally {
      window.open = originalOpen;
    }
  });

  it('shows an error when the print window is blocked', () => {
    authenticatedWith(['TAG:2190']);
    createPage();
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
