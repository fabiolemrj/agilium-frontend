import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SupplierFormDialogComponent } from './supplier-form-dialog.component';

describe('SupplierFormDialogComponent', () => {
  let fixture: ComponentFixture<SupplierFormDialogComponent>;
  let httpTesting: HttpTestingController;

  const detail = {
    supplierId: '401',
    code: '000001',
    corporateName: 'Alpha Distribuidora LTDA',
    tradeName: 'Alpha Dist',
    type: 'J',
    document: '11.222.333/0001-44',
    stateRegistration: 'IS555',
    taxType: 1,
    status: 1,
    address: {
      addressId: '7501',
      street: 'Rodovia A',
      number: '10',
      complement: null,
      district: 'Distrito Industrial',
      zipCode: null,
      city: 'Contagem',
      state: 'MG',
      country: 'Brasil',
      ibge: null,
      reference: null,
    },
    contacts: [{ contactId: '8501', type: 2, description1: '(31) 3333-4444', description2: null }],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SupplierFormDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function setInput(selector: string, value: string): void {
    const input = element().querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  function selectTab(tab: string): void {
    element().querySelector<HTMLButtonElement>(`[data-tab="${tab}"]`)!.click();
    fixture.detectChanges();
  }

  function submit(): void {
    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  it('shows the three sub-tabs and keeps values when switching between them', () => {
    fixture = TestBed.createComponent(SupplierFormDialogComponent);
    fixture.detectChanges();

    expect(element().querySelector('[data-tab="identity"]')?.textContent).toContain('Identificação');
    expect(element().querySelector('[data-tab="address"]')?.textContent).toContain('Endereço');
    expect(element().querySelector('[data-tab="contacts"]')?.textContent).toContain('Contatos');
    expect(element().querySelector('[data-panel="identity"]')).not.toBeNull();
    expect(element().querySelector('[data-panel="address"]')).toBeNull();
    expect(element().querySelector('[data-panel="contacts"]')).toBeNull();
    expect(
      element().querySelector('[data-tab="identity"]')?.getAttribute('aria-selected'),
    ).toBe('true');

    setInput('#supplier-form-corporate-name', 'Fornecedor X');
    selectTab('address');
    expect(element().querySelector('[data-panel="identity"]')).toBeNull();
    expect(element().querySelector('[data-panel="address"]')).not.toBeNull();
    setInput('#supplier-form-street', 'Rua A');

    selectTab('identity');
    expect(element().querySelector<HTMLInputElement>('#supplier-form-corporate-name')?.value).toBe(
      'Fornecedor X',
    );
    selectTab('address');
    expect(element().querySelector<HTMLInputElement>('#supplier-form-street')?.value).toBe('Rua A');

    selectTab('contacts');
    expect(element().querySelector('[data-contacts="empty"]')?.textContent).toContain(
      'Nenhum contato cadastrado',
    );
    element().querySelector<HTMLButtonElement>('[data-action="add-contact"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-contact-row="0"]')).not.toBeNull();
    element().querySelector<HTMLButtonElement>('[data-remove-contact="0"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-contact-row="0"]')).toBeNull();
    expect(element().querySelector('[data-contacts="empty"]')).not.toBeNull();
  });

  it('requires the address and submits the supplier defaults on create', () => {
    fixture = TestBed.createComponent(SupplierFormDialogComponent);
    fixture.detectChanges();

    setInput('#supplier-form-corporate-name', '  Nova Distribuidora  ');
    fixture.detectChanges();
    submit();
    expect(element().querySelector('[data-panel="address"]')).not.toBeNull();
    expect(element().querySelector('[data-field-error="address.street"]')?.textContent).toContain(
      'endereço é obrigatório',
    );
    httpTesting.expectNone('/api/v1/suppliers');

    setInput('#supplier-form-street', 'Av Central');
    fixture.detectChanges();
    submit();

    const request = httpTesting.expectOne('/api/v1/suppliers');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      corporateName: 'Nova Distribuidora',
      tradeName: null,
      type: 'J',
      document: null,
      stateRegistration: null,
      taxType: 1,
      status: 1,
      address: {
        street: 'Av Central',
        number: null,
        complement: null,
        district: null,
        zipCode: null,
        city: null,
        state: null,
        country: null,
        ibge: null,
        reference: null,
      },
      contacts: [],
    });
    request.flush({ id: '501' });
  });

  it('loads the supplier on edit and keeps the existing address when street is blank', () => {
    fixture = TestBed.createComponent(SupplierFormDialogComponent);
    fixture.componentRef.setInput('supplierId', '401');
    fixture.detectChanges();
    expect(element().querySelector('[data-form="loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/suppliers/401').flush(detail);
    fixture.detectChanges();

    expect(element().querySelector<HTMLInputElement>('#supplier-form-corporate-name')?.value).toBe(
      'Alpha Distribuidora LTDA',
    );

    selectTab('contacts');
    expect(element().querySelector('[data-contact-row="0"]')).not.toBeNull();

    selectTab('address');
    const streetInput = element().querySelector<HTMLInputElement>('#supplier-form-street')!;
    expect(streetInput.value).toBe('Rodovia A');
    streetInput.value = '';
    streetInput.dispatchEvent(new Event('input'));

    selectTab('identity');
    setInput('#supplier-form-corporate-name', 'Alpha SA');
    fixture.detectChanges();

    submit();

    const request = httpTesting.expectOne('/api/v1/suppliers/401');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toMatchObject({
      corporateName: 'Alpha SA',
      tradeName: 'Alpha Dist',
      type: 'J',
      document: '11.222.333/0001-44',
      stateRegistration: 'IS555',
      taxType: 1,
      status: 1,
      address: null,
      contacts: [{ type: 2, description1: '(31) 3333-4444', description2: null }],
    });
    request.flush({ id: '401' });
  });

  it('maps server validation and permission errors', () => {
    fixture = TestBed.createComponent(SupplierFormDialogComponent);
    fixture.detectChanges();

    setInput('#supplier-form-corporate-name', 'Fornecedor');
    selectTab('address');
    setInput('#supplier-form-street', 'Rua X');
    fixture.detectChanges();
    submit();

    httpTesting
      .expectOne('/api/v1/suppliers')
      .flush(
        { errors: { address: ['Address is required.'] } },
        { status: 400, statusText: 'Bad Request' },
      );
    fixture.detectChanges();
    expect(element().querySelector('[data-panel="address"]')).not.toBeNull();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Corrija os campos destacados',
    );

    submit();
    httpTesting
      .expectOne('/api/v1/suppliers')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Sem permissão para salvar fornecedores',
    );
  });
});
