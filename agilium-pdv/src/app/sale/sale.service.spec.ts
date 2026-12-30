import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CompleteSaleRequest } from './sale.models';
import { SaleService } from './sale.service';

describe('SaleService', () => {
  let service: SaleService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SaleService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('reads the sale lookups', () => {
    service.getLookups().subscribe();
    const request = httpTesting.expectOne('/api/v1/pdv/venda/lookups');
    expect(request.request.method).toBe('GET');
    request.flush({ currencies: [], negativeStockAllowed: true, fiscalEmissionRequired: false });
  });

  it('searches products and customers with the query parameter', () => {
    service.searchProducts('000002').subscribe();
    const products = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/pdv/venda/produtos',
    );
    expect(products.request.params.get('q')).toBe('000002');
    products.flush([]);

    service.searchCustomers('Cliente').subscribe();
    const customers = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/pdv/venda/clientes',
    );
    expect(customers.request.params.get('q')).toBe('Cliente');
    customers.flush([]);
  });

  it('looks up a voucher by code', () => {
    service.findVoucher('2612277658').subscribe();
    const request = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/pdv/venda/vale',
    );
    expect(request.request.params.get('code')).toBe('2612277658');
    request.flush({ voucherId: '55', code: '000002', barcode: '2612277658', type: 1, status: 1, value: 21.5 });
  });

  it('completes a sale and reads or cancels it', () => {
    const payload: CompleteSaleRequest = {
      increase: 0,
      discount: 0,
      items: [{ productId: '402', quantity: 1 }],
      payments: [{ currencyId: '101', amount: 10 }],
    };

    service.completeSale(payload).subscribe();
    const complete = httpTesting.expectOne('/api/v1/pdv/venda');
    expect(complete.request.method).toBe('POST');
    expect(complete.request.body).toEqual(payload);
    complete.flush({ saleId: '500', number: 12, total: 10, change: 0 });

    service.getSale('500').subscribe();
    const detail = httpTesting.expectOne('/api/v1/pdv/venda/500');
    expect(detail.request.method).toBe('GET');
    detail.flush({ saleId: '500', number: 12 });

    service.cancelSale('500', 'Cancelamento por erro de digitacao').subscribe();
    const cancel = httpTesting.expectOne('/api/v1/pdv/venda/500/cancelar');
    expect(cancel.request.method).toBe('POST');
    expect(cancel.request.body).toEqual({ reason: 'Cancelamento por erro de digitacao' });
    cancel.flush({ saleId: '500', number: 12, status: 'cancelled' });
  });
});
