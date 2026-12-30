import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { MACHINE_NAME_STORAGE_KEY, OperatorStatus } from './operator.models';
import { OperationsPageComponent } from './operations-page.component';

describe('OperationsPageComponent', () => {
  let fixture: ComponentFixture<OperationsPageComponent>;
  let httpTesting: HttpTestingController;
  const userSignal = signal<AuthenticatedUser | null>(null);

  function authenticatedWith(permissions: string[]): void {
    userSignal.set({
      id: 9,
      userName: 'operador',
      displayName: 'Operador',
      companyId: 1,
      roles: [],
      permissions,
    });
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function createPage(): void {
    fixture.destroy();
    fixture = TestBed.createComponent(OperationsPageComponent);
    fixture.detectChanges();
  }

  function flushStatus(status: OperatorStatus): void {
    const request = httpTesting.expectOne('/api/v1/pdv/operator/status');
    request.flush(status);
    fixture.detectChanges();
  }

  function pendingStatus() {
    return httpTesting.expectOne('/api/v1/pdv/operator/status');
  }

  const openStatus: OperatorStatus = {
    companyId: '1',
    userId: '9',
    funcId: '11',
    turn: {
      turnId: '100',
      number: 7,
      turnDate: '2026-12-30',
      openedAt: '2026-12-30 08:00:00',
      openedByUserId: '9',
    },
    cash: {
      cashId: '300',
      turnId: '100',
      pdvId: '10',
      funcId: '11',
      number: 2392,
      status: 1,
      openedAt: '2026-12-30 08:05:00',
      openingAmount: 105,
      salesTotal: 1250.4,
      suppliesTotal: 50,
      withdrawalsTotal: 20,
      balance: 1385.4,
    },
  };

  const closedStatus: OperatorStatus = {
    companyId: '1',
    userId: '9',
    funcId: '11',
    turn: null,
    cash: null,
  };

  beforeEach(async () => {
    userSignal.set(null);
    globalThis.localStorage?.removeItem(MACHINE_NAME_STORAGE_KEY);
    await TestBed.configureTestingModule({
      imports: [OperationsPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(OperationsPageComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpTesting.verify();
    globalThis.localStorage?.removeItem(MACHINE_NAME_STORAGE_KEY);
  });

  it('shows forbidden without calling the API when no operator tag is present', () => {
    expect(element().querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para operar o caixa',
    );
    httpTesting.expectNone('/api/v1/pdv/operator/status');
  });

  it('renders the open turn and cash status with the operator actions', () => {
    authenticatedWith([
      'TAG:2134',
      'TAG:2135',
      'TAG:2136',
      'TAG:2138',
      'TAG:2139',
      'TAG:2140',
      'TAG:2141',
    ]);
    createPage();
    flushStatus(openStatus);

    expect(element().querySelector('[data-turn-number]')?.textContent).toContain('Nº 7');
    expect(element().textContent).toContain('30/12/2026');
    expect(element().textContent).toContain('30/12/2026 08:00:00');
    expect(element().querySelector('[data-cash-number]')?.textContent).toContain('Nº 2392');
    expect(element().textContent).toContain('1.250,40');
    expect(element().querySelector('[data-card="balance"]')).toBeNull();
    expect(element().querySelector('[data-cash-balance]')).toBeNull();
    expect(element().textContent).not.toContain('Saldo inicial');
    expect(element().textContent).not.toContain('Saldo do caixa');

    const openTurn = element().querySelector<HTMLButtonElement>('[data-action="open-turn"]')!;
    expect(openTurn.disabled).toBe(true);
    const closeCash = element().querySelector<HTMLButtonElement>('[data-action="close-cash"]')!;
    expect(closeCash.disabled).toBe(false);
    const openCash = element().querySelector<HTMLButtonElement>('[data-action="open-cash"]')!;
    expect(openCash.disabled).toBe(true);
  });

  it('shows only the read-only note when the user can just consult', () => {
    authenticatedWith(['TAG:2134']);
    createPage();
    flushStatus(openStatus);

    expect(element().querySelector('[data-readonly-note]')?.textContent).toContain(
      'apenas consultar',
    );
    expect(element().querySelector('[data-action="open-turn"]')).toBeNull();
    expect(element().querySelector('[data-action="withdrawal"]')).toBeNull();
  });

  it('opens the turn and reloads the status', () => {
    authenticatedWith(['TAG:2135']);
    createPage();
    flushStatus(closedStatus);

    element().querySelector<HTMLButtonElement>('[data-action="open-turn"]')!.click();
    fixture.detectChanges();

    const openRequest = httpTesting.expectOne('/api/v1/pdv/turno/abrir');
    expect(openRequest.request.method).toBe('POST');
    openRequest.flush({
      turnId: '100',
      number: 7,
      turnDate: '2026-12-30',
      openedAt: '2026-12-30 08:00:00',
      openedByUserId: '9',
    });
    fixture.detectChanges();

    expect(element().querySelector('[data-action-message]')?.textContent).toContain(
      'Turno nº 7 aberto com sucesso.',
    );
    flushStatus(openStatus);
    expect(element().querySelector('[data-turn-number]')?.textContent).toContain('Nº 7');
  });

  it('opens the cash through the dialog and remembers the machine name', () => {
    authenticatedWith(['TAG:2138']);
    createPage();
    const withoutCash: OperatorStatus = { ...openStatus, cash: null };
    flushStatus(withoutCash);

    element().querySelector<HTMLButtonElement>('[data-action="open-cash"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('app-operation-dialog')).not.toBeNull();

    const input = element().querySelector<HTMLInputElement>('#operation-machine')!;
    input.value = 'CAIXA-01';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    element().querySelector('app-operation-dialog form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const request = httpTesting.expectOne('/api/v1/pdv/caixa/abrir');
    expect(request.request.body).toEqual({ machineName: 'CAIXA-01' });
    request.flush({
      cashId: '300',
      turnId: '100',
      pdvId: '10',
      funcId: '11',
      number: 2392,
      openingAmount: 105,
      openingSupply: 0,
    });
    fixture.detectChanges();

    expect(element().querySelector('[data-action-message]')?.textContent).toContain(
      'Caixa nº 2392 aberto com saldo inicial de 105,00.',
    );
    expect(globalThis.localStorage?.getItem(MACHINE_NAME_STORAGE_KEY)).toBe('CAIXA-01');
    flushStatus(openStatus);
  });

  it('closes the turn with observations', () => {
    authenticatedWith(['TAG:2136']);
    createPage();
    flushStatus(openStatus);

    element().querySelector<HTMLButtonElement>('[data-action="close-turn"]')!.click();
    fixture.detectChanges();

    const textarea = element().querySelector<HTMLTextAreaElement>('#operation-observations')!;
    textarea.value = 'Fechamento normal';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    element().querySelector('app-operation-dialog form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const request = httpTesting.expectOne('/api/v1/pdv/turno/fechar');
    expect(request.request.body).toEqual({ observations: 'Fechamento normal' });
    request.flush({ turnId: '100', number: 7 });
    fixture.detectChanges();

    expect(element().querySelector('[data-action-message]')?.textContent).toContain(
      'Turno nº 7 fechado com sucesso.',
    );
    flushStatus(closedStatus);
  });

  it('registers a withdrawal through the dialog', () => {
    authenticatedWith(['TAG:2134', 'TAG:2140']);
    createPage();
    flushStatus(openStatus);

    element().querySelector<HTMLButtonElement>('[data-action="withdrawal"]')!.click();
    fixture.detectChanges();

    const amount = element().querySelector<HTMLInputElement>('#operation-amount')!;
    amount.value = '20,00';
    amount.dispatchEvent(new Event('input'));
    const description = element().querySelector<HTMLInputElement>('#operation-description')!;
    description.value = 'Sangria para cofre';
    description.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    element().querySelector('app-operation-dialog form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const request = httpTesting.expectOne('/api/v1/pdv/caixa/sangria');
    expect(request.request.body).toEqual({
      amount: 20,
      description: 'Sangria para cofre',
      machineName: undefined,
    });
    request.flush({ movementId: '400', cashId: '300', type: 'withdrawal', amount: 20 });
    fixture.detectChanges();

    expect(element().querySelector('[data-action-message]')?.textContent).toContain(
      'Sangria de 20,00 registrada.',
    );
    flushStatus(openStatus);
  });

  it('maps API error codes to friendly messages', () => {
    authenticatedWith(['TAG:2136']);
    createPage();
    flushStatus(openStatus);

    element().querySelector<HTMLButtonElement>('[data-action="close-turn"]')!.click();
    fixture.detectChanges();
    element().querySelector('app-operation-dialog form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    httpTesting
      .expectOne('/api/v1/pdv/turno/fechar')
      .flush(
        { error: 'TURN_HAS_OPEN_CASH' },
        { status: 409, statusText: 'Conflict' },
      );
    fixture.detectChanges();

    expect(element().querySelector('[data-action-error]')?.textContent).toContain(
      'Feche o caixa aberto antes de fechar o turno.',
    );
    expect(element().querySelector('app-operation-dialog')).toBeNull();
  });

  it('shows the error state and retries loading the status', () => {
    authenticatedWith(['TAG:2134']);
    createPage();
    pendingStatus().flush(
      { error: 'PDV_STATUS_UNAVAILABLE' },
      { status: 503, statusText: 'Service Unavailable' },
    );
    fixture.detectChanges();

    expect(element().querySelector('[data-state="error"]')?.textContent).toContain(
      'Não foi possível carregar o status do operador.',
    );

    element().querySelector<HTMLButtonElement>('[data-state="error"] button')!.click();
    fixture.detectChanges();
    flushStatus(openStatus);
    expect(element().querySelector('[data-turn-number]')?.textContent).toContain('Nº 7');
  });

  it('opens the sale screen with F10', () => {
    authenticatedWith(['TAG:2134', 'TAG:2143']);
    createPage();
    flushStatus(openStatus);

    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    try {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F10' }));
      expect(navigate).toHaveBeenCalledWith('/sale');
    } finally {
      navigate.mockRestore();
    }
  });

  it('does not open the sale screen with F10 without sale permission', () => {
    authenticatedWith(['TAG:2134']);
    createPage();
    flushStatus(openStatus);

    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    try {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F10' }));
      fixture.detectChanges();
      expect(navigate).not.toHaveBeenCalled();
      expect(element().querySelector('[data-action-error]')?.textContent).toContain(
        'Sem permissão para abrir a venda.',
      );
    } finally {
      navigate.mockRestore();
    }
  });

  it('shows the settings link in the header only with the settings tag', () => {
    authenticatedWith(['TAG:2134']);
    createPage();
    flushStatus(openStatus);
    expect(element().querySelector('[data-action="open-settings"]')).toBeNull();

    authenticatedWith(['TAG:2134', 'TAG:1015']);
    createPage();
    flushStatus(openStatus);
    const link = element().querySelector<HTMLAnchorElement>('[data-action="open-settings"]');
    expect(link).not.toBeNull();
    expect(link!.getAttribute('href')).toBe('/settings');
  });

  it('offers the read-only settings screen when the operator only has the settings tag', () => {
    authenticatedWith(['TAG:1015']);
    createPage();

    expect(element().querySelector('[data-state="forbidden"]')).not.toBeNull();
    const link = element().querySelector<HTMLAnchorElement>('[data-action="open-settings"]');
    expect(link).not.toBeNull();
    expect(link!.textContent).toContain('Configurações');
    expect(link!.getAttribute('href')).toBe('/settings');
    httpTesting.expectNone('/api/v1/pdv/operator/status');
  });
});
