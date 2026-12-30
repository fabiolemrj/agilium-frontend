import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { VoucherCouponDialogComponent } from './voucher-coupon-dialog.component';

describe('VoucherCouponDialogComponent', () => {
  let fixture: ComponentFixture<VoucherCouponDialogComponent>;
  let httpTesting: HttpTestingController;
  let closed: boolean;

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  const coupon = {
    voucherId: '601',
    code: '000001',
    type: 3,
    status: 1,
    value: 10,
    barcode: '2612270001',
    occurredAt: '2026-12-20T10:30:00',
    clientName: 'Maria <Aparecida>',
    clientDocument: '11122233344',
    companyName: 'Empresa Teste',
    companyDocument: '12345678000199',
  };

  function create(voucherId = '601'): void {
    fixture = TestBed.createComponent(VoucherCouponDialogComponent);
    fixture.componentRef.setInput('voucherId', voucherId);
    fixture.componentRef.setInput('voucherLabel', '000001 - Vale Promocional');
    fixture.componentInstance.closed.subscribe(() => (closed = true));
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VoucherCouponDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    closed = false;
  });

  afterEach(() => httpTesting.verify());

  it('loads the coupon and renders the legacy fields', () => {
    create();

    expect(element().querySelector('[data-coupon="loading"]')).not.toBeNull();
    httpTesting.expectOne('/api/v1/vouchers/601/coupon').flush(coupon);
    fixture.detectChanges();

    const text = element().textContent ?? '';
    expect(text).toContain('Empresa Teste');
    expect(text).toContain('CNPJ: 12345678000199');
    expect(text).toContain('CUPOM DE VALE');
    expect(text).toContain('Vale Promocional');
    expect(text).toContain('000001');
    expect(text).toContain('20/12/2026 10:30:00');
    expect(text).toContain('Maria <Aparecida>');
    expect(text).toContain('11122233344');
    const valueText = (
      element().querySelector('[data-coupon-field="value"]')?.textContent ?? ''
    ).replace(/\u00a0/g, ' ');
    expect(valueText).toContain('R$ 10,00');
    expect(element().querySelector('[data-coupon-field="barcode"]')?.textContent).toContain(
      '2612270001',
    );
  });

  it('prints the coupon in a new window escaping the content', () => {
    create();
    httpTesting.expectOne('/api/v1/vouchers/601/coupon').flush(coupon);
    fixture.detectChanges();

    const originalOpen = window.open;
    let written = '';
    let printed = false;
    const fakeWindow = {
      document: {
        open: () => undefined,
        write: (value: string) => {
          written += value;
        },
        close: () => undefined,
      },
      focus: () => undefined,
      print: () => {
        printed = true;
      },
    };
    window.open = (() => fakeWindow) as unknown as typeof window.open;
    try {
      element().querySelector<HTMLButtonElement>('[data-action="print-coupon"]')!.click();
      fixture.detectChanges();

      expect(printed).toBe(true);
      expect(written).toContain('CUPOM DE VALE');
      expect(written).toContain('000001');
      expect(written).toContain('2612270001');
      expect(written).toContain('Maria &lt;Aparecida&gt;');
      expect(written).not.toContain('Maria <Aparecida>');
      expect(element().querySelector('[data-coupon="print-error"]')).toBeNull();
    } finally {
      window.open = originalOpen;
    }
  });

  it('shows an error when the print window is blocked', () => {
    create();
    httpTesting.expectOne('/api/v1/vouchers/601/coupon').flush(coupon);
    fixture.detectChanges();

    const originalOpen = window.open;
    window.open = (() => null) as unknown as typeof window.open;
    try {
      element().querySelector<HTMLButtonElement>('[data-action="print-coupon"]')!.click();
      fixture.detectChanges();

      expect(element().querySelector('[data-coupon="print-error"]')?.textContent).toContain(
        'bloqueador de pop-ups',
      );
    } finally {
      window.open = originalOpen;
    }
  });

  it('maps permission and inactive errors', () => {
    create('603');
    httpTesting
      .expectOne('/api/v1/vouchers/603/coupon')
      .flush({ error: 'VOUCHER_NOT_ACTIVE' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(element().querySelector('[data-coupon="load-error"]')?.textContent).toContain(
      'Somente vales abertos podem ser impressos',
    );

    create('604');
    httpTesting
      .expectOne('/api/v1/vouchers/604/coupon')
      .flush({ error: 'FORBIDDEN' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(element().querySelector('[data-coupon="load-error"]')?.textContent).toContain(
      'Sem permissão para imprimir cupons de vale',
    );
  });

  it('closes on escape, backdrop and close button', () => {
    create();
    httpTesting.expectOne('/api/v1/vouchers/601/coupon').flush(coupon);
    fixture.detectChanges();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(closed).toBe(true);

    closed = false;
    const backdrop = element().querySelector<HTMLElement>('[data-modal="backdrop"]')!;
    backdrop.dispatchEvent(new MouseEvent('click'));
    expect(closed).toBe(true);

    closed = false;
    element().querySelector<HTMLButtonElement>('.modal-close')!.click();
    expect(closed).toBe(true);
  });
});
