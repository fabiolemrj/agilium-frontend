import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { ShiftsPageComponent } from './shifts-page.component';

describe('ShiftsPageComponent', () => {
  let fixture: ComponentFixture<ShiftsPageComponent>;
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

  const shift = {
    id: '9101',
    number: 12,
    date: '2026-12-27',
    openedAt: '2026-12-27T07:00:00',
    closedAt: null,
    companyName: 'Empresa Teste',
    openedBy: 'ana',
    closedBy: null,
    notes: null,
  };
  const listUrl = '/api/v1/shifts?page=1&pageSize=20';

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [ShiftsPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ShiftsPageComponent);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('shows loading and then the explicit empty state', () => {
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();

    httpTesting.expectOne(listUrl).flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="empty"]')?.textContent).toContain(
      'Nenhum turno encontrado',
    );
  });

  it('renders the shifts with the legacy columns', () => {
    httpTesting
      .expectOne(listUrl)
      .flush({ items: [shift], page: 1, pageSize: 20, totalCount: 1 });
    fixture.detectChanges();

    const headers = Array.from(element().querySelectorAll('table thead th')).map((th) =>
      th.textContent?.trim(),
    );
    expect(headers).toEqual([
      'Data do Turno',
      'Nº do Turno',
      'Abertura',
      'Fechamento',
      'Empresa',
      'Usuário de Abertura',
      'Usuário de Fechamento',
      'Observações do Fechamento',
    ]);
    const cells = Array.from(element().querySelectorAll('[data-shift-row="9101"] td'));
    expect(cells[0].textContent?.trim()).toBe('27/12/2026');
    expect(cells[1].textContent?.trim()).toBe('12');
    expect(cells[2].textContent?.trim()).toBe('27/12/2026 07:00');
    expect(cells[3].textContent?.trim()).toBe('—');
    expect(cells[4].textContent?.trim()).toBe('Empresa Teste');
    expect(cells[5].textContent?.trim()).toBe('ana');
  });

  it('applies the date range filter and the search box', () => {
    httpTesting
      .expectOne(listUrl)
      .flush({ items: [shift], page: 1, pageSize: 20, totalCount: 1 });
    fixture.detectChanges();

    const from = element().querySelector<HTMLInputElement>('#shift-date-from')!;
    from.value = '2026-12-01';
    from.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    httpTesting
      .expectOne(
        (candidate) =>
          candidate.url === '/api/v1/shifts'
          && candidate.params.get('dateFrom') === '2026-12-01'
          && candidate.params.get('page') === '1',
      )
      .flush({ items: [shift], page: 1, pageSize: 20, totalCount: 1 });
    fixture.detectChanges();

    const input = element().querySelector<HTMLInputElement>('#shift-search')!;
    input.value = 'manual';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    element().querySelector<HTMLFormElement>('form[role="search"]')!.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();
    httpTesting
      .expectOne(
        (candidate) =>
          candidate.url === '/api/v1/shifts' && candidate.params.get('search') === 'manual',
      )
      .flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="empty"]')).not.toBeNull();
  });

  it('shows the forbidden and error states', () => {
    httpTesting
      .expectOne(listUrl)
      .flush({ error: 'forbidden' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(element().querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar turnos.',
    );

    fixture.destroy();
    fixture = TestBed.createComponent(ShiftsPageComponent);
    fixture.detectChanges();
    httpTesting
      .expectOne(listUrl)
      .flush({ error: 'boom' }, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();
    expect(element().querySelector('[data-state="error"]')?.textContent).toContain(
      'Não foi possível carregar os turnos',
    );
  });

  it('hides the shift write actions without permissions', () => {
    authenticatedWith(['TAG:1011']);
    httpTesting
      .expectOne(listUrl)
      .flush({ items: [shift], page: 1, pageSize: 20, totalCount: 1 });
    fixture.detectChanges();

    expect(element().querySelector('[data-action="open-shift"]')).toBeNull();
    expect(element().querySelector('[data-close-shift]')).toBeNull();
    expect(element().querySelector('.readonly-badge')?.textContent).toContain('Somente leitura');
  });

  it('opens a shift and reloads the page', () => {
    authenticatedWith(['TAG:1011', 'TAG:2135']);
    httpTesting
      .expectOne(listUrl)
      .flush({
        items: [{ ...shift, id: '9102', number: 11, closedAt: '2026-12-26T19:00:00' }],
        page: 1,
        pageSize: 20,
        totalCount: 1,
      });
    fixture.detectChanges();

    const button = element().querySelector<HTMLButtonElement>('[data-action="open-shift"]')!;
    expect(button.disabled).toBe(false);
    button.click();
    fixture.detectChanges();

    httpTesting.expectOne('/api/v1/shifts/open').flush({ id: '9200', number: 13 });
    fixture.detectChanges();
    httpTesting
      .expectOne(listUrl)
      .flush({ items: [shift], page: 1, pageSize: 20, totalCount: 1 });
    fixture.detectChanges();

    expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
      'Turno nº 13 aberto com sucesso!',
    );
  });

  it('disables the open action when a shift is already open and reports the conflict', () => {
    authenticatedWith(['TAG:1011', 'TAG:2135']);
    httpTesting
      .expectOne(listUrl)
      .flush({ items: [shift], page: 1, pageSize: 20, totalCount: 1 });
    fixture.detectChanges();

    const button = element().querySelector<HTMLButtonElement>('[data-action="open-shift"]')!;
    expect(button.disabled).toBe(true);

    fixture.destroy();
    fixture = TestBed.createComponent(ShiftsPageComponent);
    fixture.detectChanges();
    httpTesting
      .expectOne(listUrl)
      .flush({ items: [shift], page: 1, pageSize: 20, totalCount: 1 });
    fixture.detectChanges();
    const conflictButton = element().querySelector<HTMLButtonElement>('[data-action="open-shift"]')!;
    conflictButton.disabled = false;
    conflictButton.click();
    httpTesting
      .expectOne('/api/v1/shifts/open')
      .flush({ error: 'SHIFT_ALREADY_OPEN' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();

    expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
      'Já existe um turno aberto para a empresa.',
    );
  });

  it('closes the open shift through the confirmation dialog', () => {
    authenticatedWith(['TAG:1011', 'TAG:2136']);
    httpTesting
      .expectOne(listUrl)
      .flush({ items: [shift], page: 1, pageSize: 20, totalCount: 1 });
    fixture.detectChanges();

    const headers = Array.from(element().querySelectorAll('table thead th')).map((th) =>
      th.textContent?.trim(),
    );
    expect(headers.at(-1)).toBe('Ações');

    element().querySelector<HTMLButtonElement>('[data-close-shift="9101"]')!.click();
    fixture.detectChanges();

    const dialog = element().querySelector('[data-shift-summary]')!;
    expect(dialog.textContent).toContain('Empresa Teste');
    expect(dialog.textContent).toContain('12');
    expect(dialog.textContent).toContain('27/12/2026 07:00');

    const observations = element().querySelector<HTMLTextAreaElement>('#shift-close-observations')!;
    observations.value = 'Fechamento manual';
    observations.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    element().querySelector<HTMLFormElement>('form[aria-label="Fechamento de turno"]')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    const request = httpTesting.expectOne('/api/v1/shifts/9101/close');
    expect(request.request.body).toEqual({ observations: 'Fechamento manual' });
    request.flush({ id: '9101', number: 12 });
    fixture.detectChanges();
    httpTesting
      .expectOne(listUrl)
      .flush({
        items: [{ ...shift, closedAt: '2026-12-27T19:00:00', closedBy: 'tester' }],
        page: 1,
        pageSize: 20,
        totalCount: 1,
      });
    fixture.detectChanges();

    expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
      'Turno fechado com sucesso!',
    );
    expect(element().querySelector('[data-shift-summary]')).toBeNull();
  });

  it('keeps the dialog open and shows the error when the shift has an open cash register', () => {
    authenticatedWith(['TAG:1011', 'TAG:2136']);
    httpTesting
      .expectOne(listUrl)
      .flush({ items: [shift], page: 1, pageSize: 20, totalCount: 1 });
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-close-shift="9101"]')!.click();
    fixture.detectChanges();
    element().querySelector<HTMLFormElement>('form[aria-label="Fechamento de turno"]')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    httpTesting
      .expectOne('/api/v1/shifts/9101/close')
      .flush({ error: 'SHIFT_HAS_OPEN_CASH' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();

    expect(element().querySelector('[data-shift-summary]')).not.toBeNull();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Não é possível fechar o turno: existe caixa aberto neste turno.',
    );
  });
});
