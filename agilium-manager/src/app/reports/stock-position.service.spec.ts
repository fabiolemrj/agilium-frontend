import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { StockPositionResult } from './stock-position.models';
import { StockPositionService } from './stock-position.service';

describe('StockPositionService', () => {
  let service: StockPositionService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(StockPositionService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  const emptyResult: StockPositionResult = {
    stockId: '301',
    stockDescription: 'Principal',
    stockType: 2,
    companyName: 'Empresa Teste',
    summary: { productCount: 0, totalQuantity: 0, totalFinancialValue: 0 },
    items: [],
    page: 1,
    pageSize: 50,
    totalCount: 0,
  };

  it('requests the report with stock and paging only when no optional filters exist', () => {
    let response: StockPositionResult | undefined;
    service.getReport({ stockId: '301', onlyBelowMinimum: false }, 2, 50).subscribe((value) => {
      response = value;
    });

    const request = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/reports/stock-position',
    );
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('stockId')).toBe('301');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('pageSize')).toBe('50');
    expect(request.request.params.has('groupId')).toBe(false);
    expect(request.request.params.has('onlyBelowMinimum')).toBe(false);
    request.flush(emptyResult);

    expect(response?.stockDescription).toBe('Principal');
  });

  it('requests the report with group and below-minimum filter', () => {
    service
      .getReport({ stockId: '301', groupId: '11', onlyBelowMinimum: true }, 1, 50)
      .subscribe();

    const request = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/reports/stock-position',
    );
    expect(request.request.params.get('groupId')).toBe('11');
    expect(request.request.params.get('onlyBelowMinimum')).toBe('true');
    request.flush(emptyResult);
  });

  it('reads the report lookups', () => {
    service.getLookups().subscribe();
    const request = httpTesting.expectOne('/api/v1/reports/stock-position/lookups');
    expect(request.request.method).toBe('GET');
    request.flush({ stocks: [{ stockId: '301', description: 'Principal', type: 2 }], groups: [] });
  });
});
