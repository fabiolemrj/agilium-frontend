import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SalesReportResult } from './sales-report.models';
import { SalesReportService } from './sales-report.service';

describe('SalesReportService', () => {
  let service: SalesReportService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SalesReportService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  const emptyResult: SalesReportResult = {
    dateFrom: '2026-12-01',
    dateTo: '2026-12-31',
    companyName: 'Empresa Teste',
    summary: { count: 0, amount: 0, increase: 0, discount: 0, total: 0, returned: 0, netTotal: 0 },
    currencies: [],
    items: [],
    page: 1,
    pageSize: 50,
    totalCount: 0,
  };

  it('requests the simplified report with period and paging only', () => {
    let response: SalesReportResult | undefined;
    service
      .getReport(false, { dateFrom: '2026-12-01', dateTo: '2026-12-31' }, 2, 50)
      .subscribe((value) => {
        response = value;
      });

    const request = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/reports/sales/simplified',
    );
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('dateFrom')).toBe('2026-12-01');
    expect(request.request.params.get('dateTo')).toBe('2026-12-31');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('pageSize')).toBe('50');
    expect(request.request.params.has('employeeId')).toBe(false);
    expect(request.request.params.has('turnNumber')).toBe(false);
    expect(request.request.params.has('status')).toBe(false);
    request.flush(emptyResult);

    expect(response?.companyName).toBe('Empresa Teste');
  });

  it('requests the detailed report with optional filters', () => {
    service
      .getReport(
        true,
        {
          dateFrom: '2026-12-01',
          dateTo: '2026-12-31',
          employeeId: ' 11 ',
          turnNumber: 2,
          statuses: [1, 0],
        },
        1,
        50,
      )
      .subscribe();

    const request = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/reports/sales/detailed',
    );
    expect(request.request.params.get('employeeId')).toBe('11');
    expect(request.request.params.get('turnNumber')).toBe('2');
    expect(request.request.params.get('status')).toBe('0,1');
    request.flush(emptyResult);
  });

  it('omits zero turn number and blank employee', () => {
    service
      .getReport(
        false,
        { dateFrom: '2026-12-01', dateTo: '2026-12-31', employeeId: '  ', turnNumber: 0 },
        1,
        50,
      )
      .subscribe();

    const request = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/reports/sales/simplified',
    );
    expect(request.request.params.has('employeeId')).toBe(false);
    expect(request.request.params.has('turnNumber')).toBe(false);
    expect(request.request.params.has('status')).toBe(false);
    request.flush(emptyResult);
  });

  it('reads the report lookups', () => {
    service.getLookups().subscribe();
    const request = httpTesting.expectOne('/api/v1/reports/sales/lookups');
    expect(request.request.method).toBe('GET');
    request.flush({ employees: [{ employeeId: '11', name: 'Maria' }] });
  });
});
