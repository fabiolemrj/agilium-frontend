import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CustomerFormDialogComponent } from './customer-form-dialog.component';

describe('CustomerFormDialogComponent', () => {
  let fixture: ComponentFixture<CustomerFormDialogComponent>;
  let httpTesting: HttpTestingController;

  const detail = {
    clientId: '102',
    code: '000002',
    name: 'Beta Comercio',
    type: 'J',
    status: 0,
    publicEmail: 1,
    publicSms: 1,
    createdAt: '2026-01-11T09:00:00',
    cpf: null,
    rg: null,
    birthDate: null,
    corporateName: 'Beta LTDA',
    cnpj: '12345678000199',
    stateRegistration: 'IS123',
    address: {
      addressId: '7002',
      street: 'Av B',
      number: '200',
      complement: null,
      district: null,
      zipCode: null,
      city: 'Sao Paulo',
      state: 'SP',
      country: null,
      ibge: null,
      reference: null,
    },
    billingAddress: null,
    invoiceAddress: null,
    deliveryAddress: null,
    contacts: [{ contactId: '8001', type: 2, description1: '(11) 3333-4444', description2: null }],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CustomerFormDialogComponent],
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

  it('validates and submits a new individual client with address and contacts', () => {
    fixture = TestBed.createComponent(CustomerFormDialogComponent);
    fixture.detectChanges();

    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(element().querySelector('[data-field-error="name"]')?.textContent).toContain(
      'Informe o nome',
    );
    httpTesting.expectNone('/api/v1/clients');

    setInput('#customer-form-name', '  Novo Cliente  ');
    setInput('#customer-form-name', 'Novo Cliente');
    const streetInput = element().querySelector<HTMLInputElement>(
      '.form-grid input[maxlength="90"]',
    )!;
    streetInput.value = 'Rua Nova';
    streetInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-action="add-contact"]')!.click();
    fixture.detectChanges();

    const contactInput = element().querySelector<HTMLInputElement>(
      '[data-contact-row="0"] input[maxlength="100"]',
    )!;
    contactInput.value = 'novo@example.com';
    contactInput.dispatchEvent(new Event('input'));
    const contactType = element().querySelector<HTMLSelectElement>(
      '[data-contact-row="0"] select',
    )!;
    contactType.value = '6';
    contactType.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const request = httpTesting.expectOne('/api/v1/clients');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      name: 'Novo Cliente',
      type: 'F',
      status: 1,
      publicEmail: 0,
      publicSms: 0,
      cpf: null,
      rg: null,
      birthDate: null,
      corporateName: null,
      cnpj: null,
      stateRegistration: null,
      address: {
        street: 'Rua Nova',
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
      billingAddress: null,
      invoiceAddress: null,
      deliveryAddress: null,
      contacts: [{ type: 6, description1: 'novo@example.com', description2: null }],
    });
    request.flush({ id: '301' });
  });

  it('rejects an invalid e-mail contact before calling the API', () => {
    fixture = TestBed.createComponent(CustomerFormDialogComponent);
    fixture.detectChanges();

    setInput('#customer-form-name', 'Cliente');
    element().querySelector<HTMLButtonElement>('[data-action="add-contact"]')!.click();
    fixture.detectChanges();
    const contactInput = element().querySelector<HTMLInputElement>(
      '[data-contact-row="0"] input[maxlength="100"]',
    )!;
    contactInput.value = 'invalido';
    contactInput.dispatchEvent(new Event('input'));
    const contactType = element().querySelector<HTMLSelectElement>(
      '[data-contact-row="0"] select',
    )!;
    contactType.value = '6';
    contactType.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    httpTesting.expectNone('/api/v1/clients');
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Corrija os campos destacados',
    );
  });

  it('loads a company client on edit, locks the person type and preserves contacts', () => {
    fixture = TestBed.createComponent(CustomerFormDialogComponent);
    fixture.componentRef.setInput('clientId', '102');
    fixture.detectChanges();
    expect(element().querySelector('[data-form="loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/clients/102').flush(detail);
    fixture.detectChanges();

    expect(element().querySelector<HTMLInputElement>('#customer-form-name')?.value).toBe(
      'Beta Comercio',
    );
    const typeSelect = element().querySelector<HTMLSelectElement>('.form-grid select');
    expect(typeSelect?.disabled).toBe(true);
    expect(element().querySelector('[data-contact-row="0"]')).not.toBeNull();

    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const request = httpTesting.expectOne('/api/v1/clients/102');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toMatchObject({
      name: 'Beta Comercio',
      type: 'J',
      status: 0,
      publicEmail: 1,
      publicSms: 1,
      cpf: null,
      corporateName: 'Beta LTDA',
      cnpj: '12345678000199',
      stateRegistration: 'IS123',
      contacts: [{ type: 2, description1: '(11) 3333-4444', description2: null }],
    });
    expect((request.request.body as { address: { street: string } }).address.street).toBe('Av B');
    request.flush({ id: '102' });
  });

  it('maps server validation and permission errors', () => {
    fixture = TestBed.createComponent(CustomerFormDialogComponent);
    fixture.detectChanges();

    setInput('#customer-form-name', 'Cliente');
    fixture.detectChanges();
    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    httpTesting
      .expectOne('/api/v1/clients')
      .flush(
        { errors: { 'address.street': ['Street is required.'] } },
        { status: 400, statusText: 'Bad Request' },
      );
    fixture.detectChanges();
    expect(element().querySelector('[data-field-error="address.street"]')?.textContent).toContain(
      'Valor inválido',
    );

    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/clients')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Sem permissão para salvar clientes',
    );
  });
});
