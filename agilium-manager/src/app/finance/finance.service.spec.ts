import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FinancePage } from './finance.models';
import { FinanceService } from './finance.service';

describe('FinanceService', () => {
  let service: FinanceService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(FinanceService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  const emptyPage: FinancePage = {
    items: [],
    page: 1,
    pageSize: 20,
    totalCount: 0,
    summary: {
      totalAmount: 0,
      overdueAmount: 0,
      dueTodayAmount: 0,
      consolidatedAmount: 0,
    },
  };

  it('requests payables with pagination, status and due date range', () => {
    let response: FinancePage | undefined;
    service
      .getPage('payable', {
        search: ' term ',
        status: 'pending',
        periodField: 'due',
        periodFrom: '2026-01-01',
        periodTo: '2026-01-31',
        page: 2,
        pageSize: 20,
      })
      .subscribe((value) => (response = value));

    const request = httpTesting.expectOne((candidate) => candidate.url === '/api/v1/payables');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('pageSize')).toBe('20');
    expect(request.request.params.get('search')).toBe('term');
    expect(request.request.params.get('status')).toBe('pending');
    expect(request.request.params.get('dueFrom')).toBe('2026-01-01');
    expect(request.request.params.get('dueTo')).toBe('2026-01-31');
    request.flush(emptyPage);

    expect(response?.totalCount).toBe(0);
  });

  it('requests receivables with the payment date range and omits empty filters', () => {
    service
      .getPage('receivable', {
        search: '   ',
        status: 'all',
        periodField: 'payment',
        periodFrom: '2026-02-01',
        periodTo: '2026-02-28',
        page: 1,
        pageSize: 20,
      })
      .subscribe();

    const request = httpTesting.expectOne((candidate) => candidate.url === '/api/v1/receivables');
    expect(request.request.params.has('search')).toBe(false);
    expect(request.request.params.has('status')).toBe(false);
    expect(request.request.params.has('dueFrom')).toBe(false);
    expect(request.request.params.has('dueTo')).toBe(false);
    expect(request.request.params.get('paymentFrom')).toBe('2026-02-01');
    expect(request.request.params.get('paymentTo')).toBe('2026-02-28');
    expect(request.request.params.get('page')).toBe('1');
    request.flush(emptyPage);

    service
      .getPage('receivable', {
        search: '',
        status: 'all',
        periodField: 'payment',
        periodFrom: '',
        periodTo: '',
        page: 1,
        pageSize: 20,
      })
      .subscribe();
    const empty = httpTesting.expectOne((candidate) => candidate.url === '/api/v1/receivables');
    expect(empty.request.params.has('paymentFrom')).toBe(false);
    expect(empty.request.params.has('paymentTo')).toBe(false);
    empty.flush(emptyPage);
  });

  const details = {
    id: '101',
    parentId: '101',
    partyId: '11',
    description: 'First payable',
    baseAmount: 100,
    discountAmount: 0,
    additionAmount: 5,
    totalAmount: 105,
    accountPlanId: '21',
    categoryId: '31',
    notes: null,
    invoiceNumber: null,
    invoiceDate: null,
    dueDate: '2026-01-10',
    paymentDate: null,
    installment: 1,
    status: 'pending',
    kind: 'eventual',
    companyId: '1',
  };

  const writeRequest = {
    partyId: '11',
    description: 'First payable',
    baseAmount: 100,
    discountAmount: 0,
    additionAmount: 5,
    categoryId: '31',
    accountPlanId: '21',
    dueDate: '2026-01-10',
    notes: null,
    invoiceNumber: null,
    invoiceDate: null,
    kind: 'eventual' as const,
  };

  it('requests details and lookups', () => {
    let loaded: unknown;
    service.getDetails('payable', '101').subscribe((value) => (loaded = value));

    const detailRequest = httpTesting.expectOne('/api/v1/payables/101');
    expect(detailRequest.request.method).toBe('GET');
    detailRequest.flush(details);
    expect(loaded).toEqual(details);

    service.getLookups('payable').subscribe();
    const payableLookups = httpTesting.expectOne('/api/v1/payables/lookups');
    expect(payableLookups.request.method).toBe('GET');
    payableLookups.flush({ parties: [], categories: [], accounts: [] });

    service.getLookups('receivable').subscribe();
    const receivableLookups = httpTesting.expectOne('/api/v1/receivables/lookups');
    expect(receivableLookups.request.method).toBe('GET');
    receivableLookups.flush({ parties: [], categories: [], accounts: [] });
  });

  it('creates, updates and removes receivables', () => {
    service.create('receivable', writeRequest).subscribe();

    const post = httpTesting.expectOne('/api/v1/receivables');
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual(writeRequest);
    post.flush({ id: '700' });

    service.update('receivable', '700', writeRequest).subscribe();
    const put = httpTesting.expectOne('/api/v1/receivables/700');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual(writeRequest);
    put.flush({ id: '700' });

    service.remove('receivable', '700').subscribe();
    const remove = httpTesting.expectOne('/api/v1/receivables/700');
    expect(remove.request.method).toBe('DELETE');
    remove.flush(null);
  });

  it('consolidates, reopens and creates installments', () => {
    service.consolidate('payable', '700').subscribe();
    const consolidate = httpTesting.expectOne('/api/v1/payables/700/consolidate');
    expect(consolidate.request.method).toBe('POST');
    consolidate.flush({ id: '700', status: 'consolidated', paymentDate: '2026-01-25', accountingEntryId: '1' });

    service.reopen('receivable', '701').subscribe();
    const reopen = httpTesting.expectOne('/api/v1/receivables/701/reopen');
    expect(reopen.request.method).toBe('POST');
    reopen.flush({ id: '701', status: 'pending', paymentDate: null, accountingEntryId: null });

    service.createInstallments('payable', '700', 3).subscribe();
    const installments = httpTesting.expectOne('/api/v1/payables/700/installments');
    expect(installments.request.method).toBe('POST');
    expect(installments.request.body).toEqual({ installments: 3 });
    installments.flush({ parentId: '700', created: 3, totalInstallments: 4 });
  });
});
