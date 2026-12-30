import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProductGroupFormDialogComponent } from './product-group-form-dialog.component';

describe('ProductGroupFormDialogComponent', () => {
  let fixture: ComponentFixture<ProductGroupFormDialogComponent>;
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
      imports: [ProductGroupFormDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('validates the required group name without calling the API', () => {
    fixture = TestBed.createComponent(ProductGroupFormDialogComponent);
    fixture.detectChanges();

    submit();

    httpTesting.expectNone('/api/v1/products/groups');
    expect(element().querySelector('[data-field-error="name"]')?.textContent).toContain(
      'Informe o nome do grupo.',
    );
  });

  it('creates a group with the typed name', () => {
    fixture = TestBed.createComponent(ProductGroupFormDialogComponent);
    fixture.detectChanges();

    const nameInput = element().querySelector<HTMLInputElement>('#group-form-name')!;
    nameInput.value = '  Bebidas  ';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    let created: boolean | undefined;
    fixture.componentInstance.saved.subscribe((value) => (created = value));
    submit();

    const request = httpTesting.expectOne('/api/v1/products/groups');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ name: 'Bebidas', status: 1 });
    request.flush({ id: '7001' });
    expect(created).toBe(true);
  });

  it('loads the group on edit and saves it with PUT', () => {
    fixture = TestBed.createComponent(ProductGroupFormDialogComponent);
    fixture.componentRef.setInput('groupId', '7001');
    fixture.detectChanges();
    expect(element().querySelector('[data-form="loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/products/groups/7001').flush({
      groupId: '7001',
      code: '000001',
      name: 'Bebidas',
      status: 0,
      productCount: 3,
      subGroupCount: 1,
    });
    fixture.detectChanges();

    expect(element().querySelector('#group-form-title')?.textContent).toContain('Editar grupo');
    expect(element().querySelector<HTMLInputElement>('#group-form-name')?.value).toBe('Bebidas');
    expect(element().querySelector<HTMLSelectElement>('#group-form-status')?.value).toBe('0');

    const nameInput = element().querySelector<HTMLInputElement>('#group-form-name')!;
    nameInput.value = 'Bebidas e sucos';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    let created: boolean | undefined;
    fixture.componentInstance.saved.subscribe((value) => (created = value));
    submit();

    const request = httpTesting.expectOne('/api/v1/products/groups/7001');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ name: 'Bebidas e sucos', status: 0 });
    request.flush({ id: '7001' });
    expect(created).toBe(false);
  });

  it('shows the permission message when the save is denied', () => {
    fixture = TestBed.createComponent(ProductGroupFormDialogComponent);
    fixture.detectChanges();

    const nameInput = element().querySelector<HTMLInputElement>('#group-form-name')!;
    nameInput.value = 'Bebidas';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    submit();

    httpTesting
      .expectOne('/api/v1/products/groups')
      .flush({ error: 'forbidden' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Sem permissão para salvar grupos de produtos.',
    );
  });

  it('shows a load error when the group detail request fails', () => {
    fixture = TestBed.createComponent(ProductGroupFormDialogComponent);
    fixture.componentRef.setInput('groupId', '7001');
    fixture.detectChanges();

    httpTesting
      .expectOne('/api/v1/products/groups/7001')
      .flush({ error: 'not found' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    expect(element().querySelector('[data-form="load-error"]')?.textContent).toContain(
      'Não foi possível carregar o grupo. Tente novamente.',
    );
  });
});
