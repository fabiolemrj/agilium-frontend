import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FinancialCategoryFormDialogComponent } from './financial-category-form-dialog.component';

describe('FinancialCategoryFormDialogComponent', () => {
  let fixture: ComponentFixture<FinancialCategoryFormDialogComponent>;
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
      imports: [FinancialCategoryFormDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('validates the required name without calling the API', () => {
    fixture = TestBed.createComponent(FinancialCategoryFormDialogComponent);
    fixture.detectChanges();

    submit();

    httpTesting.expectNone('/api/v1/finance/categories');
    expect(element().querySelector('[data-field-error="name"]')?.textContent).toContain(
      'Informe o nome da categoria.',
    );
  });

  it('rejects a name longer than the legacy column', () => {
    fixture = TestBed.createComponent(FinancialCategoryFormDialogComponent);
    fixture.detectChanges();

    const nameInput = element().querySelector<HTMLInputElement>('#category-form-name')!;
    nameInput.value = 'A'.repeat(21);
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    submit();

    httpTesting.expectNone('/api/v1/finance/categories');
    expect(element().querySelector('[data-field-error="name"]')?.textContent).toContain(
      'no máximo 20 caracteres',
    );
  });

  it('creates a category with the typed name and status', () => {
    fixture = TestBed.createComponent(FinancialCategoryFormDialogComponent);
    fixture.detectChanges();

    const nameInput = element().querySelector<HTMLInputElement>('#category-form-name')!;
    nameInput.value = '  FORNECEDOR  ';
    nameInput.dispatchEvent(new Event('input'));
    const statusSelect = element().querySelector<HTMLSelectElement>('#category-form-status')!;
    statusSelect.value = '0';
    statusSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    let created: boolean | undefined;
    fixture.componentInstance.saved.subscribe((value) => (created = value));
    submit();

    const request = httpTesting.expectOne('/api/v1/finance/categories');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ name: 'FORNECEDOR', status: 0 });
    request.flush({ id: '3102' });
    expect(created).toBe(true);
  });

  it('loads the category on edit and saves it with PUT', () => {
    fixture = TestBed.createComponent(FinancialCategoryFormDialogComponent);
    fixture.componentRef.setInput('categoryId', '3101');
    fixture.detectChanges();
    expect(element().querySelector('[data-form="loading"]')).not.toBeNull();

    httpTesting
      .expectOne('/api/v1/finance/categories/3101')
      .flush({ id: '3101', name: 'CLIENTE', status: 0 });
    fixture.detectChanges();

    expect(element().querySelector('#category-form-title')?.textContent).toContain(
      'Editar categoria',
    );
    expect(element().querySelector<HTMLInputElement>('#category-form-name')?.value).toBe('CLIENTE');
    expect(element().querySelector<HTMLSelectElement>('#category-form-status')?.value).toBe('0');

    const nameInput = element().querySelector<HTMLInputElement>('#category-form-name')!;
    nameInput.value = 'CLIENTES';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    let created: boolean | undefined;
    fixture.componentInstance.saved.subscribe((value) => (created = value));
    submit();

    const request = httpTesting.expectOne('/api/v1/finance/categories/3101');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ name: 'CLIENTES', status: 0 });
    request.flush({ id: '3101' });
    expect(created).toBe(false);
  });

  it('maps server field validation errors to the name field', () => {
    fixture = TestBed.createComponent(FinancialCategoryFormDialogComponent);
    fixture.detectChanges();

    const nameInput = element().querySelector<HTMLInputElement>('#category-form-name')!;
    nameInput.value = 'CLIENTE';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    submit();

    httpTesting.expectOne('/api/v1/finance/categories').flush(
      { errors: { name: ['Name must not exceed 20 characters.'] } },
      { status: 400, statusText: 'Bad Request' },
    );
    fixture.detectChanges();

    expect(element().querySelector('[data-field-error="name"]')?.textContent).toContain(
      'Valor inválido.',
    );
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Corrija os campos destacados.',
    );
  });

  it('shows the permission message when the save is denied', () => {
    fixture = TestBed.createComponent(FinancialCategoryFormDialogComponent);
    fixture.detectChanges();

    const nameInput = element().querySelector<HTMLInputElement>('#category-form-name')!;
    nameInput.value = 'CLIENTE';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    submit();

    httpTesting
      .expectOne('/api/v1/finance/categories')
      .flush({ error: 'forbidden' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Sem permissão para salvar categorias financeiras.',
    );
  });

  it('shows a load error when the detail request fails', () => {
    fixture = TestBed.createComponent(FinancialCategoryFormDialogComponent);
    fixture.componentRef.setInput('categoryId', '3101');
    fixture.detectChanges();

    httpTesting
      .expectOne('/api/v1/finance/categories/3101')
      .flush({ error: 'not found' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    expect(element().querySelector('[data-form="load-error"]')?.textContent).toContain(
      'Não foi possível carregar a categoria. Tente novamente.',
    );
  });
});
