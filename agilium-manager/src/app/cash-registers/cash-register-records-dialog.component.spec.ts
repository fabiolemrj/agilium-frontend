import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import localePt from '@angular/common/locales/pt';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { CashRegisterRecordsDialogComponent } from './cash-register-records-dialog.component';

registerLocaleData(localePt);

describe('CashRegisterRecordsDialogComponent', () => {
  let fixture: ComponentFixture<CashRegisterRecordsDialogComponent>;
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

  function coinPage(items: unknown[]) {
    return { items, page: 1, pageSize: 50, totalCount: items.length };
  }

  const coins = [
    {
      id: '6001',
      currencyName: 'DINHEIRO',
      originalAmount: 300,
      correctedAmount: 305.5,
      correctionUserName: 'ana',
      correctedAt: '2026-12-27T18:00:00',
    },
    {
      id: '6002',
      currencyName: 'PIX',
      originalAmount: 250.75,
      correctedAmount: null,
      correctionUserName: null,
      correctedAt: null,
    },
  ];

  async function create(
    initialKind: 'sales' | 'movements' | 'coins' = 'sales',
    cashRegisterStatus: 'open' | 'closed' = 'closed',
  ): Promise<void> {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [CashRegisterRecordsDialogComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CashRegisterRecordsDialogComponent);
    fixture.componentRef.setInput('cashRegisterId', '9001');
    fixture.componentRef.setInput('cashRegisterLabel', 'Caixa 2392 — Ana');
    fixture.componentRef.setInput('initialKind', initialKind);
    fixture.componentRef.setInput('cashRegisterStatus', cashRegisterStatus);
    fixture.detectChanges();
  }

  afterEach(() => httpTesting.verify());

  it('loads the sales tab and renders the legacy columns', async () => {
    await create();

    httpTesting
      .expectOne('/api/v1/cash-registers/9001/sales?page=1&pageSize=50')
      .flush({
        items: [
          {
            id: '8001',
            number: 1,
            soldAt: '2026-12-27T09:15:00',
            amount: 100,
            additionAmount: 5,
            discountAmount: 0,
            totalAmount: 105,
            status: 'active',
            customerName: 'Cliente Um',
            customerDocument: '12345678901',
          },
        ],
        page: 1,
        pageSize: 50,
        totalCount: 1,
      });
    fixture.detectChanges();

    const text = (element().textContent ?? '').replace(/\s+/g, ' ');
    expect(text).toContain('Caixa 2392 — Ana');
    expect(text).toContain('27/12/2026 09:15');
    expect(text).toContain('Ativa');
    expect(text).toContain('Cliente Um');
    const cells = Array.from(element().querySelectorAll('[data-sale-row="8001"] td'));
    expect(cells[5].textContent?.replace(/\u00a0/g, ' ').trim()).toBe('R$ 105,00');
  });

  it('loads each sublist lazily once when switching tabs', async () => {
    await create();

    httpTesting
      .expectOne('/api/v1/cash-registers/9001/sales?page=1&pageSize=50')
      .flush({ items: [], page: 1, pageSize: 50, totalCount: 0 });
    fixture.detectChanges();
    expect(element().querySelector('[data-records-state="empty"]')?.textContent).toContain(
      'Nenhuma venda registrada neste caixa.',
    );

    element().querySelector<HTMLButtonElement>('[data-tab="movements"]')!.click();
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/cash-registers/9001/movements?page=1&pageSize=50')
      .flush({
        items: [
          {
            id: '7001',
            type: 'sangria',
            description: 'Retirada',
            amount: 100,
            status: 'active',
          },
        ],
        page: 1,
        pageSize: 50,
        totalCount: 1,
      });
    fixture.detectChanges();
    expect(element().querySelector('[data-panel="movements"]')?.textContent).toContain('Sangria');

    element().querySelector<HTMLButtonElement>('[data-tab="coins"]')!.click();
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/cash-registers/9001/coins?page=1&pageSize=50')
      .flush({
        items: [
          {
            id: '6001',
            currencyName: 'DINHEIRO',
            originalAmount: 300,
            correctedAmount: 305.5,
            correctionUserName: 'ana',
            correctedAt: '2026-12-27T18:00:00',
          },
        ],
        page: 1,
        pageSize: 50,
        totalCount: 1,
      });
    fixture.detectChanges();
    expect(element().querySelector('[data-panel="coins"]')?.textContent).toContain('DINHEIRO');

    element().querySelector<HTMLButtonElement>('[data-tab="movements"]')!.click();
    fixture.detectChanges();
    httpTesting.expectNone((candidate) => candidate.url.includes('/movements'));
  });

  it('paginates the active sublist', async () => {
    await create('movements');

    httpTesting
      .expectOne('/api/v1/cash-registers/9001/movements?page=1&pageSize=50')
      .flush({ items: [], page: 1, pageSize: 50, totalCount: 120 });
    fixture.detectChanges();

    const next = element().querySelector<HTMLButtonElement>('[data-records-action="next"]')!;
    expect(next.disabled).toBe(false);
    next.click();
    fixture.detectChanges();

    httpTesting
      .expectOne('/api/v1/cash-registers/9001/movements?page=2&pageSize=50')
      .flush({ items: [], page: 2, pageSize: 50, totalCount: 120 });
  });

  it('explains the empty sublists of an open cash register', async () => {
    await create('movements', 'open');

    httpTesting
      .expectOne('/api/v1/cash-registers/9001/movements?page=1&pageSize=50')
      .flush({ items: [], page: 1, pageSize: 50, totalCount: 0 });
    fixture.detectChanges();
    expect(element().querySelector('[data-records-state="empty"]')?.textContent).toContain(
      'Nenhuma sangria ou suprimento registrado neste caixa.',
    );

    element().querySelector<HTMLButtonElement>('[data-tab="coins"]')!.click();
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/cash-registers/9001/coins?page=1&pageSize=50')
      .flush({ items: [], page: 1, pageSize: 50, totalCount: 0 });
    fixture.detectChanges();
    expect(element().querySelector('[data-records-state="empty"]')?.textContent).toContain(
      'As moedas do caixa são geradas no fechamento. Este caixa está aberto, então ainda não há moedas registradas.',
    );
  });

  it('explains the empty coin list of a closed cash register', async () => {
    await create('coins', 'closed');

    httpTesting
      .expectOne('/api/v1/cash-registers/9001/coins?page=1&pageSize=50')
      .flush({ items: [], page: 1, pageSize: 50, totalCount: 0 });
    fixture.detectChanges();

    expect(element().querySelector('[data-records-state="empty"]')?.textContent).toContain(
      'Nenhuma moeda registrada no fechamento deste caixa.',
    );
  });

  it('shows the forbidden state on a denied sublist', async () => {
    await create('coins');

    httpTesting
      .expectOne('/api/v1/cash-registers/9001/coins?page=1&pageSize=50')
      .flush({ error: 'forbidden' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(element().querySelector('[data-records-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar os registros do caixa.',
    );
  });

  it('hides the coin correction action without the legacy tag and shows a dash for uncorrected coins', async () => {
    await create('coins');
    httpTesting.expectOne('/api/v1/cash-registers/9001/coins?page=1&pageSize=50').flush(coinPage(coins));
    fixture.detectChanges();

    expect(element().querySelector('[data-action="correct-coin"]')).toBeNull();
    const correctedCells = Array.from(
      element().querySelectorAll('[data-coin-row] td:nth-child(3)'),
    ).map((cell) => cell.textContent?.replace(/\u00a0/g, ' ').trim());
    expect(correctedCells).toEqual(['R$ 305,50', '—']);
  });

  it('corrects the selected coin and refreshes the row', async () => {
    await create('coins');
    httpTesting.expectOne('/api/v1/cash-registers/9001/coins?page=1&pageSize=50').flush(coinPage(coins));
    authenticatedWith(['TAG:1011', 'TAG:2158']);
    fixture.detectChanges();

    const button = element().querySelector<HTMLButtonElement>('[data-action="correct-coin"]')!;
    expect(button.disabled).toBe(true);

    element().querySelector<HTMLTableRowElement>('[data-coin-row="6002"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-coin-row="6002"]')?.getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(button.disabled).toBe(false);

    button.click();
    fixture.detectChanges();
    const dialog = element().querySelector('[aria-label="Correção de fechamento de moeda"]')!;
    expect(dialog).not.toBeNull();

    const amount = element().querySelector<HTMLInputElement>('#coin-correction-amount')!;
    expect(amount.value).toBe('');
    amount.value = '250,76';
    amount.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    dialog.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    const request = httpTesting.expectOne(
      '/api/v1/cash-registers/9001/coins/6002/correction',
    );
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ correctedAmount: 250.76 });
    request.flush({
      ...coins[1],
      correctedAmount: 250.76,
      correctionUserName: 'tester',
      correctedAt: '2026-12-28T10:30:00',
    });
    fixture.detectChanges();

    expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
      'Correção de moeda realizada com sucesso.',
    );
    expect(element().querySelector('[aria-label="Correção de fechamento de moeda"]')).toBeNull();
    const cells = Array.from(element().querySelectorAll('[data-coin-row="6002"] td'));
    expect(cells[2].textContent?.replace(/\u00a0/g, ' ').trim()).toBe('R$ 250,76');
    expect(cells[3].textContent?.trim()).toBe('tester');
    expect(cells[4].textContent?.trim()).toBe('28/12/2026 10:30');
  });

  it('clears the coin selection when switching tabs', async () => {
    await create('coins');
    httpTesting.expectOne('/api/v1/cash-registers/9001/coins?page=1&pageSize=50').flush(coinPage(coins));
    authenticatedWith(['TAG:1011', 'TAG:2158']);
    fixture.detectChanges();

    element().querySelector<HTMLTableRowElement>('[data-coin-row="6001"]')!.click();
    fixture.detectChanges();
    expect(
      element().querySelector<HTMLButtonElement>('[data-action="correct-coin"]')!.disabled,
    ).toBe(false);

    element().querySelector<HTMLButtonElement>('[data-tab="sales"]')!.click();
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/cash-registers/9001/sales?page=1&pageSize=50')
      .flush({ items: [], page: 1, pageSize: 50, totalCount: 0 });
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-tab="coins"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-coin-row="6001"]')?.getAttribute('aria-selected')).toBe(
      'false',
    );
    expect(
      element().querySelector<HTMLButtonElement>('[data-action="correct-coin"]')!.disabled,
    ).toBe(true);
  });
});
