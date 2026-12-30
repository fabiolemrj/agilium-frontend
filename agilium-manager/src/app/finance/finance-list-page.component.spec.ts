import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import {
  FinanceListPageComponent,
  currentMonthRange,
  formatIsoDate,
} from './finance-list-page.component';

registerLocaleData(localePt);

const ALL_PERMISSIONS = [
  'TAG:1011',
  'TAG:2080',
  'TAG:2083',
  'TAG:2081',
  'TAG:2085',
  'TAG:2086',
  'TAG:2088',
  'TAG:2091',
  'TAG:2089',
  'TAG:2093',
  'TAG:2094',
];

describe('FinanceListPageComponent', () => {
  let fixture: ComponentFixture<FinanceListPageComponent>;
  let httpTesting: HttpTestingController;
  const range = currentMonthRange();
  const routeData: { kind: 'payable' | 'receivable' } = { kind: 'payable' };
  const userSignal = signal<AuthenticatedUser | null>({
    id: 9,
    userName: 'tester',
    displayName: 'Tester',
    companyId: 1,
    roles: [],
    permissions: ALL_PERMISSIONS,
  });

  const lookups = {
    parties: [{ id: '11', name: 'Supplier One' }],
    categories: [{ id: '31', name: 'General' }],
    accounts: [{ id: '21', name: 'Expense' }],
  };

  const receivableLookups = {
    parties: [{ id: '12', name: 'Customer One' }],
    categories: [{ id: '31', name: 'General' }],
    accounts: [{ id: '21', name: 'Expense' }],
  };

  const page = {
    items: [
      {
        id: '101',
        dueDate: '2026-01-10',
        paymentDate: null,
        partyName: 'Supplier One',
        description: 'First payable',
        installment: 1,
        totalInstallments: 1,
        baseAmount: 1234.56,
        discountAmount: 0,
        additionAmount: 0,
        totalAmount: 1234.56,
        accountPlanName: 'Expense',
        categoryName: 'General',
        status: 'pending',
        kind: 'eventual',
        createdDate: '2026-03-02',
        parentId: '101',
      },
      {
        id: '102',
        dueDate: '2026-02-15',
        paymentDate: '2026-02-10',
        partyName: 'Supplier Two',
        description: 'Second payable',
        installment: 2,
        totalInstallments: 2,
        baseAmount: 99,
        discountAmount: 5,
        additionAmount: 10,
        totalAmount: 104,
        accountPlanName: null,
        categoryName: 'General',
        status: 'consolidated',
        kind: 'fixed',
        createdDate: '2026-01-20',
        parentId: '102',
      },
    ],
    page: 1,
    pageSize: 20,
    totalCount: 2,
    summary: {
      totalAmount: 1338.56,
      overdueAmount: 0,
      dueTodayAmount: 0,
      consolidatedAmount: 104,
    },
  };

  const details = {
    id: '101',
    parentId: '101',
    partyId: '11',
    description: 'First payable',
    baseAmount: 1234.56,
    discountAmount: 0,
    additionAmount: 0,
    totalAmount: 1234.56,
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

  beforeEach(async () => {
    routeData.kind = 'payable';
    userSignal.set({
      id: 9,
      userName: 'tester',
      displayName: 'Tester',
      companyId: 1,
      roles: [],
      permissions: ALL_PERMISSIONS,
    });
    await TestBed.configureTestingModule({
      imports: [FinanceListPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { data: routeData } } },
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  function lookupUrl(): string {
    return routeData.kind === 'payable' ? '/api/v1/payables/lookups' : '/api/v1/receivables/lookups';
  }

  function createComponent(flushLookups = true): void {
    fixture = TestBed.createComponent(FinanceListPageComponent);
    fixture.detectChanges();
    if (flushLookups) {
      httpTesting
        .expectOne(lookupUrl())
        .flush(routeData.kind === 'payable' ? lookups : receivableLookups);
      fixture.detectChanges();
    }
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function normalizedText(): string {
    return (element().textContent ?? '').replace(/\s+/g, ' ').trim();
  }

  function findButton(label: string): HTMLButtonElement | undefined {
    return Array.from(element().querySelectorAll<HTMLButtonElement>('button')).find(
      (button) => button.textContent?.trim() === label,
    );
  }

  function expectInitialPayableRequest() {
    return httpTesting.expectOne(
      (candidate) =>
        candidate.url === '/api/v1/payables'
        && candidate.params.get('page') === '1'
        && candidate.params.get('pageSize') === '20'
        && candidate.params.get('dueFrom') === range.from
        && candidate.params.get('dueTo') === range.to,
    );
  }

  it('loads payables for the current month by default and renders summary and rows', () => {
    createComponent();
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();

    expectInitialPayableRequest().flush(page);
    fixture.detectChanges();

    const text = normalizedText();
    expect(text).toContain('Contas a pagar');
    expect(text).toContain('Supplier One');
    expect(text).toContain('First payable (1 / 1)');
    expect(text).toContain('Second payable (2 / 2)');
    expect(text).toContain('10/01/2026');
    expect(text).toContain('Prevista');
    expect(text).toContain('Consolidada');
    expect(text).toContain('Eventual');
    expect(text).toContain('Fixa');
    expect(text).toContain('Total das Despesas');
    expect(text).toContain('Total das Despesas vencendo hoje');
    expect(text).toContain('Total das Despesas vencidas');
    expect(text).toContain('Total das Despesas consolidadas');
    expect(element().querySelector('[data-summary="total"]')?.textContent).toContain('1.338,56');
    expect(element().querySelectorAll('table tbody tr').length).toBe(2);
    const headers = Array.from(element().querySelectorAll('table thead th')).map((th) =>
      th.textContent?.trim(),
    );
    expect(headers).toEqual([
      'Data Vencimento',
      'Data Pagamento',
      'Descrição',
      'Categoria',
      'Fornecedor',
      'Situação',
      'Valor',
      'Valor Desconto',
      'Valor Acréscimos',
      'Total',
      'Tipo Conta',
      'Parcela',
      'Total Parcela',
      'Ações',
    ]);
    const firstRowCells = Array.from(element().querySelectorAll('table tbody tr:first-child td'));
    expect(firstRowCells[0].textContent?.trim()).toBe('10/01/2026');
    expect(firstRowCells[1].textContent?.trim()).toBe('—');
    expect(firstRowCells[2].textContent?.trim()).toBe('First payable (1 / 1)');
    expect(firstRowCells[3].textContent?.trim()).toBe('General');
    expect(firstRowCells[4].textContent?.trim()).toBe('Supplier One');
    expect(firstRowCells[5].textContent?.trim()).toBe('Prevista');
    expect(firstRowCells[6].textContent?.replace(/\u00a0/g, ' ').trim()).toBe('R$ 1.234,56');
    expect(firstRowCells[9].textContent?.replace(/\u00a0/g, ' ').trim()).toBe('R$ 1.234,56');
    expect(firstRowCells[11].textContent?.trim()).toBe('1');
    expect(firstRowCells[12].textContent?.trim()).toBe('1');
    const secondRowCells = Array.from(element().querySelectorAll('table tbody tr:nth-child(2) td'));
    expect(secondRowCells[7].textContent?.replace(/\u00a0/g, ' ').trim()).toBe('R$ 5,00');
    expect(secondRowCells[8].textContent?.replace(/\u00a0/g, ' ').trim()).toBe('R$ 10,00');
    expect(secondRowCells[9].textContent?.replace(/\u00a0/g, ' ').trim()).toBe('R$ 104,00');
    expect(secondRowCells[11].textContent?.trim()).toBe('2');
    expect(secondRowCells[12].textContent?.trim()).toBe('2');
    expect(text).not.toContain('Salvar');
    expect(findButton('Nova conta')).toBeDefined();
    const rowButtons = Array.from(element().querySelectorAll('table .row-button')).map((button) =>
      button.textContent?.trim(),
    );
    expect(rowButtons).toEqual(['Editar', 'Consolidar', 'Parcelas', 'Excluir', 'Desconsolidar']);
    expect(element().querySelector('.readonly-badge')).toBeNull();
  });

  it('hides write actions when the user has no write permissions', () => {
    userSignal.set(null);
    createComponent();
    expectInitialPayableRequest().flush(page);
    fixture.detectChanges();

    expect(findButton('Nova conta')).toBeUndefined();
    expect(element().querySelectorAll('.row-button').length).toBe(0);
    expect(element().querySelector('.readonly-badge')?.textContent).toContain('Somente leitura');
  });

  it('applies status and period filters resetting pagination', () => {
    createComponent();
    expectInitialPayableRequest().flush(page);
    fixture.detectChanges();

    const status = element().querySelector<HTMLSelectElement>('#finance-status')!;
    status.value = 'pending';
    status.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const statusRequest = httpTesting.expectOne(
      (candidate) =>
        candidate.url === '/api/v1/payables' && candidate.params.get('status') === 'pending',
    );
    expect(statusRequest.request.params.get('page')).toBe('1');
    statusRequest.flush({ ...page, items: [], totalCount: 0 });
    fixture.detectChanges();
    expect(element().querySelector('[data-state="empty"]')?.textContent).toContain(
      'Nenhuma conta encontrada',
    );

    const periodFrom = element().querySelector<HTMLInputElement>('#finance-period-from')!;
    periodFrom.value = '2026-01-01';
    periodFrom.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const dateRequest = httpTesting.expectOne(
      (candidate) =>
        candidate.url === '/api/v1/payables'
        && candidate.params.get('dueFrom') === '2026-01-01'
        && candidate.params.get('status') === 'pending',
    );
    dateRequest.flush(page);
    fixture.detectChanges();

    const periodField = element().querySelector<HTMLSelectElement>('#finance-period-field')!;
    periodField.value = 'payment';
    periodField.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const paymentRequest = httpTesting.expectOne(
      (candidate) =>
        candidate.url === '/api/v1/payables'
        && candidate.params.get('paymentFrom') === '2026-01-01'
        && candidate.params.get('paymentTo') === range.to
        && !candidate.params.has('dueFrom'),
    );
    paymentRequest.flush(page);
  });

  it('sends the search term and resets to first page', () => {
    createComponent();
    expectInitialPayableRequest().flush(page);
    fixture.detectChanges();

    const input = element().querySelector<HTMLInputElement>('#finance-search')!;
    input.value = 'second';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    element().querySelector<HTMLFormElement>('form[role="search"]')!.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();

    const request = httpTesting.expectOne(
      (candidate) =>
        candidate.url === '/api/v1/payables'
        && candidate.params.get('search') === 'second'
        && candidate.params.get('page') === '1',
    );
    request.flush(page);
  });

  it('ignores stale responses when filters change quickly', () => {
    createComponent();
    const firstRequest = expectInitialPayableRequest();

    const status = element().querySelector<HTMLSelectElement>('#finance-status')!;
    status.value = 'pending';
    status.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const secondRequest = httpTesting.expectOne(
      (candidate) =>
        candidate.url === '/api/v1/payables' && candidate.params.get('status') === 'pending',
    );

    secondRequest.flush({ ...page, items: [page.items[0]], totalCount: 1 });
    fixture.detectChanges();
    expect(element().querySelectorAll('table tbody tr').length).toBe(1);

    firstRequest.flush(page);
    fixture.detectChanges();
    expect(element().querySelectorAll('table tbody tr').length).toBe(1);
  });

  it('opens the form as a modal dialog and closes it with Escape, backdrop or close button', async () => {
    createComponent();
    expectInitialPayableRequest().flush(page);
    fixture.detectChanges();

    findButton('Nova conta')!.click();
    fixture.detectChanges();
    await fixture.whenStable();

    const dialog = element().querySelector<HTMLElement>('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog!.getAttribute('aria-modal')).toBe('true');
    expect(dialog!.getAttribute('aria-labelledby')).toBe('finance-form-title');
    expect(element().querySelector('#finance-form-title')?.textContent).toContain('Nova conta');
    expect(document.activeElement).toBe(dialog);

    dialog!.click();
    fixture.detectChanges();
    expect(element().querySelector('[role="dialog"]')).not.toBeNull();

    element().querySelector<HTMLElement>('[data-modal="backdrop"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[role="dialog"]')).toBeNull();

    findButton('Nova conta')!.click();
    fixture.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(element().querySelector('[role="dialog"]')).toBeNull();

    findButton('Nova conta')!.click();
    fixture.detectChanges();
    element().querySelector<HTMLButtonElement>('.modal-close')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[role="dialog"]')).toBeNull();
  });

  it('highlights each invalid field, focuses the first one and clears the error on edit', () => {
    createComponent();
    expectInitialPayableRequest().flush(page);
    fixture.detectChanges();

    findButton('Nova conta')!.click();
    fixture.detectChanges();

    const description = element().querySelector<HTMLInputElement>('#finance-form-description')!;
    description.value = '';
    description.dispatchEvent(new Event('input'));
    const baseAmount = element().querySelector<HTMLInputElement>('#finance-form-base-amount')!;
    baseAmount.value = '';
    baseAmount.dispatchEvent(new Event('input'));
    const discount = element().querySelector<HTMLInputElement>('#finance-form-discount')!;
    discount.value = '-5';
    discount.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    element().querySelector<HTMLFormElement>('form.entry-form')!.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();

    expect(element().querySelector('[data-field-error="description"]')?.textContent).toContain(
      'Informe a descrição.',
    );
    expect(element().querySelector('[data-field-error="baseAmount"]')?.textContent).toContain(
      'Informe o valor.',
    );
    expect(element().querySelector('[data-field-error="discountAmount"]')?.textContent).toContain(
      'O desconto não pode ser negativo.',
    );
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Corrija os campos destacados.',
    );
    expect(description.getAttribute('aria-invalid')).toBe('true');
    expect(description.getAttribute('aria-describedby')).toBe('finance-form-description-error');
    expect(baseAmount.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(description);
    httpTesting.expectNone(
      (candidate) => candidate.url === '/api/v1/payables' && candidate.method === 'POST',
    );

    description.value = 'Descrição corrigida';
    description.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(element().querySelector('[data-field-error="description"]')).toBeNull();
    expect(description.getAttribute('aria-invalid')).toBeNull();
    expect(element().querySelector('[data-field-error="baseAmount"]')).not.toBeNull();
  });

  it('maps API validation errors to the corresponding field', () => {
    createComponent();
    expectInitialPayableRequest().flush(page);
    fixture.detectChanges();

    findButton('Nova conta')!.click();
    fixture.detectChanges();

    const description = element().querySelector<HTMLInputElement>('#finance-form-description')!;
    description.value = 'Synthetic payable';
    description.dispatchEvent(new Event('input'));
    const baseAmount = element().querySelector<HTMLInputElement>('#finance-form-base-amount')!;
    baseAmount.value = '10.5';
    baseAmount.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    element().querySelector<HTMLFormElement>('form.entry-form')!.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();

    httpTesting
      .expectOne((candidate) => candidate.url === '/api/v1/payables' && candidate.method === 'POST')
      .flush(
        { errors: { description: ['Description must not exceed 100 characters.'] } },
        { status: 400, statusText: 'Bad Request' },
      );
    fixture.detectChanges();

    expect(element().querySelector('[data-field-error="description"]')?.textContent).toContain(
      'Descrição inválida.',
    );
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Corrija os campos destacados.',
    );
  });

  it('explains a missing reference reported by the API', () => {
    createComponent();
    expectInitialPayableRequest().flush(page);
    fixture.detectChanges();

    findButton('Nova conta')!.click();
    fixture.detectChanges();

    const description = element().querySelector<HTMLInputElement>('#finance-form-description')!;
    description.value = 'Synthetic payable';
    description.dispatchEvent(new Event('input'));
    const baseAmount = element().querySelector<HTMLInputElement>('#finance-form-base-amount')!;
    baseAmount.value = '10.5';
    baseAmount.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    element().querySelector<HTMLFormElement>('form.entry-form')!.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();

    httpTesting
      .expectOne((candidate) => candidate.url === '/api/v1/payables' && candidate.method === 'POST')
      .flush(
        { error: 'FINANCE_REFERENCE_MISSING' },
        { status: 400, statusText: 'Bad Request' },
      );
    fixture.detectChanges();

    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Fornecedor, categoria ou plano de contas não encontrado no cadastro.',
    );
  });

  it('creates a payable through the form', () => {
    createComponent();
    expectInitialPayableRequest().flush(page);
    fixture.detectChanges();

    findButton('Nova conta')!.click();
    fixture.detectChanges();
    expect(element().querySelector('form.entry-form')).not.toBeNull();

    const description = element().querySelector<HTMLInputElement>('#finance-form-description')!;
    description.value = 'Synthetic payable';
    description.dispatchEvent(new Event('input'));
    const baseAmount = element().querySelector<HTMLInputElement>('#finance-form-base-amount')!;
    baseAmount.value = '10.5';
    baseAmount.dispatchEvent(new Event('input'));
    const dueDate = element().querySelector<HTMLInputElement>('#finance-form-due-date')!;
    dueDate.value = '2026-02-10';
    dueDate.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    element().querySelector<HTMLFormElement>('form.entry-form')!.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();

    const post = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/payables' && candidate.method === 'POST',
    );
    expect(post.request.body).toEqual({
      partyId: '11',
      description: 'Synthetic payable',
      baseAmount: 10.5,
      discountAmount: 0,
      additionAmount: 0,
      categoryId: '31',
      accountPlanId: null,
      dueDate: '2026-02-10',
      notes: null,
      invoiceNumber: null,
      invoiceDate: null,
      kind: 'eventual',
    });
    post.flush({ id: '9001' });
    fixture.detectChanges();
    expectInitialPayableRequest().flush(page);
    fixture.detectChanges();

    expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
      'Conta criada com sucesso.',
    );
  });

  it('edits a pending payable using the details endpoint', () => {
    createComponent();
    expectInitialPayableRequest().flush(page);
    fixture.detectChanges();

    const editButton = Array.from(
      element().querySelectorAll<HTMLButtonElement>('.row-button'),
    ).find((button) => button.textContent?.trim() === 'Editar')!;
    editButton.click();
    fixture.detectChanges();

    httpTesting.expectOne('/api/v1/payables/101').flush(details);
    fixture.detectChanges();

    expect(element().querySelector('#finance-form-title')?.textContent).toContain('Editar conta');

    const description = element().querySelector<HTMLInputElement>('#finance-form-description')!;
    expect(description.value).toBe('First payable');
    description.value = 'Edited payable';
    description.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    element().querySelector<HTMLFormElement>('form.entry-form')!.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();

    const put = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/payables/101' && candidate.method === 'PUT',
    );
    expect(put.request.body.description).toBe('Edited payable');
    expect(put.request.body.partyId).toBe('11');
    expect(put.request.body.accountPlanId).toBe('21');
    expect(put.request.body.dueDate).toBe('2026-01-10');
    put.flush({ id: '101' });
    fixture.detectChanges();
    expectInitialPayableRequest().flush(page);
    fixture.detectChanges();

    expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
      'Conta atualizada com sucesso.',
    );
  });

  it('deletes a pending payable after confirmation', () => {
    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      createComponent();
      expectInitialPayableRequest().flush(page);
      fixture.detectChanges();

      const deleteButton = Array.from(
        element().querySelectorAll<HTMLButtonElement>('.row-button'),
      ).find((button) => button.textContent?.trim() === 'Excluir')!;
      deleteButton.click();
      fixture.detectChanges();

      const remove = httpTesting.expectOne(
        (candidate) => candidate.url === '/api/v1/payables/101' && candidate.method === 'DELETE',
      );
      remove.flush(null);
      fixture.detectChanges();
      expectInitialPayableRequest().flush(page);
      fixture.detectChanges();

      expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
        'Conta excluída com sucesso.',
      );
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('consolidates and reopens entries using the consolidation tag', () => {
    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      createComponent();
      expectInitialPayableRequest().flush(page);
      fixture.detectChanges();

      const consolidateButton = Array.from(
        element().querySelectorAll<HTMLButtonElement>('.row-button'),
      ).find((button) => button.textContent?.trim() === 'Consolidar')!;
      consolidateButton.click();
      fixture.detectChanges();

      const consolidate = httpTesting.expectOne(
        (candidate) =>
          candidate.url === '/api/v1/payables/101/consolidate' && candidate.method === 'POST',
      );
      consolidate.flush({
        id: '101',
        status: 'consolidated',
        paymentDate: '2026-01-25',
        accountingEntryId: '990001',
      });
      fixture.detectChanges();
      expectInitialPayableRequest().flush(page);
      fixture.detectChanges();
      expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
        'Conta consolidada com sucesso.',
      );

      const reopenButton = Array.from(
        element().querySelectorAll<HTMLButtonElement>('.row-button'),
      ).find((button) => button.textContent?.trim() === 'Desconsolidar')!;
      reopenButton.click();
      fixture.detectChanges();

      const reopen = httpTesting.expectOne(
        (candidate) => candidate.url === '/api/v1/payables/102/reopen' && candidate.method === 'POST',
      );
      reopen.flush({ id: '102', status: 'pending', paymentDate: null, accountingEntryId: null });
      fixture.detectChanges();
      expectInitialPayableRequest().flush(page);
      fixture.detectChanges();
      expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
        'Conta foi desconsolidada com sucesso.',
      );
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('validates and creates installments from the root row', () => {
    createComponent();
    expectInitialPayableRequest().flush(page);
    fixture.detectChanges();

    const installmentsButton = Array.from(
      element().querySelectorAll<HTMLButtonElement>('.row-button'),
    ).find((button) => button.textContent?.trim() === 'Parcelas')!;
    installmentsButton.click();
    fixture.detectChanges();

    expect(element().querySelector('[data-modal="installments"] [role="dialog"]')).not.toBeNull();
    const count = element().querySelector<HTMLInputElement>('#finance-installments-count')!;
    count.value = '0';
    count.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    element().querySelector<HTMLFormElement>('form[aria-label="Criar parcelas"]')!.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();

    expect(element().querySelector('[data-form="installment-error"]')?.textContent).toContain(
      'Informe um número inteiro entre 1 e 60.',
    );
    httpTesting.expectNone((candidate) => candidate.url.includes('/installments'));

    count.value = '2';
    count.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    element().querySelector<HTMLFormElement>('form[aria-label="Criar parcelas"]')!.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();

    const request = httpTesting.expectOne(
      (candidate) =>
        candidate.url === '/api/v1/payables/101/installments' && candidate.method === 'POST',
    );
    expect(request.request.body).toEqual({ installments: 2 });
    request.flush({ parentId: '101', created: 2, totalInstallments: 4 });
    fixture.detectChanges();
    expectInitialPayableRequest().flush(page);
    fixture.detectChanges();

    expect(element().querySelector('[data-modal="installments"]')).toBeNull();
    expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
      'Parcelas criadas: 2. Total de parcelas: 4.',
    );
  });

  it('shows the legacy installment conflict messages', () => {
    createComponent();
    expectInitialPayableRequest().flush(page);
    fixture.detectChanges();

    const openDialog = () => {
      Array.from(element().querySelectorAll<HTMLButtonElement>('.row-button'))
        .find((button) => button.textContent?.trim() === 'Parcelas')!
        .click();
      fixture.detectChanges();
      const count = element().querySelector<HTMLInputElement>('#finance-installments-count')!;
      count.value = '1';
      count.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      element().querySelector<HTMLFormElement>('form[aria-label="Criar parcelas"]')!.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      );
      fixture.detectChanges();
      return httpTesting.expectOne(
        (candidate) =>
          candidate.url === '/api/v1/payables/101/installments' && candidate.method === 'POST',
      );
    };

    openDialog().flush(
      { error: 'FINANCE_INSTALLMENT_NOT_ROOT' },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();
    expect(element().querySelector('[data-form="installment-error"]')?.textContent).toContain(
      'Para criar novas parcelas, selecione a parcela nº 1 da conta a pagar!',
    );

    openDialog().flush(
      { error: 'FINANCE_INSTALLMENT_LOCKED' },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();
    expect(element().querySelector('[data-form="installment-error"]')?.textContent).toContain(
      'Essa operação não pode ser realizada, pois um ou mais parcelas foram consolidadas!',
    );
  });

  it('hides installments for rows that are not the group root', () => {
    createComponent();
    expectInitialPayableRequest().flush({
      ...page,
      items: [{ ...page.items[0], id: '103', parentId: '101' }],
    });
    fixture.detectChanges();

    const labels = Array.from(element().querySelectorAll('table .row-button')).map((button) =>
      button.textContent?.trim(),
    );
    expect(labels).toEqual(['Editar', 'Consolidar', 'Excluir']);
  });

  it('reports conflict when a delete is rejected for consolidated entries', () => {
    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      createComponent();
      expectInitialPayableRequest().flush(page);
      fixture.detectChanges();

      const deleteButton = Array.from(
        element().querySelectorAll<HTMLButtonElement>('.row-button'),
      ).find((button) => button.textContent?.trim() === 'Excluir')!;
      deleteButton.click();
      fixture.detectChanges();

      httpTesting
        .expectOne((candidate) => candidate.url === '/api/v1/payables/101')
        .flush({ error: 'FINANCE_ENTRY_CONSOLIDATED' }, { status: 409, statusText: 'Conflict' });
      fixture.detectChanges();

      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'Não é possível excluir essa despesa, pois ela está consolidada.',
      );
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('shows forbidden, error and retry states', () => {
    createComponent();
    expectInitialPayableRequest().flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(element().querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar contas a pagar',
    );

    createComponent();
    httpTesting
      .expectOne((candidate) => candidate.url === '/api/v1/payables')
      .flush({}, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();
    expect(element().querySelector('[data-state="error"]')?.textContent).toContain(
      'Não foi possível carregar as contas',
    );

    element().querySelector<HTMLButtonElement>('.secondary-button')!.click();
    fixture.detectChanges();
    httpTesting
      .expectOne((candidate) => candidate.url === '/api/v1/payables')
      .flush(page);
    fixture.detectChanges();
    expect(normalizedText()).toContain('Supplier One');
  });

  it('keeps the page usable when lookups fail', () => {
    createComponent(false);
    httpTesting
      .expectOne(lookupUrl())
      .flush({}, { status: 503, statusText: 'Service Unavailable' });
    expectInitialPayableRequest().flush(page);
    fixture.detectChanges();

    expect(normalizedText()).toContain('Supplier One');
  });

  it('renders receivables with client labels', () => {
    routeData.kind = 'receivable';
    createComponent();

    const request = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/receivables',
    );
    request.flush(page);
    fixture.detectChanges();

    const text = normalizedText();
    expect(text).toContain('Contas a receber');
    expect(text).toContain('Cliente');
    expect(text).not.toContain('Fornecedor');

    findButton('Nova conta')!.click();
    fixture.detectChanges();
    const parties = Array.from(
      element().querySelectorAll<HTMLOptionElement>('#finance-form-party option'),
    ).map((option) => option.textContent?.trim());
    expect(parties).toContain('Customer One');
    expect(parties).not.toContain('Supplier One');
  });

  it('formats iso dates without timezone shifts', () => {
    expect(formatIsoDate('2026-01-10')).toBe('10/01/2026');
    expect(formatIsoDate(null)).toBe('—');
    expect(formatIsoDate('invalid')).toBe('invalid');
  });
});
