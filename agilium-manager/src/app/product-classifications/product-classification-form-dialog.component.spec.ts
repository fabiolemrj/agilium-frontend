import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProductClassificationFormDialogComponent } from './product-classification-form-dialog.component';

describe('ProductClassificationFormDialogComponent', () => {
  let fixture: ComponentFixture<ProductClassificationFormDialogComponent>;
  let httpTesting: HttpTestingController;

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function submit(): void {
    element()
      .querySelector<HTMLFormElement>('form')!
      .dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductClassificationFormDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('validates the required name without calling the API', () => {
    fixture = TestBed.createComponent(ProductClassificationFormDialogComponent);
    fixture.componentRef.setInput('kind', 'departments');
    fixture.detectChanges();

    submit();

    httpTesting.expectNone('/api/v1/products/departments');
    expect(element().querySelector('[data-field-error="name"]')?.textContent).toContain(
      'Informe o nome.',
    );
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Corrija os campos destacados.',
    );
  });

  it('creates a brand with the typed name and status', () => {
    fixture = TestBed.createComponent(ProductClassificationFormDialogComponent);
    fixture.componentRef.setInput('kind', 'brands');
    fixture.detectChanges();

    const nameInput = element().querySelector<HTMLInputElement>('#classification-form-name')!;
    nameInput.value = '  Marca A  ';
    nameInput.dispatchEvent(new Event('input'));
    const statusSelect = element().querySelector<HTMLSelectElement>('#classification-form-status')!;
    statusSelect.value = '0';
    statusSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    let created: boolean | undefined;
    fixture.componentInstance.saved.subscribe((value) => (created = value));
    submit();

    const request = httpTesting.expectOne('/api/v1/products/brands');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ name: 'Marca A', status: 0 });
    request.flush({ id: '9502' });
    expect(created).toBe(true);
  });

  it('enforces the brand name limit locally', () => {
    fixture = TestBed.createComponent(ProductClassificationFormDialogComponent);
    fixture.componentRef.setInput('kind', 'brands');
    fixture.detectChanges();

    const nameInput = element().querySelector<HTMLInputElement>('#classification-form-name')!;
    nameInput.value = 'x'.repeat(31);
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    submit();

    httpTesting.expectNone('/api/v1/products/brands');
    expect(element().querySelector('[data-field-error="name"]')?.textContent).toContain(
      'no máximo 30 caracteres',
    );
  });

  it('loads the department on edit and saves it with PUT', () => {
    fixture = TestBed.createComponent(ProductClassificationFormDialogComponent);
    fixture.componentRef.setInput('kind', 'departments');
    fixture.componentRef.setInput('itemId', '9001');
    fixture.detectChanges();
    expect(element().querySelector('[data-form="loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/products/departments/9001').flush({
      id: '9001',
      code: '000001',
      name: 'Mercearia',
      status: 0,
      productCount: 4,
    });
    fixture.detectChanges();

    expect(element().querySelector('#classification-form-title')?.textContent).toContain(
      'Editar departamento',
    );
    expect(element().querySelector<HTMLInputElement>('#classification-form-name')?.value).toBe(
      'Mercearia',
    );
    expect(
      element().querySelector<HTMLSelectElement>('#classification-form-status')?.value,
    ).toBe('0');

    const nameInput = element().querySelector<HTMLInputElement>('#classification-form-name')!;
    nameInput.value = 'Mercearia e secos';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    let created: boolean | undefined;
    fixture.componentInstance.saved.subscribe((value) => (created = value));
    submit();

    const request = httpTesting.expectOne('/api/v1/products/departments/9001');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ name: 'Mercearia e secos', status: 0 });
    request.flush({ id: '9001' });
    expect(created).toBe(false);
  });

  it('maps the server name validation error to the name field', () => {
    fixture = TestBed.createComponent(ProductClassificationFormDialogComponent);
    fixture.componentRef.setInput('kind', 'departments');
    fixture.detectChanges();

    const nameInput = element().querySelector<HTMLInputElement>('#classification-form-name')!;
    nameInput.value = 'Mercearia';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    submit();

    httpTesting.expectOne('/api/v1/products/departments').flush(
      { errors: { name: ['Informe o nome com até 50 caracteres.'] } },
      { status: 400, statusText: 'Bad Request' },
    );
    fixture.detectChanges();

    expect(element().querySelector('[data-field-error="name"]')?.textContent).toContain(
      'Informe o nome com até 50 caracteres.',
    );
    expect(
      element().querySelector<HTMLInputElement>('#classification-form-name')?.getAttribute(
        'aria-invalid',
      ),
    ).toBe('true');
  });

  it('shows a permission message when the detail request is denied', () => {
    fixture = TestBed.createComponent(ProductClassificationFormDialogComponent);
    fixture.componentRef.setInput('kind', 'departments');
    fixture.componentRef.setInput('itemId', '9001');
    fixture.detectChanges();

    httpTesting
      .expectOne('/api/v1/products/departments/9001')
      .flush({ error: 'forbidden' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(element().querySelector('[data-form="load-error"]')?.textContent).toContain(
      'Sem permissão para consultar departamentos.',
    );
  });
});
