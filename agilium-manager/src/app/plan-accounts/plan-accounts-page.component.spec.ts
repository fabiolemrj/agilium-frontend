import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { PlanAccountItem, PlanAccountMovementsPage } from './plan-account.models';
import { PlanAccountsPageComponent } from './plan-accounts-page.component';

describe('PlanAccountsPageComponent', () => {
  let fixture: ComponentFixture<PlanAccountsPageComponent>;
  let httpTesting: HttpTestingController;
  const userSignal = signal<AuthenticatedUser | null>(null);

  const items: PlanAccountItem[] = [
    {
      id: '5001',
      parentId: null,
      code: '1',
      name: 'ATIVO',
      type: 'debit',
      status: 1,
      balance: 1000,
      hasChildren: true,
      depth: 0,
      selectable: false,
    },
    {
      id: '5002',
      parentId: '5001',
      code: '1.01',
      name: 'CAIXA',
      type: 'debit',
      status: 1,
      balance: 250,
      hasChildren: false,
      depth: 1,
      selectable: true,
    },
  ];

  const movements: PlanAccountMovementsPage = {
    items: [
      {
        id: '9001',
        accountId: '5002',
        accountCode: '1.01',
        accountName: 'CAIXA',
        createdAt: null,
        referenceDate: '2026-12-01',
        yearMonth: 202612,
        description: 'ABERTURA',
        amount: 250,
        type: 'debit',
        status: 1,
      },
    ],
    page: 1,
    pageSize: 20,
    totalCount: 1,
    totalDebit: 250,
    totalCredit: 0,
    balance: 250,
  };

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

  function toIsoDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function currentMonthQuery(): string {
    const now = new Date();
    const from = toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1));
    const to = toIsoDate(new Date(now.getFullYear(), now.getMonth() + 1, 0));
    return `page=1&pageSize=20&from=${from}&to=${to}`;
  }

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [PlanAccountsPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PlanAccountsPageComponent);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('renders the account tree and hides write actions without permissions', () => {
    authenticatedWith(['TAG:1011']);
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/plan-accounts/tree').flush(items);
    fixture.detectChanges();

    const parent = element().querySelector('[data-plan-account-row="5001"]');
    const child = element().querySelector('[data-plan-account-row="5002"]');
    expect(parent?.textContent).toContain('ATIVO');
    expect(parent?.textContent).toContain('Débito');
    expect(parent?.textContent).toContain('Ativo');
    expect(child?.textContent).toContain('CAIXA');
    expect(element().querySelector('[data-action="new-plan-account"]')).toBeNull();
    expect(element().querySelector('[data-edit-plan-account="5002"]')).toBeNull();
    expect(element().querySelector('[data-delete-plan-account="5002"]')).toBeNull();
    expect(element().querySelector('.readonly-badge')).not.toBeNull();
  });

  it('collapses and expands child accounts and filters while keeping ancestors', () => {
    httpTesting.expectOne('/api/v1/plan-accounts/tree').flush(items);
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-action="toggle-5001"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-plan-account-row="5002"]')).toBeNull();

    element().querySelector<HTMLButtonElement>('[data-action="toggle-5001"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-plan-account-row="5002"]')).not.toBeNull();

    const search = element().querySelector<HTMLInputElement>('#plan-account-search')!;
    search.value = 'caixa';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(element().querySelector('[data-plan-account-row="5001"]')).not.toBeNull();
    expect(element().querySelector('[data-plan-account-row="5002"]')).not.toBeNull();

    search.value = 'inexistente';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(element().querySelector('[data-state="empty-filter"]')).not.toBeNull();
  });

  it('loads movements when an account is selected', () => {
    httpTesting.expectOne('/api/v1/plan-accounts/tree').flush(items);
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-select-account="5002"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-state="movements-loading"]')).not.toBeNull();

    httpTesting
      .expectOne(`/api/v1/plan-accounts/5002/movements?${currentMonthQuery()}`)
      .flush(movements);
    fixture.detectChanges();

    expect(element().textContent).toContain('Lançamentos — 1.01 CAIXA');
    const row = element().querySelector('[data-movement-row="9001"]');
    expect(row?.textContent).toContain('ABERTURA');
    expect(row?.textContent).toContain('Débito');
  });

  it('refreshes the balance and reloads the tree and movements', () => {
    authenticatedWith(['TAG:1011', 'TAG:2078']);
    httpTesting.expectOne('/api/v1/plan-accounts/tree').flush(items);
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-select-account="5002"]')!.click();
    fixture.detectChanges();
    httpTesting
      .expectOne(`/api/v1/plan-accounts/5002/movements?${currentMonthQuery()}`)
      .flush(movements);
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-action="refresh-balance"]')!.click();
    fixture.detectChanges();

    const refresh = httpTesting.expectOne('/api/v1/plan-accounts/5002/refresh-balance');
    expect(refresh.request.method).toBe('POST');
    refresh.flush({ updatedAccounts: 1 });
    fixture.detectChanges();

    expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
      'Saldo atualizado para 1 conta(s).',
    );
    httpTesting.expectOne('/api/v1/plan-accounts/tree').flush(items);
    httpTesting
      .expectOne(`/api/v1/plan-accounts/5002/movements?${currentMonthQuery()}`)
      .flush(movements);
  });

  it('maps delete conflicts', () => {
    authenticatedWith(['TAG:1011', 'TAG:2075']);
    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      httpTesting.expectOne('/api/v1/plan-accounts/tree').flush(items);
      fixture.detectChanges();

      element().querySelector<HTMLButtonElement>('[data-delete-plan-account="5002"]')!.click();
      fixture.detectChanges();

      const remove = httpTesting.expectOne('/api/v1/plan-accounts/5002');
      expect(remove.request.method).toBe('DELETE');
      remove.flush(
        { error: 'PLAN_ACCOUNT_IN_USE' },
        { status: 409, statusText: 'Conflict' },
      );
      fixture.detectChanges();

      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'vinculada a lançamentos, saldos ou contas a pagar/receber',
      );
    } finally {
      window.confirm = originalConfirm;
    }
  });
});
