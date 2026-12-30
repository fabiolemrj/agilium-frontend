import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LossFormDialogComponent } from './loss-form-dialog.component';

describe('LossFormDialogComponent', () => {
  let fixture: ComponentFixture<LossFormDialogComponent>;
  let httpTesting: HttpTestingController;
  let saved: boolean | undefined;
  let cancelled: boolean;

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function flushLookups(): void {
    httpTesting.expectOne('/api/v1/losses/lookups').flush({
      stocks: [
        { stockId: '301', description: 'Loja' },
        { stockId: '302', description: 'Depósito' },
      ],
    });
    httpTesting
      .expectOne((request) => request.url === '/api/v1/losses/product-options')
      .flush([
        { productId: '401', code: 'P0001', name: 'Café Torrado', unit: 'UN' },
        { productId: '402', code: 'P0002', name: 'Açúcar', unit: 'KG' },
      ]);
    fixture.detectChanges();
  }

  function input(selector: string): HTMLInputElement {
    return element().querySelector<HTMLInputElement>(selector)!;
  }

  function setInput(selector: string, value: string): void {
    const target = input(selector);
    target.value = value;
    target.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function setSelect(selector: string, value: string): void {
    const select = element().querySelector<HTMLSelectElement>(selector)!;
    select.value = value;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  function setTextArea(selector: string, value: string): void {
    const textarea = element().querySelector<HTMLTextAreaElement>(selector)!;
    textarea.value = value;
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function submit(): void {
    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  const detail = {
    lossId: '501',
    code: '000001',
    occurredAt: '2026-12-20T10:30:00',
    productId: '401',
    productName: 'Café Torrado',
    unit: 'UN',
    stockId: '301',
    stockDescription: 'Loja',
    quantity: 5,
    movement: 1,
    reason: 1,
    userName: 'Maria',
    observation: 'Quebra no transporte',
    averageCost: 18.5,
    historyId: '9001',
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LossFormDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    saved = undefined;
    cancelled = false;
    fixture = TestBed.createComponent(LossFormDialogComponent);
    fixture.componentInstance.saved.subscribe((value) => (saved = value));
    fixture.componentInstance.cancelled.subscribe(() => (cancelled = true));
  });

  afterEach(() => httpTesting.verify());

  it('validates and creates a loss rounding the quantity', () => {
    fixture.detectChanges();
    expect(element().querySelector('[data-form="loading"]')).not.toBeNull();
    flushLookups();

    expect(element().textContent).toContain('Nova perda / sobra');
    expect(element().querySelector<HTMLSelectElement>('#loss-form-stock')?.value).toBe('301');

    submit();
    httpTesting.expectNone((request) => request.method === 'POST');
    expect(element().querySelector('[data-field-error="productId"]')?.textContent).toContain(
      'Informe o produto',
    );
    expect(element().querySelector('[data-field-error="quantity"]')?.textContent).toContain(
      'Informe a quantidade',
    );

    setSelect('#loss-form-product', '401');
    expect(element().querySelector('[data-field="unit"]')?.textContent).toContain('UN');

    setSelect('#loss-form-movement', '2');
    setSelect('#loss-form-reason', '3');
    setInput('#loss-form-quantity', '2.34567');
    setInput('#loss-form-observation', '  Sobra de balcão  ');

    submit();
    const created = httpTesting.expectOne('/api/v1/losses');
    expect(created.request.method).toBe('POST');
    expect(created.request.body).toEqual({
      stockId: '301',
      productId: '401',
      movement: 2,
      reason: 3,
      quantity: 2.346,
      observation: 'Sobra de balcão',
    });
    created.flush({ id: '505', code: '000004' });
    expect(saved).toBe(true);
  });

  it('loads the detail, locks stock fields and saves only reason and observation', () => {
    fixture.componentRef.setInput('lossId', '501');
    fixture.detectChanges();
    flushLookups();
    httpTesting.expectOne('/api/v1/losses/501').flush(detail);
    fixture.detectChanges();

    expect(element().textContent).toContain('Editar perda / sobra');
    expect(element().querySelector<HTMLSelectElement>('#loss-form-movement')?.value).toBe('1');
    expect(element().querySelector<HTMLSelectElement>('#loss-form-reason')?.value).toBe('1');
    expect(element().querySelector<HTMLSelectElement>('#loss-form-stock')?.value).toBe('301');
    expect(element().querySelector<HTMLSelectElement>('#loss-form-product')?.value).toBe('401');
    expect(input('#loss-form-quantity').value).toBe('5');
    expect(element().querySelector<HTMLTextAreaElement>('#loss-form-observation')?.value).toBe(
      'Quebra no transporte',
    );
    expect(element().querySelector<HTMLSelectElement>('#loss-form-movement')?.disabled).toBe(true);
    expect(element().querySelector<HTMLSelectElement>('#loss-form-stock')?.disabled).toBe(true);
    expect(element().querySelector<HTMLSelectElement>('#loss-form-product')?.disabled).toBe(true);
    expect(input('#loss-form-quantity').disabled).toBe(true);
    expect(element().querySelector<HTMLSelectElement>('#loss-form-reason')?.disabled).toBe(false);
    expect(element().querySelector<HTMLInputElement>('#loss-form-product-search')).toBeNull();

    setSelect('#loss-form-reason', '5');
    setTextArea('#loss-form-observation', '  Revisado  ');
    submit();

    const updated = httpTesting.expectOne('/api/v1/losses/501');
    expect(updated.request.method).toBe('PUT');
    expect(updated.request.body).toEqual({
      stockId: '301',
      productId: '401',
      movement: 1,
      reason: 5,
      quantity: 5,
      observation: 'Revisado',
    });
    updated.flush({ id: '501', code: '000001' });
    expect(saved).toBe(false);
  });

  it('searches products and keeps the selected option in the list', () => {
    fixture.detectChanges();
    flushLookups();

    setSelect('#loss-form-product', '401');
    setInput('#loss-form-product-search', 'açúcar');
    element().querySelector<HTMLButtonElement>('[data-action="search-products"]')!.click();
    fixture.detectChanges();

    const search = httpTesting.expectOne(
      (request) =>
        request.url === '/api/v1/losses/product-options' &&
        request.params.get('search') === 'açúcar',
    );
    search.flush([{ productId: '402', code: 'P0002', name: 'Açúcar', unit: 'KG' }]);
    fixture.detectChanges();

    const select = element().querySelector<HTMLSelectElement>('#loss-form-product')!;
    expect(select.options.length).toBe(3);
    expect(select.options[1].textContent).toContain('Café Torrado');
    expect(select.options[2].textContent).toContain('P0002 — Açúcar (KG)');
    expect(select.value).toBe('401');
  });

  it('validates quantity bounds and maps server errors', () => {
    fixture.detectChanges();
    flushLookups();
    setSelect('#loss-form-product', '401');

    setInput('#loss-form-quantity', '0');
    submit();
    expect(element().querySelector('[data-field-error="quantity"]')?.textContent).toContain(
      'maior que zero',
    );

    setInput('#loss-form-quantity', '10000000');
    submit();
    expect(element().querySelector('[data-field-error="quantity"]')?.textContent).toContain(
      '9.999.999,999',
    );

    setInput('#loss-form-quantity', '2');
    submit();
    const invalid = httpTesting.expectOne('/api/v1/losses');
    invalid.flush(
      { errors: { stockId: ['Informe o estoque do lançamento.'] } },
      { status: 400, statusText: 'Bad Request' },
    );
    fixture.detectChanges();
    expect(element().querySelector('[data-field-error="stockId"]')?.textContent).toContain(
      'Valor inválido',
    );
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Corrija os campos destacados',
    );

    submit();
    const blocked = httpTesting.expectOne('/api/v1/losses');
    blocked.flush(
      { error: 'LOSS_BLOCKED_PRODUCT' },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'COMBO ou COMPOSTO',
    );

    submit();
    const forbidden = httpTesting.expectOne('/api/v1/losses');
    forbidden.flush({ error: 'FORBIDDEN' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Sem permissão para salvar lançamentos',
    );
  });

  it('shows the load error when the loss cannot be read', () => {
    fixture.componentRef.setInput('lossId', '999');
    fixture.detectChanges();
    flushLookups();
    httpTesting
      .expectOne('/api/v1/losses/999')
      .flush({ error: 'LOSS_NOT_FOUND' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="load-error"]')?.textContent).toContain(
      'Lançamento não encontrado',
    );
  });

  it('closes on escape and backdrop click', () => {
    fixture.detectChanges();
    flushLookups();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(cancelled).toBe(true);

    cancelled = false;
    const backdrop = element().querySelector<HTMLElement>('[data-modal="backdrop"]')!;
    backdrop.dispatchEvent(new MouseEvent('click'));
    expect(cancelled).toBe(true);
  });
});
