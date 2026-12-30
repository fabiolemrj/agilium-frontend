import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import localePt from '@angular/common/locales/pt';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { CashRegistersPageComponent } from './cash-registers-page.component';

registerLocaleData(localePt);

describe('CashRegistersPageComponent', () => {
  let fixture: ComponentFixture<CashRegistersPageComponent>;
  let httpTesting: HttpTestingController;

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  const register = {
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
  };
  const listUrl = '/api/v1/cash-registers?page=1&pageSize=20';

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CashRegistersPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: signal<AuthenticatedUser | null>(null) } },
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CashRegistersPageComponent);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('shows loading and then the explicit empty state', () => {
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();

    httpTesting.expectOne(listUrl).flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="empty"]')?.textContent).toContain(
      'Nenhum caixa encontrado',
    );
  });

  it('renders the cash registers with the legacy columns', () => {
    httpTesting
      .expectOne(listUrl)
      .flush({ items: [register], page: 1, pageSize: 20, totalCount: 1 });
    fixture.detectChanges();

    const text = (element().textContent ?? '').replace(/\s+/g, ' ');
    expect(text).toContain('2392');
    expect(text).toContain('Ana');
    expect(text).toContain('Aberto');
    expect(text).toContain('27/12/2026 08:00');
    expect(text).toContain('PDV 01');
    expect(text).toContain('12');
    const headers = Array.from(element().querySelectorAll('table thead th')).map((th) =>
      th.textContent?.trim(),
    );
    expect(headers).toEqual([
      'Nº Caixa',
      'Funcionário',
      'Situação',
      'Data Abertura',
      'Valor Abertura',
      'Data Fechamento',
      'Valor Fechamento',
      'Turno',
      'Ponto de Venda',
      'Ações',
    ]);
    const cells = Array.from(element().querySelectorAll('table tbody tr:first-child td'));
    expect(cells[6].textContent?.replace(/\u00a0/g, ' ').trim()).toBe('R$ 550,75');
    expect(element().querySelector('[data-cash-records="9001"]')).not.toBeNull();
  });

  it('applies the status filter and search box resetting pagination', () => {
    httpTesting
      .expectOne(listUrl)
      .flush({ items: [register], page: 1, pageSize: 20, totalCount: 1 });
    fixture.detectChanges();

    const status = element().querySelector<HTMLSelectElement>('#cash-status-filter')!;
    status.value = 'closed';
    status.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const statusRequest = httpTesting.expectOne(
      (candidate) =>
        candidate.url === '/api/v1/cash-registers' && candidate.params.get('status') === 'closed',
    );
    expect(statusRequest.request.params.get('page')).toBe('1');
    statusRequest.flush({ items: [register], page: 1, pageSize: 20, totalCount: 1 });
    fixture.detectChanges();

    const input = element().querySelector<HTMLInputElement>('#cash-search')!;
    input.value = 'bru';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    element().querySelector<HTMLFormElement>('form[role="search"]')!.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();

    const searchRequest = httpTesting.expectOne(
      (candidate) =>
        candidate.url === '/api/v1/cash-registers'
        && candidate.params.get('search') === 'bru'
        && candidate.params.get('status') === 'closed',
    );
    searchRequest.flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
  });

  it('opens the records dialog with the sales tab for closed cash registers', () => {
    httpTesting
      .expectOne(listUrl)
      .flush({ items: [{ ...register, status: 'closed', closedAt: '2026-12-27T18:00:00' }], page: 1, pageSize: 20, totalCount: 1 });
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-cash-records="9001"]')!.click();
    fixture.detectChanges();

    expect(element().querySelector('[data-modal="backdrop"] [role="dialog"]')).not.toBeNull();
    expect(element().querySelector('[data-cash-records]')).not.toBeNull();
    expect(element().querySelector('#cash-records-title')?.textContent).toContain(
      'Vendas, movimentações e moedas do caixa',
    );
    httpTesting
      .expectOne('/api/v1/cash-registers/9001/sales?page=1&pageSize=50')
      .flush({ items: [], page: 1, pageSize: 50, totalCount: 0 });
    fixture.detectChanges();
  });

  it('opens the records dialog on movements and passes the open status to it', () => {
    httpTesting
      .expectOne(listUrl)
      .flush({ items: [register], page: 1, pageSize: 20, totalCount: 1 });
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-cash-records="9001"]')!.click();
    fixture.detectChanges();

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
      'Este caixa está aberto',
    );
  });

  it('shows the forbidden state when the list request is denied', () => {
    httpTesting
      .expectOne(listUrl)
      .flush({ error: 'forbidden' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar caixas.',
    );
  });
});
