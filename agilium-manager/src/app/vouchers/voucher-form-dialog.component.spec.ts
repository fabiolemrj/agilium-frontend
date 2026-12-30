import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { VoucherFormDialogComponent } from './voucher-form-dialog.component';

describe('VoucherFormDialogComponent', () => {
  let fixture: ComponentFixture<VoucherFormDialogComponent>;
  let httpTesting: HttpTestingController;
  let saved: boolean | undefined;
  let cancelled: boolean;

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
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

  function setInput(selector: string, value: string): void {
    const input = element().querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function setSelect(selector: string, value: string): void {
    const select = element().querySelector<HTMLSelectElement>(selector)!;
    select.value = value;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  function submit(): void {
    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  const detail = {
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

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VoucherFormDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    saved = undefined;
    cancelled = false;
    fixture = TestBed.createComponent(VoucherFormDialogComponent);
    fixture.componentInstance.saved.subscribe((value) => (saved = value));
    fixture.componentInstance.cancelled.subscribe(() => (cancelled = true));
  });

  afterEach(() => httpTesting.verify());

  it('validates and creates a voucher with the legacy defaults', () => {
    fixture.detectChanges();
    expect(element().querySelector('[data-form="loading"]')).not.toBeNull();
    flushClientOptions();

    expect(element().textContent).toContain('Novo vale');
    expect(element().querySelector<HTMLSelectElement>('#voucher-form-type')?.value).toBe('3');

    setInput('#voucher-form-code', 'abc');
    setInput('#voucher-form-value', '-1');
    submit();
    httpTesting.expectNone((request) => request.method === 'POST');
    expect(element().querySelector('[data-field-error="code"]')?.textContent).toContain(
      '1 a 6 dígitos',
    );
    expect(element().querySelector('[data-field-error="value"]')?.textContent).toContain(
      'maior ou igual a zero',
    );

    setInput('#voucher-form-code', '77');
    setInput('#voucher-form-value', '12.345');
    setSelect('#voucher-form-type', '2');
    setSelect('#voucher-form-client', '11');
    submit();

    const created = httpTesting.expectOne('/api/v1/vouchers');
    expect(created.request.method).toBe('POST');
    expect(created.request.body).toEqual({
      clientId: '11',
      code: '77',
      type: 2,
      value: 12.35,
    });
    created.flush({ id: '605', code: '000077', barcode: '2612300001' });
    expect(saved).toBe(true);
  });

  it('sends null code and client when left blank', () => {
    fixture.detectChanges();
    flushClientOptions();

    submit();
    const created = httpTesting.expectOne('/api/v1/vouchers');
    expect(created.request.body).toEqual({
      clientId: null,
      code: null,
      type: 3,
      value: 0,
    });
    created.flush({ id: '605', code: '000005', barcode: '2612300001' });
  });

  it('loads the detail, locks the type and saves changes with PUT', () => {
    fixture.componentRef.setInput('voucherId', '601');
    fixture.detectChanges();
    flushClientOptions();
    httpTesting.expectOne('/api/v1/vouchers/601').flush(detail);
    fixture.detectChanges();

    expect(element().textContent).toContain('Editar vale');
    expect(element().querySelector<HTMLInputElement>('#voucher-form-code')?.value).toBe('000001');
    expect(element().querySelector<HTMLInputElement>('#voucher-form-value')?.value).toBe('10');
    expect(element().querySelector<HTMLSelectElement>('#voucher-form-client')?.value).toBe('11');
    expect(element().querySelector<HTMLSelectElement>('#voucher-form-type')?.value).toBe('3');
    expect(element().querySelector<HTMLSelectElement>('#voucher-form-type')?.disabled).toBe(true);
    expect(element().querySelector<HTMLInputElement>('#voucher-form-status')?.value).toBe('Ativo');

    setInput('#voucher-form-code', '000099');
    setInput('#voucher-form-value', '15.5');
    setSelect('#voucher-form-client', '12');
    submit();

    const updated = httpTesting.expectOne('/api/v1/vouchers/601');
    expect(updated.request.method).toBe('PUT');
    expect(updated.request.body).toEqual({
      clientId: '12',
      code: '000099',
      type: 3,
      value: 15.5,
    });
    updated.flush({ id: '601', code: '000099', barcode: '2612270001' });
    expect(saved).toBe(false);
  });

  it('keeps the current client option in the list and searches clients', () => {
    fixture.componentRef.setInput('voucherId', '601');
    fixture.detectChanges();
    flushClientOptions();
    httpTesting.expectOne('/api/v1/vouchers/601').flush({
      ...detail,
      clientId: '99',
      clientName: 'Cliente Inativo',
    });
    fixture.detectChanges();

    const select = element().querySelector<HTMLSelectElement>('#voucher-form-client')!;
    expect(select.options.length).toBe(4);
    expect(select.options[1].textContent).toContain('Cliente Inativo');
    expect(select.value).toBe('99');

    setInput('#voucher-form-client-search', 'joão');
    element().querySelector<HTMLButtonElement>('[data-action="search-clients"]')!.click();
    fixture.detectChanges();

    const search = httpTesting.expectOne(
      (request) =>
        request.url === '/api/v1/vouchers/client-options' &&
        request.params.get('search') === 'joão',
    );
    search.flush([{ clientId: '12', name: 'João da Silva' }]);
    fixture.detectChanges();

    const updatedSelect = element().querySelector<HTMLSelectElement>('#voucher-form-client')!;
    expect(updatedSelect.options.length).toBe(3);
    expect(updatedSelect.options[1].textContent).toContain('Cliente Inativo');
    expect(updatedSelect.options[2].textContent).toContain('João da Silva');
    expect(updatedSelect.value).toBe('99');
  });

  it('maps validation and conflict errors', () => {
    fixture.detectChanges();
    flushClientOptions();

    submit();
    const invalid = httpTesting.expectOne('/api/v1/vouchers');
    invalid.flush(
      { error: 'VOUCHER_CLIENT_NOT_FOUND' },
      { status: 400, statusText: 'Bad Request' },
    );
    fixture.detectChanges();
    expect(element().querySelector('[data-field-error="clientId"]')?.textContent).toContain(
      'Cliente não encontrado',
    );
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Corrija os campos destacados',
    );

    submit();
    const inUse = httpTesting.expectOne('/api/v1/vouchers');
    inUse.flush(
      { error: 'VOUCHER_CODE_IN_USE' },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Já existe um vale com este código',
    );

    submit();
    const exchange = httpTesting.expectOne('/api/v1/vouchers');
    exchange.flush(
      { error: 'VOUCHER_EXCHANGE_LOCKED' },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'módulo de devoluções',
    );

    submit();
    const notActive = httpTesting.expectOne('/api/v1/vouchers');
    notActive.flush(
      { error: 'VOUCHER_NOT_ACTIVE' },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Somente vales ativos podem ser alterados',
    );

    submit();
    const forbidden = httpTesting.expectOne('/api/v1/vouchers');
    forbidden.flush({ error: 'FORBIDDEN' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Sem permissão para salvar vales',
    );
  });

  it('shows the load error when the voucher cannot be read', () => {
    fixture.componentRef.setInput('voucherId', '999');
    fixture.detectChanges();
    flushClientOptions();
    httpTesting
      .expectOne('/api/v1/vouchers/999')
      .flush({ error: 'VOUCHER_NOT_FOUND' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="load-error"]')?.textContent).toContain(
      'Vale não encontrado',
    );
  });

  it('closes on escape and backdrop click', () => {
    fixture.detectChanges();
    flushClientOptions();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(cancelled).toBe(true);

    cancelled = false;
    const backdrop = element().querySelector<HTMLElement>('[data-modal="backdrop"]')!;
    backdrop.dispatchEvent(new MouseEvent('click'));
    expect(cancelled).toBe(true);
  });
});
