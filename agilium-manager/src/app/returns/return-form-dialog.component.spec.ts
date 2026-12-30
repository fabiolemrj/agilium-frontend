import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReturnFormDialogComponent } from './return-form-dialog.component';

describe('ReturnFormDialogComponent', () => {
  let fixture: ComponentFixture<ReturnFormDialogComponent>;
  let httpTesting: HttpTestingController;
  let saved: boolean | undefined;
  let cancelled: boolean;

  const sale = {
    id: '901',
    number: '12',
    cashierNumber: '1959',
    occurredAt: '2024-04-01T14:00:00',
    total: 100,
    clientId: '501',
    clientName: 'Maria Cliente',
  };

  const activeItem = {
    saleItemId: '9101',
    sequence: 1,
    productCode: '000001',
    productName: 'Gasolina Comum',
    soldQuantity: 10,
    soldTotal: 50,
    status: 1,
    returnedQuantity: 0,
    returnedValue: 0,
    selected: false,
  };

  const returnedItem = {
    saleItemId: '9102',
    sequence: 2,
    productCode: '000002',
    productName: 'Etanol Hidratado',
    soldQuantity: 5,
    soldTotal: 50,
    status: 2,
    returnedQuantity: 2,
    returnedValue: 21.5,
    selected: false,
  };

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function setInput(selector: string, value: string): void {
    const input = element().querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;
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

  function flushLookups() {
    const request = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/returns/lookups',
    );
    request.flush({
      reasons: [{ id: '801', name: 'DESISTÊNCIA' }],
      sales: [sale],
    });
    fixture.detectChanges();
  }

  function flushSaleItems(items: unknown[]) {
    httpTesting
      .expectOne('/api/v1/returns/sales/901/items')
      .flush({ sale, items });
    fixture.detectChanges();
  }

  function toggleItem(saleItemId: string): void {
    const checkbox = element().querySelector<HTMLInputElement>(
      `[data-select-item="${saleItemId}"]`,
    )!;
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReturnFormDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    saved = undefined;
    cancelled = false;
    fixture = TestBed.createComponent(ReturnFormDialogComponent);
    fixture.componentInstance.saved.subscribe((value) => (saved = value));
    fixture.componentInstance.cancelled.subscribe(() => (cancelled = true));
  });

  afterEach(() => httpTesting.verify());

  it('requires reason, sale and at least one selected item', () => {
    fixture.detectChanges();
    flushLookups();
    expect(element().textContent).toContain('Nova devolução');

    submit();
    expect(element().querySelector('[data-field-error="reasonId"]')?.textContent).toContain(
      'Selecione o motivo',
    );
    expect(element().querySelector('[data-field-error="saleId"]')?.textContent).toContain(
      'Selecione a venda',
    );
    httpTesting.expectNone('/api/v1/returns');

    setSelect('#return-form-reason', '801');
    setSelect('#return-form-sale', '901');
    flushSaleItems([activeItem]);
    expect(element().querySelector<HTMLInputElement>('#return-form-client')?.value).toBe(
      'Maria Cliente',
    );

    submit();
    expect(element().querySelector('[data-items="error"]')?.textContent).toContain(
      'Selecione ao menos um item da venda',
    );
    httpTesting.expectNone('/api/v1/returns');
  });

  it('selects a sale item, calculates the total and creates the return', () => {
    fixture.detectChanges();
    flushLookups();
    setSelect('#return-form-reason', '801');
    setSelect('#return-form-sale', '901');
    flushSaleItems([activeItem, returnedItem]);

    expect(
      element().querySelector<HTMLInputElement>('[data-select-item="9102"]')!.disabled,
    ).toBe(true);
    expect(element().querySelector('[data-sale-item="9102"]')?.textContent).toContain('Devolvido');

    toggleItem('9101');
    expect(
      element().querySelector<HTMLInputElement>('[data-item-quantity="9101"]')!.value,
    ).toBe('10');
    expect(element().querySelector<HTMLInputElement>('[data-item-value="9101"]')!.value).toBe('50');
    expect(element().querySelector('[data-return-total]')?.textContent).toContain('50');

    setInput('[data-item-quantity="9101"]', '4');
    setInput('[data-item-value="9101"]', '20');
    expect(element().querySelector('[data-return-total]')?.textContent).toContain('20');

    setInput('#return-form-observation', '  Troca de produto  ');
    submit();

    const created = httpTesting.expectOne('/api/v1/returns');
    expect(created.request.method).toBe('POST');
    expect(created.request.body).toEqual({
      saleId: '901',
      reasonId: '801',
      observation: 'Troca de produto',
      items: [{ saleItemId: '9101', quantity: 4, value: 20 }],
    });
    created.flush({ id: '705' });
    expect(saved).toBe(true);
  });

  it('validates returned quantity and value', () => {
    fixture.detectChanges();
    flushLookups();
    setSelect('#return-form-reason', '801');
    setSelect('#return-form-sale', '901');
    flushSaleItems([activeItem]);
    toggleItem('9101');

    setInput('[data-item-quantity="9101"]', '11');
    submit();
    expect(element().querySelector('[data-items="error"]')?.textContent).toContain(
      'não pode ser maior que a vendida',
    );

    setInput('[data-item-quantity="9101"]', '0');
    submit();
    expect(element().querySelector('[data-items="error"]')?.textContent).toContain(
      'Informe a quantidade devolvida de Gasolina Comum',
    );

    setInput('[data-item-quantity="9101"]', '1');
    setInput('[data-item-value="9101"]', '-3');
    submit();
    expect(element().querySelector('[data-items="error"]')?.textContent).toContain(
      'valor devolvido válido',
    );
    httpTesting.expectNone('/api/v1/returns');
  });

  it('loads the detail on edit and updates with PUT', () => {
    fixture.componentRef.setInput('returnId', '702');
    fixture.detectChanges();
    expect(element().querySelector('[data-form="loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/returns/702').flush({
      returnId: '702',
      code: '000071',
      status: 1,
      createdAt: '2024-04-02T09:00:00',
      total: 30,
      observation: 'Original',
      saleId: '901',
      saleNumber: '12',
      saleAt: '2024-04-01T14:00:00',
      cashierNumber: '1959',
      clientId: '501',
      clientName: 'Maria Cliente',
      reasonId: '801',
      reasonName: 'DESISTÊNCIA',
      voucherId: null,
      voucherCode: null,
      items: [],
      saleItems: [
        {
          ...activeItem,
          returnedQuantity: 4,
          returnedValue: 20,
          selected: true,
        },
      ],
    });
    fixture.detectChanges();
    flushLookups();

    expect(element().textContent).toContain('Editar devolução');
    expect(element().querySelector<HTMLSelectElement>('#return-form-reason')?.value).toBe('801');
    expect(element().querySelector<HTMLSelectElement>('#return-form-sale')?.value).toBe('901');
    expect(element().querySelector<HTMLInputElement>('[data-item-quantity="9101"]')?.value).toBe(
      '4',
    );

    setInput('#return-form-observation', 'Atualizada');
    submit();

    const updated = httpTesting.expectOne('/api/v1/returns/702');
    expect(updated.request.method).toBe('PUT');
    expect(updated.request.body).toEqual({
      saleId: '901',
      reasonId: '801',
      observation: 'Atualizada',
      items: [{ saleItemId: '9101', quantity: 4, value: 20 }],
    });
    updated.flush({ id: '702' });
    expect(saved).toBe(false);
  });

  it('maps server errors for item conflicts, permission and not found', () => {
    fixture.detectChanges();
    flushLookups();
    setSelect('#return-form-reason', '801');
    setSelect('#return-form-sale', '901');
    flushSaleItems([activeItem]);
    toggleItem('9101');

    submit();
    httpTesting
      .expectOne('/api/v1/returns')
      .flush({ error: 'RETURN_ITEM_NOT_ACTIVE' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(element().querySelector('[data-items="error"]')?.textContent).toContain(
      'já foi devolvido em outra devolução',
    );

    submit();
    httpTesting
      .expectOne('/api/v1/returns')
      .flush({ error: 'FORBIDDEN' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Sem permissão para salvar devoluções',
    );

    submit();
    httpTesting
      .expectOne('/api/v1/returns')
      .flush({ error: 'RETURN_NOT_FOUND' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Devolução não encontrada',
    );

    submit();
    httpTesting
      .expectOne('/api/v1/returns')
      .flush({ errors: { items: ['Invalid.'] } }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(element().querySelector('[data-items="error"]')?.textContent).toContain(
      'Verifique os itens',
    );
  });

  it('closes on escape and backdrop click', () => {
    fixture.detectChanges();
    flushLookups();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(cancelled).toBe(true);

    cancelled = false;
    fixture.detectChanges();
    element().querySelector<HTMLElement>('[data-modal="backdrop"]')!.click();
    expect(cancelled).toBe(true);
  });
});
