import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProductBarcodesDialogComponent } from './product-barcodes-dialog.component';

describe('ProductBarcodesDialogComponent', () => {
  let fixture: ComponentFixture<ProductBarcodesDialogComponent>;
  let httpTesting: HttpTestingController;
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

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductBarcodesDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    cancelled = false;
    fixture = TestBed.createComponent(ProductBarcodesDialogComponent);
    fixture.componentRef.setInput('productId', '101');
    fixture.componentRef.setInput('productLabel', '000001 — Alpha Product');
    fixture.componentRef.setInput('canUpdate', true);
    fixture.componentInstance.cancelled.subscribe(() => (cancelled = true));
  });

  afterEach(() => httpTesting.verify());

  it('lists barcodes, adds a normalized code and removes with legacy confirmation', () => {
    fixture.detectChanges();
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();
    expect(element().querySelector('[data-barcodes-product]')?.textContent).toContain(
      '000001 — Alpha Product',
    );

    httpTesting
      .expectOne('/api/v1/products/101/barcodes')
      .flush([{ id: '9001', code: '7891234567890' }]);
    fixture.detectChanges();

    expect(element().querySelector('[data-barcode-row="9001"]')?.textContent).toContain(
      '7891234567890',
    );

    setInput('#product-barcode-input', '  7899999999999  ');
    element().querySelector<HTMLButtonElement>('[data-action="add-barcode"]')!.click();
    fixture.detectChanges();

    const created = httpTesting.expectOne('/api/v1/products/101/barcodes');
    expect(created.request.method).toBe('POST');
    expect(created.request.body).toEqual({ code: '7899999999999' });
    created.flush({ id: '9002' });
    fixture.detectChanges();

    const rows = Array.from(element().querySelectorAll('[data-barcode-row]')).map(
      (row) => (row.textContent ?? '').replace('Remover', '').trim(),
    );
    expect(rows).toEqual(['7891234567890', '7899999999999']);
    expect(element().querySelector<HTMLInputElement>('#product-barcode-input')?.value).toBe('');

    const originalConfirm = window.confirm;
    let confirmed = false;
    window.confirm = () => confirmed;
    try {
      element().querySelector<HTMLButtonElement>('[data-remove-barcode="9002"]')!.click();
      httpTesting.expectNone('/api/v1/products/101/barcodes/9002');

      confirmed = true;
      element().querySelector<HTMLButtonElement>('[data-remove-barcode="9002"]')!.click();
      fixture.detectChanges();
      const removed = httpTesting.expectOne('/api/v1/products/101/barcodes/9002');
      expect(removed.request.method).toBe('DELETE');
      removed.flush(null);
      fixture.detectChanges();

      expect(element().querySelector('[data-barcode-row="9002"]')).toBeNull();
      expect(element().querySelector('[data-barcode-row="9001"]')).not.toBeNull();
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('validates the code locally and maps duplicates to the legacy message', () => {
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/products/101/barcodes')
      .flush([{ id: '9001', code: '7891234567890' }]);
    fixture.detectChanges();

    setInput('#product-barcode-input', '   ');
    element().querySelector<HTMLButtonElement>('[data-action="add-barcode"]')!.click();
    fixture.detectChanges();
    httpTesting.expectNone('/api/v1/products/101/barcodes');
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Informe o código de barras',
    );

    setInput('#product-barcode-input', '7891234567890');
    element().querySelector<HTMLButtonElement>('[data-action="add-barcode"]')!.click();
    fixture.detectChanges();
    const conflict = httpTesting.expectOne('/api/v1/products/101/barcodes');
    conflict.flush(
      { error: 'BARCODE_IN_USE' },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'já está cadastrado em um produto',
    );

    element().querySelector<HTMLButtonElement>('[data-action="add-barcode"]')!.click();
    fixture.detectChanges();
    const forbidden = httpTesting.expectOne('/api/v1/products/101/barcodes');
    forbidden.flush({ error: 'FORBIDDEN' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Sem permissão para alterar códigos de barras',
    );
  });

  it('hides mutation controls in read-only mode and shows explicit load errors', () => {
    fixture.componentRef.setInput('canUpdate', false);
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/products/101/barcodes').flush([]);
    fixture.detectChanges();

    expect(element().textContent).toContain('Nenhum código de barras cadastrado');
    expect(element().querySelector('[data-action="add-barcode"]')).toBeNull();
    expect(element().querySelector('[data-remove-barcode]')).toBeNull();
    expect(element().textContent).toContain('Somente leitura');

    fixture.componentRef.setInput('canUpdate', true);
    fixture.destroy();

    const forbiddenFixture = TestBed.createComponent(ProductBarcodesDialogComponent);
    forbiddenFixture.componentRef.setInput('productId', '101');
    forbiddenFixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/products/101/barcodes')
      .flush({ error: 'FORBIDDEN' }, { status: 403, statusText: 'Forbidden' });
    forbiddenFixture.detectChanges();
    expect(
      (forbiddenFixture.nativeElement as HTMLElement).querySelector('[data-state="forbidden"]')
        ?.textContent,
    ).toContain('Sem permissão para consultar códigos de barras');
  });

  it('closes on escape and backdrop click', () => {
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/products/101/barcodes').flush([]);
    fixture.detectChanges();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(cancelled).toBe(true);

    cancelled = false;
    fixture.detectChanges();
    const backdrop = element().querySelector<HTMLElement>('[data-modal="backdrop"]')!;
    backdrop.click();
    expect(cancelled).toBe(true);
  });
});
