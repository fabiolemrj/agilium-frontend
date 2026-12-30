import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CashRegisterPage } from './cash-register.models';
import { CashRegisterService } from './cash-register.service';

describe('CashRegisterService', () => {
  let service: CashRegisterService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CashRegisterService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  const emptyPage: CashRegisterPage = { items: [], page: 1, pageSize: 20, totalCount: 0 };

  it('lists cash registers with search, status and pagination', () => {
    let page: CashRegisterPage | undefined;
    service.getPage('  2392 ', 'open', 2, 20).subscribe((value) => (page = value));

    const request = httpTesting.expectOne(
      '/api/v1/cash-registers?page=2&pageSize=20&search=2392&status=open',
    );
    expect(request.request.method).toBe('GET');
    request.flush(emptyPage);

    expect(page).toEqual(emptyPage);
  });

  it('omits empty search and the all status filter', () => {
    service.getPage('   ', 'all', 1, 20).subscribe();

    const request = httpTesting.expectOne('/api/v1/cash-registers?page=1&pageSize=20');
    expect(request.request.params.has('search')).toBe(false);
    expect(request.request.params.has('status')).toBe(false);
    request.flush(emptyPage);
  });

  it('loads the detail and the three sublists of a cash register', () => {
    service.getById('9001').subscribe();
    const detail = httpTesting.expectOne('/api/v1/cash-registers/9001');
    expect(detail.request.method).toBe('GET');
    detail.flush({
      id: '9001',
      number: 2392,
      status: 'open',
      operatorName: 'Ana',
      shiftNumber: 12,
      pointOfSaleName: 'PDV 01',
      openedAt: '2026-12-27T08:00:00',
      openingAmount: 100,
      closedAt: null,
      closingAmount: 550.75,
    });

    service.getSales('9001').subscribe();
    const sales = httpTesting.expectOne('/api/v1/cash-registers/9001/sales?page=1&pageSize=50');
    expect(sales.request.method).toBe('GET');
    sales.flush({ items: [], page: 1, pageSize: 50, totalCount: 0 });

    service.getMovements('9001', 2, 50).subscribe();
    const movements = httpTesting.expectOne(
      '/api/v1/cash-registers/9001/movements?page=2&pageSize=50',
    );
    movements.flush({ items: [], page: 2, pageSize: 50, totalCount: 0 });

    service.getCoins('9001').subscribe();
    const coins = httpTesting.expectOne('/api/v1/cash-registers/9001/coins?page=1&pageSize=50');
    coins.flush({ items: [], page: 1, pageSize: 50, totalCount: 0 });
  });

  it('corrects the closing value of a coin', () => {
    let coin: unknown;
    service.correctCoin('9001', '6002', 250.76).subscribe((value) => (coin = value));

    const request = httpTesting.expectOne('/api/v1/cash-registers/9001/coins/6002/correction');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ correctedAmount: 250.76 });
    const updated = {
      id: '6002',
      currencyName: 'PIX',
      originalAmount: 250.75,
      correctedAmount: 250.76,
      correctionUserName: 'tester',
      correctedAt: '2026-12-28T10:30:00',
    };
    request.flush(updated);

    expect(coin).toEqual(updated);
  });
});
