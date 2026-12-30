import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CurrencyFormDialogComponent } from './currency-form-dialog.component';

describe('CurrencyFormDialogComponent', () => {
  let fixture: ComponentFixture<CurrencyFormDialogComponent>;
  let httpTesting: HttpTestingController;

  const detail = {
    currencyId: '5001',
    code: '000001',
    name: 'DINHEIRO',
    status: 1,
    documentType: 1,
    type: 1,
    rate: null as number | null,
    changeStatus: 1,
    shortcutKey: 'F3',
    buttonColor: '#008000',
    fontColor: '#ffffff',
  };

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function setInput(selector: string, value: string): void {
    const input = element().querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  function setSelect(selector: string, value: string): void {
    const select = element().querySelector<HTMLSelectElement>(selector)!;
    select.value = value;
    select.dispatchEvent(new Event('change'));
  }

  function submit(): void {
    element()
      .querySelector<HTMLFormElement>('form[aria-label="Dados da moeda"]')!
      .dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CurrencyFormDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('validates the required name and the rate range before calling the API', () => {
    fixture = TestBed.createComponent(CurrencyFormDialogComponent);
    fixture.detectChanges();

    submit();
    expect(element().querySelector('[data-field-error="name"]')?.textContent).toContain(
      'Informe a descrição da moeda.',
    );

    setInput('#currency-form-name', 'PIX');
    setInput('#currency-form-rate', '150');
    fixture.detectChanges();
    submit();

    httpTesting.expectNone('/api/v1/currencies');
    expect(element().querySelector('[data-field-error="rate"]')?.textContent).toContain(
      'entre 0 e 100',
    );
  });

  it('creates a currency with the selected colors, shortcut and rate', () => {
    fixture = TestBed.createComponent(CurrencyFormDialogComponent);
    fixture.detectChanges();

    setInput('#currency-form-name', '  PIX  ');
    setSelect('#currency-form-status', '0');
    setSelect('#currency-form-document-type', '2');
    setSelect('#currency-form-type', '4');
    setSelect('#currency-form-change-status', '0');
    setSelect('#currency-form-shortcut', 'F3');
    setInput('#currency-form-rate', '1,25');
    setInput('#currency-form-button-color', '#ff6600');
    setInput('#currency-form-font-color', '#00ccff');
    fixture.detectChanges();

    const preview = element().querySelector<HTMLElement>('[data-currency-form-preview]')!;
    expect(preview.textContent?.trim()).toBe('PIX');
    expect(preview.style.backgroundColor).toBe('rgb(255, 102, 0)');
    expect(preview.style.color).toBe('rgb(0, 204, 255)');

    let created: boolean | undefined;
    fixture.componentInstance.saved.subscribe((value) => (created = value));
    submit();

    const request = httpTesting.expectOne('/api/v1/currencies');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      code: null,
      name: 'PIX',
      status: 0,
      documentType: 2,
      type: 4,
      rate: 1.25,
      changeStatus: 0,
      shortcutKey: 'F3',
      buttonColor: '#ff6600',
      fontColor: '#00ccff',
    });
    request.flush({ id: '5100' });
    expect(created).toBe(true);
  });

  it('loads the detail on edit and submits the PUT with the stored values', () => {
    fixture = TestBed.createComponent(CurrencyFormDialogComponent);
    fixture.componentRef.setInput('currencyId', '5001');
    fixture.detectChanges();
    expect(element().querySelector('[data-form="loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/currencies/5001').flush(detail);
    fixture.detectChanges();

    expect(element().querySelector('#currency-form-title')?.textContent).toContain(
      'Editar moeda',
    );
    expect(element().querySelector<HTMLInputElement>('#currency-form-name')?.value).toBe(
      'DINHEIRO',
    );
    expect(element().querySelector<HTMLInputElement>('#currency-form-code')?.value).toBe('000001');
    expect(element().querySelector<HTMLSelectElement>('#currency-form-type')?.value).toBe('1');
    expect(element().querySelector<HTMLSelectElement>('#currency-form-shortcut')?.value).toBe('F3');
    expect(element().querySelector<HTMLInputElement>('#currency-form-rate')?.value).toBe('');

    let created: boolean | undefined;
    fixture.componentInstance.saved.subscribe((value) => (created = value));
    submit();

    const request = httpTesting.expectOne('/api/v1/currencies/5001');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      code: '000001',
      name: 'DINHEIRO',
      status: 1,
      documentType: 1,
      type: 1,
      rate: null,
      changeStatus: 1,
      shortcutKey: 'F3',
      buttonColor: '#008000',
      fontColor: '#ffffff',
    });
    request.flush({ id: '5001' });
    expect(created).toBe(false);
  });

  it('keeps the stored rate when editing a currency with a rate', () => {
    fixture = TestBed.createComponent(CurrencyFormDialogComponent);
    fixture.componentRef.setInput('currencyId', '5001');
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/currencies/5001')
      .flush({ ...detail, rate: 2.5, shortcutKey: null, type: 3 });
    fixture.detectChanges();

    expect(element().querySelector<HTMLInputElement>('#currency-form-rate')?.value).toBe('2.5');
    expect(element().querySelector<HTMLSelectElement>('#currency-form-shortcut')?.value).toBe('');

    submit();
    const request = httpTesting.expectOne('/api/v1/currencies/5001');
    expect(request.request.body).toMatchObject({ rate: 2.5, shortcutKey: null, type: 3 });
    request.flush({ id: '5001' });
  });

  it('maps the shortcut conflict to the shortcut field with the owning currency', () => {
    fixture = TestBed.createComponent(CurrencyFormDialogComponent);
    fixture.detectChanges();

    setInput('#currency-form-name', 'PIX');
    setSelect('#currency-form-shortcut', 'F3');
    fixture.detectChanges();
    submit();

    httpTesting
      .expectOne('/api/v1/currencies')
      .flush(
        { error: 'CURRENCY_SHORTCUT_IN_USE', currency: 'DINHEIRO' },
        { status: 409, statusText: 'Conflict' },
      );
    fixture.detectChanges();

    expect(element().querySelector('[data-field-error="shortcutKey"]')?.textContent).toContain(
      'A tecla de atalho F3 já está em uso pela moeda DINHEIRO',
    );
  });

  it('maps the duplicated code conflict to the code field', () => {
    fixture = TestBed.createComponent(CurrencyFormDialogComponent);
    fixture.detectChanges();

    setInput('#currency-form-name', 'PIX');
    setInput('#currency-form-code', '000001');
    fixture.detectChanges();
    submit();

    httpTesting
      .expectOne('/api/v1/currencies')
      .flush({ error: 'CURRENCY_CODE_IN_USE' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();

    expect(element().querySelector('[data-field-error="code"]')?.textContent).toContain(
      'Já existe uma moeda com este código.',
    );
  });

  it('shows the permission message when the save is denied', () => {
    fixture = TestBed.createComponent(CurrencyFormDialogComponent);
    fixture.detectChanges();

    setInput('#currency-form-name', 'PIX');
    fixture.detectChanges();
    submit();

    httpTesting
      .expectOne('/api/v1/currencies')
      .flush({ error: 'forbidden' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Sem permissão para salvar moedas.',
    );
  });

  it('shows a load error when the detail request fails', () => {
    fixture = TestBed.createComponent(CurrencyFormDialogComponent);
    fixture.componentRef.setInput('currencyId', '5001');
    fixture.detectChanges();

    httpTesting
      .expectOne('/api/v1/currencies/5001')
      .flush({ error: 'not found' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    expect(element().querySelector('[data-form="load-error"]')?.textContent).toContain(
      'Não foi possível carregar a moeda. Tente novamente.',
    );
  });
});
