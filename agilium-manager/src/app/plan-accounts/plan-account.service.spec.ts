import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PlanAccountItem, PlanAccountMovementsPage, PlanAccountPage } from './plan-account.models';
import { PlanAccountService } from './plan-account.service';

describe('PlanAccountService', () => {
  let service: PlanAccountService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PlanAccountService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  const emptyPage: PlanAccountPage = {
    items: [],
    page: 1,
    pageSize: 20,
    totalCount: 0,
  };

  const emptyMovements: PlanAccountMovementsPage = {
    items: [],
    page: 1,
    pageSize: 20,
    totalCount: 0,
    totalDebit: 0,
    totalCredit: 0,
    balance: 0,
  };

  const item: PlanAccountItem = {
    id: '5001',
    parentId: null,
    code: '1',
    name: 'ATIVO',
    type: 'debit',
    status: 1,
    balance: 0,
    hasChildren: true,
    depth: 0,
    selectable: false,
  };

  it('lists accounts with trimmed search, filters and pagination', () => {
    let page: PlanAccountPage | undefined;
    service.getPage('  caixa  ', 2, 20, 1, 2, '5001').subscribe((value) => (page = value));

    const request = httpTesting.expectOne(
      '/api/v1/plan-accounts?page=2&pageSize=20&search=caixa&status=1&type=2&parentId=5001',
    );
    expect(request.request.method).toBe('GET');
    request.flush(emptyPage);
    expect(page).toEqual(emptyPage);
  });

  it('omits empty search and undefined filters', () => {
    service.getPage('   ', 1, 20).subscribe();

    const request = httpTesting.expectOne('/api/v1/plan-accounts?page=1&pageSize=20');
    expect(request.request.params.has('search')).toBe(false);
    expect(request.request.params.has('status')).toBe(false);
    request.flush(emptyPage);
  });

  it('loads the tree with status and selectableOnly', () => {
    let tree: PlanAccountItem[] | undefined;
    service.getTree(1, true).subscribe((value) => (tree = value));

    const request = httpTesting.expectOne(
      '/api/v1/plan-accounts/tree?status=1&selectableOnly=true',
    );
    expect(request.request.method).toBe('GET');
    request.flush([item]);
    expect(tree).toEqual([item]);

    service.getTree().subscribe();
    const plain = httpTesting.expectOne('/api/v1/plan-accounts/tree');
    plain.flush([]);
  });

  it('loads details, movements and writes accounts', () => {
    service.getById('5001').subscribe();
    const detail = httpTesting.expectOne('/api/v1/plan-accounts/5001');
    expect(detail.request.method).toBe('GET');
    detail.flush(item);

    service.getMovements('5001', '2026-12-01', '2026-12-31', 2, 20).subscribe();
    const movements = httpTesting.expectOne(
      '/api/v1/plan-accounts/5001/movements?page=2&pageSize=20&from=2026-12-01&to=2026-12-31',
    );
    expect(movements.request.method).toBe('GET');
    movements.flush(emptyMovements);

    const payload = {
      parentId: '5001',
      code: null,
      name: 'CAIXA',
      type: 1,
      status: 1,
    };
    let created: { id: string; code: string } | undefined;
    service.create(payload).subscribe((value) => (created = value));
    const post = httpTesting.expectOne('/api/v1/plan-accounts');
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual(payload);
    post.flush({ id: '7000', code: '1.03' });
    expect(created).toEqual({ id: '7000', code: '1.03' });

    service.update('5001', { ...payload, parentId: null, code: null }).subscribe();
    const put = httpTesting.expectOne('/api/v1/plan-accounts/5001');
    expect(put.request.method).toBe('PUT');
    put.flush({ id: '5001', code: '1' });

    service.delete('5001').subscribe();
    const remove = httpTesting.expectOne('/api/v1/plan-accounts/5001');
    expect(remove.request.method).toBe('DELETE');
    remove.flush(null);

    let refreshed: { updatedAccounts: number } | undefined;
    service.refreshBalance('5001').subscribe((value) => (refreshed = value));
    const refresh = httpTesting.expectOne('/api/v1/plan-accounts/5001/refresh-balance');
    expect(refresh.request.method).toBe('POST');
    refresh.flush({ updatedAccounts: 3 });
    expect(refreshed).toEqual({ updatedAccounts: 3 });
  });
});
