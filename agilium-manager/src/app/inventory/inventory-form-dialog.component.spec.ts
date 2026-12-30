import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { InventoryFormDialogComponent } from './inventory-form-dialog.component';

describe('InventoryFormDialogComponent', () => {
  let fixture: ComponentFixture<InventoryFormDialogComponent>;
  let httpTesting: HttpTestingController;
  let saved: boolean | undefined;
  let cancelled: boolean;

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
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

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InventoryFormDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    saved = undefined;
    cancelled = false;
    fixture = TestBed.createComponent(InventoryFormDialogComponent);
    fixture.componentInstance.saved.subscribe((value) => (saved = value));
    fixture.componentInstance.cancelled.subscribe(() => (cancelled = true));
  });

  afterEach(() => httpTesting.verify());

  it('validates and creates a fuel stock with capacity', () => {
    fixture.detectChanges();
    expect(element().textContent).toContain('Novo estoque');
    expect(element().querySelector('#inventory-form-capacity')).not.toBeNull();

    submit();
    httpTesting.expectNone('/api/v1/inventory');
    expect(element().querySelector('[data-field-error="description"]')?.textContent).toContain(
      'Informe a descrição',
    );

    setInput('#inventory-form-description', '  Tanque 01  ');
    setInput('#inventory-form-capacity', '-5');
    submit();
    expect(element().querySelector('[data-field-error="capacity"]')?.textContent).toContain(
      'capacidade',
    );
    httpTesting.expectNone('/api/v1/inventory');

    setInput('#inventory-form-capacity', '15000,5');
    submit();
    const created = httpTesting.expectOne('/api/v1/inventory');
    expect(created.request.method).toBe('POST');
    expect(created.request.body).toEqual({
      description: 'Tanque 01',
      type: 1,
      capacity: 15000.5,
      status: 1,
    });
    created.flush({ id: '605' });
    expect(saved).toBe(true);
  });

  it('hides the capacity for warehouse stocks and sends zero capacity', () => {
    fixture.detectChanges();
    setInput('#inventory-form-description', 'Almoxarifado');
    setSelect('#inventory-form-type', '2');
    expect(element().querySelector('#inventory-form-capacity')).toBeNull();

    submit();
    const created = httpTesting.expectOne('/api/v1/inventory');
    expect(created.request.body).toEqual({
      description: 'Almoxarifado',
      type: 2,
      capacity: 0,
      status: 1,
    });
    created.flush({ id: '606' });
  });

  it('loads the detail and saves changes with PUT', () => {
    fixture.componentRef.setInput('stockId', '601');
    fixture.detectChanges();
    expect(element().querySelector('[data-form="loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/inventory/601').flush({
      stockId: '601',
      description: 'Tanque 01',
      type: 1,
      capacity: 15000,
      status: 1,
      productCount: 2,
    });
    fixture.detectChanges();

    expect(element().textContent).toContain('Editar estoque');
    expect(element().querySelector<HTMLInputElement>('#inventory-form-description')?.value).toBe(
      'Tanque 01',
    );
    expect(element().querySelector<HTMLInputElement>('#inventory-form-capacity')?.value).toBe(
      '15000',
    );

    setInput('#inventory-form-description', 'Tanque 02');
    setInput('#inventory-form-capacity', '20000');
    setSelect('#inventory-form-status', '0');
    submit();

    const updated = httpTesting.expectOne('/api/v1/inventory/601');
    expect(updated.request.method).toBe('PUT');
    expect(updated.request.body).toEqual({
      description: 'Tanque 02',
      type: 1,
      capacity: 20000,
      status: 0,
    });
    updated.flush({ id: '601' });
    expect(saved).toBe(false);
  });

  it('maps validation, permission, not found and conflict errors', () => {
    fixture.detectChanges();
    setInput('#inventory-form-description', 'Tanque');

    submit();
    const invalid = httpTesting.expectOne('/api/v1/inventory');
    invalid.flush(
      { errors: { capacity: ['Capacity must be between 0 and 9999999.999.'] } },
      { status: 400, statusText: 'Bad Request' },
    );
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Corrija os campos destacados',
    );
    expect(element().querySelector('[data-field-error="capacity"]')?.textContent).toContain(
      'Valor inválido',
    );

    submit();
    httpTesting
      .expectOne('/api/v1/inventory')
      .flush({ error: 'FORBIDDEN' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Sem permissão para salvar estoques',
    );

    submit();
    httpTesting
      .expectOne('/api/v1/inventory')
      .flush({ error: 'INVENTORY_NOT_FOUND' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Estoque não encontrado',
    );

    submit();
    httpTesting
      .expectOne('/api/v1/inventory')
      .flush({ error: 'INVENTORY_WRITE_CONFLICT' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'registro em uso ou duplicado',
    );
  });

  it('shows the load error when the stock cannot be read', () => {
    fixture.componentRef.setInput('stockId', '999');
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/inventory/999')
      .flush({ error: 'INVENTORY_NOT_FOUND' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="load-error"]')?.textContent).toContain(
      'Não foi possível carregar o estoque',
    );
  });

  it('closes on escape and backdrop click', () => {
    fixture.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(cancelled).toBe(true);

    cancelled = false;
    fixture.detectChanges();
    element().querySelector<HTMLElement>('[data-modal="backdrop"]')!.click();
    expect(cancelled).toBe(true);
  });
});
