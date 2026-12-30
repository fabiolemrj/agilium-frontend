import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CashDifferenceResult } from './cash-difference.models';
import { CashDifferenceService } from './cash-difference.service';

describe('CashDifferenceService', () => {
  let service: CashDifferenceService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CashDifferenceService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  const emptyResult: CashDifferenceResult = {
    dateFrom: '2024-03-07',
    dateTo: '2024-03-07',
    companyName: 'Empresa Teste',
    summary: {
      registerCount: 0,
      missingCount: 0,
      surplusCount: 0,
      totalMissing: 0,
      totalSurplus: 0,
    },
    items: [],
    page: 1,
    pageSize: 50,
    totalCount: 0,
  };

  it('requests the report with period and paging only when no employee is selected', () => {
    let response: CashDifferenceResult | undefined;
    service
      .getReport({ dateFrom: '2024-03-01', dateTo: '2024-03-07' }, 2, 50)
      .subscribe((value) => {
        response = value;
      });

    const request = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/reports/cash-difference',
    );
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('dateFrom')).toBe('2024-03-01');
    expect(request.request.params.get('dateTo')).toBe('2024-03-07');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('pageSize')).toBe('50');
    expect(request.request.params.has('employeeId')).toBe(false);
    request.flush(emptyResult);

    expect(response?.companyName).toBe('Empresa Teste');
  });

  it('requests the report with the employee filter', () => {
    service
      .getReport(
        { dateFrom: '2024-03-01', dateTo: '2024-03-07', employeeId: ' 25 ' },
        1,
        50,
      )
      .subscribe();

    const request = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/reports/cash-difference',
    );
    expect(request.request.params.get('employeeId')).toBe('25');
    request.flush(emptyResult);
  });

  it('reads the report lookups', () => {
    service.getLookups().subscribe();
    const request = httpTesting.expectOne('/api/v1/reports/cash-difference/lookups');
    expect(request.request.method).toBe('GET');
    request.flush({ employees: [{ employeeId: '15', name: 'Gilberto' }] });
  });
});
