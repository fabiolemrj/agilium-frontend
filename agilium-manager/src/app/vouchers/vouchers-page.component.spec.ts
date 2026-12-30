import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { VouchersPageComponent } from './vouchers-page.component';

describe('VouchersPageComponent', () => {
  let fixture: ComponentFixture<VouchersPageComponent>;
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

  function vouchersPage(items: unknown[], totalCount = items.length) {
    return { items, page: 1, pageSize: 20, totalCount };
  }

  function flushClientOptions(): void {
    httpTesting
      .expectOne((request) => request.url === '/api/v1/vouchers/client-options')
      .flush([
        { clientId: '11', name: 'Maria Aparecida' },
        { clientId: '12', name: 'João da Silva' },
      ]);
    fixture.detectChanges();
  }

  function setSelect(selector: string, value: string): void {
    const select = element().querySelector<HTMLSelectElement>(selector)!;
    select.value = value;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  function setDate(selector: string, value: string): void {
    const input = element().querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  const active = {
    voucherId: '601',
    code: '000001',
    occurredAt: '2026-12-20T10:30:00',
    clientId: '11',
    clientName: 'Maria Aparecida',
    type: 3,
    value: 10,
    status: 1,
    barcode: '2612270001',
  };

  const exchange = {
    ...active,
    voucherId: '602',
    code: '000002',
    clientName: 'João da Silva',
    type: 1,
    value: 21.5,
    barcode: '2612270002',
  };

  const used = {
    ...active,
    voucherId: '603',
    code: '000003',
    clientName: null,
    clientId: null,
    value: 5,
    status: 2,
    barcode: '2612270003',
  };

  const cancelled = {
    ...active,
    voucherId: '604',
    code: '000004',
    type: 2,
    value: 0,
    status: 0,
    barcode: '2612270004',
  };

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [VouchersPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(VouchersPageComponent);
    httpTesting = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('shows loading and then the explicit empty state', () => {
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/vouchers?page=1&pageSize=20').flush({
      items: [],
      page: 1,
      pageSize: 20,
      totalCount: 0,
    });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="empty"]')?.textContent).toContain(
      'Nenhum vale encontrado',
    );
  });

  it('renders the legacy columns, status colors and pagination without mutation controls', () => {
    httpTesting
      .expectOne('/api/v1/vouchers?page=1&pageSize=20')
      .flush(vouchersPage([active, used, exchange, cancelled], 21));
    fixture.detectChanges();

    const text = (element().textContent ?? '').replace(/\u00a0/g, ' ');
    expect(text).toContain('000001');
    expect(text).toContain('20/12/2026 10:30');
    expect(text).toContain('Maria Aparecida');
    expect(text).toContain('Vale Promocional');
    expect(text).toContain('R$ 10,00');
    expect(text).toContain('Ativo');
    expect(text).toContain('Utilizado');
    expect(text).toContain('Cancelado');
    expect(text).toContain('Vale Troca');
    expect(text).toContain('Vale Presente');
    expect(text).toContain('2612270001');
    expect(element().querySelector('[data-voucher-status="1"]')?.classList).toContain(
      'voucher-status-active',
    );
    expect(element().querySelector('[data-voucher-status="2"]')?.classList).toContain(
      'voucher-status-used',
    );
    expect(element().querySelector('[data-voucher-status="0"]')?.classList).toContain(
      'voucher-status-cancelled',
    );

    expect(text).not.toContain('Novo vale');
    expect(element().querySelector('[data-edit-voucher]')).toBeNull();
    expect(element().querySelector('[data-cancel-voucher]')).toBeNull();
    expect(element().querySelector('[data-print-voucher]')).toBeNull();
    expect(element().querySelector('.readonly-badge')).not.toBeNull();

    element().querySelector<HTMLButtonElement>('[aria-label="Próxima página"]')!.click();
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/vouchers?page=2&pageSize=20').flush({
      items: [],
      page: 2,
      pageSize: 20,
      totalCount: 21,
    });
    fixture.detectChanges();
    expect(element().querySelector('[data-state="empty"]')).not.toBeNull();
  });

  it('sends status and period filters and blocks inverted dates', () => {
    httpTesting
      .expectOne('/api/v1/vouchers?page=1&pageSize=20')
      .flush(vouchersPage([active, used]));
    fixture.detectChanges();

    setSelect('#voucher-status-filter', '2');
    httpTesting
      .expectOne('/api/v1/vouchers?page=1&pageSize=20&status=2')
      .flush(vouchersPage([used]));
    fixture.detectChanges();

    setDate('#voucher-date-from', '2026-12-22');
    httpTesting
      .expectOne('/api/v1/vouchers?page=1&pageSize=20&status=2&dateFrom=2026-12-22')
      .flush(vouchersPage([used]));
    fixture.detectChanges();

    setDate('#voucher-date-to', '2026-12-01');
    httpTesting.expectNone((request) => request.url === '/api/v1/vouchers');
    fixture.detectChanges();
    expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
      'A data final deve ser maior ou igual à data inicial',
    );
    expect(element().querySelector('[data-voucher-row="603"]')).not.toBeNull();

    setDate('#voucher-date-to', '2026-12-31');
    httpTesting
      .expectOne(
        '/api/v1/vouchers?page=1&pageSize=20&status=2&dateFrom=2026-12-22&dateTo=2026-12-31',
      )
      .flush(vouchersPage([used]));
    fixture.detectChanges();
    expect(element().querySelector('[data-action="error"]')).toBeNull();
  });

  it('shows tags-gated row actions only for active non-exchange vouchers', () => {
    authenticatedWith(['TAG:2199', 'TAG:2202', 'TAG:2200', 'TAG:2204']);
    httpTesting
      .expectOne('/api/v1/vouchers?page=1&pageSize=20')
      .flush(vouchersPage([active, exchange, used, cancelled]));
    fixture.detectChanges();

    expect(element().querySelector('[data-action="new-voucher"]')).not.toBeNull();
    expect(element().querySelector('[data-edit-voucher="601"]')).not.toBeNull();
    expect(element().querySelector('[data-cancel-voucher="601"]')).not.toBeNull();
    expect(element().querySelector('[data-print-voucher="601"]')).not.toBeNull();

    expect(element().querySelector('[data-edit-voucher="602"]')).toBeNull();
    expect(element().querySelector('[data-cancel-voucher="602"]')).not.toBeNull();
    expect(element().querySelector('[data-print-voucher="602"]')).not.toBeNull();

    expect(element().querySelector('[data-edit-voucher="603"]')).toBeNull();
    expect(element().querySelector('[data-cancel-voucher="603"]')).toBeNull();
    expect(element().querySelector('[data-print-voucher="603"]')).toBeNull();

    expect(element().querySelector('[data-edit-voucher="604"]')).toBeNull();
    expect(element().querySelector('[data-cancel-voucher="604"]')).toBeNull();
    expect(element().querySelector('[data-print-voucher="604"]')).toBeNull();
  });

  it('opens the create dialog with the client options request', () => {
    authenticatedWith(['TAG:2199']);
    httpTesting.expectOne('/api/v1/vouchers?page=1&pageSize=20').flush(vouchersPage([active]));
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-action="new-voucher"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-modal="backdrop"]')).not.toBeNull();
    expect(element().textContent).toContain('Novo vale');

    flushClientOptions();

    element().querySelector<HTMLButtonElement>('.modal-close')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-modal="backdrop"]')).toBeNull();
  });

  it('opens the edit dialog and loads the voucher detail', () => {
    authenticatedWith(['TAG:2202', 'TAG:2200', 'TAG:2204']);
    httpTesting.expectOne('/api/v1/vouchers?page=1&pageSize=20').flush(vouchersPage([active]));
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-edit-voucher="601"]')!.click();
    fixture.detectChanges();
    expect(element().textContent).toContain('Editar vale');

    flushClientOptions();
    httpTesting.expectOne('/api/v1/vouchers/601').flush(active);
    fixture.detectChanges();

    expect(element().querySelector<HTMLInputElement>('#voucher-form-code')?.value).toBe('000001');
    expect(element().querySelector<HTMLInputElement>('#voucher-form-value')?.value).toBe('10');
    expect(element().querySelector<HTMLSelectElement>('#voucher-form-client')?.value).toBe('11');
  });

  it('cancels an active voucher after confirmation and maps used conflicts', () => {
    authenticatedWith(['TAG:2200']);
    httpTesting
      .expectOne('/api/v1/vouchers?page=1&pageSize=20')
      .flush(vouchersPage([active]));
    fixture.detectChanges();

    const originalConfirm = window.confirm;
    let confirmAnswer = false;
    window.confirm = () => confirmAnswer;
    try {
      element().querySelector<HTMLButtonElement>('[data-cancel-voucher="601"]')!.click();
      httpTesting.expectNone('/api/v1/vouchers/601/cancel');

      confirmAnswer = true;
      element().querySelector<HTMLButtonElement>('[data-cancel-voucher="601"]')!.click();
      fixture.detectChanges();
      const conflict = httpTesting.expectOne('/api/v1/vouchers/601/cancel');
      expect(conflict.request.method).toBe('POST');
      conflict.flush(
        { error: 'VOUCHER_ALREADY_USED' },
        { status: 409, statusText: 'Conflict' },
      );
      fixture.detectChanges();
      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'O Vale nº 000001 já foi utilizado e não pode ser cancelado.',
      );

      element().querySelector<HTMLButtonElement>('[data-cancel-voucher="601"]')!.click();
      const cancelRequest = httpTesting.expectOne('/api/v1/vouchers/601/cancel');
      cancelRequest.flush({ id: '601', code: '000001', barcode: '2612270001' });
      fixture.detectChanges();
      expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
        'Vale cancelado com sucesso.',
      );
      httpTesting
        .expectOne('/api/v1/vouchers?page=1&pageSize=20')
        .flush(vouchersPage([{ ...active, status: 0 }]));
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('opens the coupon dialog from the print action', () => {
    authenticatedWith(['TAG:2204']);
    httpTesting.expectOne('/api/v1/vouchers?page=1&pageSize=20').flush(vouchersPage([active]));
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-print-voucher="601"]')!.click();
    fixture.detectChanges();

    expect(element().querySelector('[data-coupon="loading"]')).not.toBeNull();
    httpTesting.expectOne('/api/v1/vouchers/601/coupon').flush({
      voucherId: '601',
      code: '000001',
      type: 3,
      status: 1,
      value: 10,
      barcode: '2612270001',
      occurredAt: '2026-12-20T10:30:00',
      clientName: 'Maria Aparecida',
      clientDocument: '11122233344',
      companyName: 'Empresa Teste',
      companyDocument: '12345678000199',
    });
    fixture.detectChanges();

    expect(element().querySelector('[data-coupon-field="code"]')?.textContent).toContain('000001');
    expect(element().querySelector('[data-coupon-field="barcode"]')?.textContent).toContain(
      '2612270001',
    );

    element().querySelector<HTMLButtonElement>('.modal-close')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-coupon-field="code"]')).toBeNull();
  });
});
