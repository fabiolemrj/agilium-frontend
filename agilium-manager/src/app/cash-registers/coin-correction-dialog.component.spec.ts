import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import localePt from '@angular/common/locales/pt';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CashCoinItem } from './cash-register.models';
import { CoinCorrectionDialogComponent } from './coin-correction-dialog.component';

registerLocaleData(localePt);

describe('CoinCorrectionDialogComponent', () => {
  let fixture: ComponentFixture<CoinCorrectionDialogComponent>;
  let httpTesting: HttpTestingController;
  let corrected: CashCoinItem[];
  let cancelled: number;

  const coin: CashCoinItem = {
    id: '6002',
    currencyName: 'PIX',
    originalAmount: 250.75,
    correctedAmount: null,
    correctionUserName: null,
    correctedAt: null,
  };

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function submitForm(): void {
    element()
      .querySelector<HTMLFormElement>('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
  }

  async function create(value: CashCoinItem = coin): Promise<void> {
    corrected = [];
    cancelled = 0;
    await TestBed.configureTestingModule({
      imports: [CoinCorrectionDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CoinCorrectionDialogComponent);
    fixture.componentRef.setInput('cashRegisterId', '9001');
    fixture.componentRef.setInput('coin', value);
    fixture.componentInstance.corrected.subscribe((item) => corrected.push(item));
    fixture.componentInstance.cancelled.subscribe(() => (cancelled += 1));
    fixture.detectChanges();
  }

  afterEach(() => httpTesting.verify());

  it('shows the legacy correction fields and the original closing amount', async () => {
    await create();

    expect(element().textContent).toContain('Correção de Fechamento de Moeda');
    expect(element().querySelector('[data-coin-field="currency"]')?.textContent).toContain('PIX');
    expect(
      element().querySelector('[data-coin-field="original"]')?.textContent?.replace(/\u00a0/g, ' '),
    ).toContain('R$ 250,75');
    expect(element().querySelector<HTMLInputElement>('#coin-correction-amount')!.value).toBe('');
  });

  it('prefills the current correction value when the coin was already corrected', async () => {
    await create({
      ...coin,
      correctedAmount: 305.5,
      correctionUserName: 'ana',
      correctedAt: '2026-12-27T18:00:00',
    });

    expect(element().querySelector<HTMLInputElement>('#coin-correction-amount')!.value).toBe(
      '305,50',
    );
    expect(element().querySelector('[data-coin-field="correctedAt"]')?.textContent).toContain(
      '27/12/2026 18:00',
    );
  });

  it('sends the typed amount and emits the updated coin', async () => {
    await create();

    const input = element().querySelector<HTMLInputElement>('#coin-correction-amount')!;
    input.value = '250,76';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    submitForm();

    const request = httpTesting.expectOne('/api/v1/cash-registers/9001/coins/6002/correction');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ correctedAmount: 250.76 });
    const updated = {
      ...coin,
      correctedAmount: 250.76,
      correctionUserName: 'tester',
      correctedAt: '2026-12-28T10:30:00',
    };
    request.flush(updated);
    fixture.detectChanges();

    expect(corrected).toEqual([updated]);
  });

  it('validates the informed amount before calling the API', async () => {
    await create();

    submitForm();
    expect(element().querySelector('[data-field-error="correctedAmount"]')?.textContent).toContain(
      'Informe o valor correto do fechamento.',
    );

    const input = element().querySelector<HTMLInputElement>('#coin-correction-amount')!;
    input.value = 'abc';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    submitForm();
    expect(element().querySelector('[data-field-error="correctedAmount"]')?.textContent).toContain(
      'Informe o valor correto do fechamento.',
    );

    input.value = '-1';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    submitForm();
    expect(element().querySelector('[data-field-error="correctedAmount"]')?.textContent).toContain(
      'O valor correto não pode ser negativo.',
    );

    httpTesting.expectNone('/api/v1/cash-registers/9001/coins/6002/correction');
  });

  it('maps the server errors and keeps the dialog open', async () => {
    await create();

    const input = element().querySelector<HTMLInputElement>('#coin-correction-amount')!;
    input.value = '10';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    submitForm();
    httpTesting
      .expectOne('/api/v1/cash-registers/9001/coins/6002/correction')
      .flush({ error: 'CASH_COIN_NOT_FOUND' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Moeda do caixa não encontrada.',
    );

    submitForm();
    httpTesting
      .expectOne('/api/v1/cash-registers/9001/coins/6002/correction')
      .flush({ error: 'forbidden' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Sem permissão para realizar a correção de moedas.',
    );

    submitForm();
    httpTesting
      .expectOne('/api/v1/cash-registers/9001/coins/6002/correction')
      .flush({ error: 'boom' }, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Não foi possível realizar a correção da moeda. Tente novamente.',
    );
    expect(corrected).toEqual([]);
  });

  it('emits cancelled on the cancel button and on escape', async () => {
    await create();

    element().querySelector<HTMLButtonElement>('.secondary-button')!.click();
    fixture.detectChanges();
    expect(cancelled).toBe(1);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(cancelled).toBe(2);
  });
});
