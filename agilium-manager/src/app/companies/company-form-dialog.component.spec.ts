import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CompanyDetail } from './company-directory.models';
import { CompanyFormDialogComponent } from './company-form-dialog.component';

describe('CompanyFormDialogComponent', () => {
  let fixture: ComponentFixture<CompanyFormDialogComponent>;
  let httpTesting: HttpTestingController;

  const detail: CompanyDetail = {
    companyId: '170125212778496001',
    code: '000001',
    corporateName: 'EMPRESA TESTE LTDA',
    fantasyName: 'EMPRESA TESTE',
    cnpj: '12.345.678/0001-90',
    stateRegistration: '123456',
    stateRegistrationLinked: null,
    municipalRegistration: null,
    distributorName: null,
    juntaRegistration: null,
    storageCapacity: 1000.5,
    isMicroCompany: 0,
    isPresumedProfit: 1,
    companyType: 2,
    crt: 1,
    cscId: '1',
    hasCsc: true,
    cnae: '4731800',
    cscHomologId: null,
    hasCscHomolog: false,
    siteMercadoStoreId: 'LOJA1',
    siteMercadoClientId: 'client-1',
    hasSiteMercadoClientSecret: true,
    address: {
      addressId: '7001',
      street: 'Rua Principal',
      number: '100',
      complement: null,
      district: 'Centro',
      zipCode: '01000000',
      city: 'Sao Paulo',
      state: 'SP',
      country: 'Brasil',
      ibge: 3550308,
      reference: null,
    },
    contacts: [{ contactId: '8001', type: 6, description1: 'contato@empresa.example', description2: null }],
  };

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function setInput(selector: string, value: string, eventName = 'input'): void {
    const input = element().querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event(eventName));
    fixture.detectChanges();
  }

  function submit(): void {
    element().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  function fillRequiredCompany(): void {
    setInput('#company-form-corporate-name', '  NOVA EMPRESA LTDA  ');
    setInput('#company-form-fantasy-name', 'Nova Empresa');
    setInput('#company-form-cnpj', '11.222.333/0001-44');
    setInput('#company-form-street', 'Rua Nova');
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CompanyFormDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('never exposes the company id on the form', () => {
    fixture = TestBed.createComponent(CompanyFormDialogComponent);
    fixture.detectChanges();

    expect(element().querySelector('#company-form-company-id')).toBeNull();
    expect(element().querySelector('#company-form-company-id-readonly')).toBeNull();
    expect(element().querySelector('[data-company-id-note]')).toBeNull();
    expect((element().textContent ?? '').replace(/\s+/g, ' ')).not.toContain('ID da empresa');
  });

  it('validates required fields without calling the API', () => {
    fixture = TestBed.createComponent(CompanyFormDialogComponent);
    fixture.detectChanges();

    submit();

    httpTesting.expectNone('/api/v1/companies');
    expect(element().querySelector('[data-field-error="corporateName"]')?.textContent).toContain(
      'Informe a razão social.',
    );
    expect(element().querySelector('[data-field-error="fantasyName"]')?.textContent).toContain(
      'Informe o nome fantasia.',
    );
    expect(element().querySelector('[data-field-error="cnpj"]')?.textContent).toContain(
      'Informe o CNPJ.',
    );
    expect(element().querySelector('[data-field-error="address.street"]')?.textContent).toContain(
      'Informe o endereço.',
    );
  });

  it('creates a company without sending a company id', () => {
    fixture = TestBed.createComponent(CompanyFormDialogComponent);
    fixture.detectChanges();

    fillRequiredCompany();
    setInput('#company-form-state-registration', '123');
    setInput('#company-form-storage-capacity', '10,500');
    setInput('#company-form-is-micro', '1', 'change');
    setInput('#company-form-city', 'Campinas');
    setInput('#company-form-state', 'SP');
    element().querySelector<HTMLButtonElement>('[data-action="add-contact"]')!.click();
    fixture.detectChanges();
    const contactInputs = element().querySelectorAll<HTMLInputElement>(
      '[data-contact-row="0"] input[type="text"]',
    );
    contactInputs[0].value = '11 3000-1111';
    contactInputs[0].dispatchEvent(new Event('input'));
    fixture.detectChanges();

    let created: boolean | undefined;
    fixture.componentInstance.saved.subscribe((value) => (created = value));
    submit();

    const request = httpTesting.expectOne('/api/v1/companies');
    expect(request.request.method).toBe('POST');
    const body = request.request.body;
    expect(body.companyId).toBeUndefined();
    expect(body.code).toBeNull();
    expect(body.corporateName).toBe('NOVA EMPRESA LTDA');
    expect(body.fantasyName).toBe('Nova Empresa');
    expect(body.cnpj).toBe('11.222.333/0001-44');
    expect(body.stateRegistration).toBe('123');
    expect(body.storageCapacity).toBe(10.5);
    expect(body.isMicroCompany).toBe(1);
    expect(body.isPresumedProfit).toBe(0);
    expect(body.companyType).toBe(2);
    expect(body.crt).toBe(1);
    expect(body.address).toEqual({
      street: 'Rua Nova',
      number: null,
      complement: null,
      district: null,
      zipCode: null,
      city: 'Campinas',
      state: 'SP',
      country: null,
      ibge: null,
      reference: null,
    });
    expect(body.contacts).toEqual([{ type: 2, description1: '11 3000-1111', description2: null }]);
    request.flush({ id: '900000000000000001', code: '000002' });
    expect(created).toBe(true);
  });

  it('maps the duplicate code conflict to the code field', () => {
    fixture = TestBed.createComponent(CompanyFormDialogComponent);
    fixture.detectChanges();

    fillRequiredCompany();
    setInput('#company-form-code', '000001');
    submit();

    const request = httpTesting.expectOne('/api/v1/companies');
    request.flush(
      { error: 'COMPANY_CODE_IN_USE' },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    expect(element().querySelector('[data-field-error="code"]')?.textContent).toContain(
      'Já existe uma empresa com este código.',
    );
  });

  it('loads the company on edit, hides the company id and keeps secrets when blank', () => {
    fixture = TestBed.createComponent(CompanyFormDialogComponent);
    fixture.componentRef.setInput('companyId', '170125212778496001');
    fixture.detectChanges();
    expect(element().querySelector('[data-form="loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/companies/170125212778496001').flush(detail);
    fixture.detectChanges();

    expect(element().querySelector('#company-form-title')?.textContent).toContain('Editar empresa');
    expect(element().querySelector('#company-form-company-id-readonly')).toBeNull();
    expect((element().textContent ?? '').replace(/\s+/g, ' ')).not.toContain('170125212778496001');
    expect(
      element().querySelector<HTMLInputElement>('#company-form-corporate-name')!.value,
    ).toBe('EMPRESA TESTE LTDA');
    expect(element().textContent).toContain('CSC cadastrado. Deixe em branco para manter.');
    expect(element().textContent).toContain(
      'Client Secret cadastrado. Deixe em branco para manter.',
    );

    setInput('#company-form-corporate-name', 'EMPRESA TESTE ATUALIZADA');
    let created: boolean | undefined;
    fixture.componentInstance.saved.subscribe((value) => (created = value));
    submit();

    const request = httpTesting.expectOne('/api/v1/companies/170125212778496001');
    expect(request.request.method).toBe('PUT');
    const body = request.request.body;
    expect(body.companyId).toBeUndefined();
    expect(body.code).toBe('000001');
    expect(body.corporateName).toBe('EMPRESA TESTE ATUALIZADA');
    expect(body.csc).toBeNull();
    expect(body.cscHomolog).toBeNull();
    expect(body.siteMercadoClientSecret).toBeNull();
    expect(body.address.street).toBe('Rua Principal');
    expect(body.contacts).toEqual([
      { type: 6, description1: 'contato@empresa.example', description2: null },
    ]);
    request.flush({ id: '170125212778496001', code: '000001' });
    expect(created).toBe(false);
  });

  it('sends a new secret value when the user fills the secret field on edit', () => {
    fixture = TestBed.createComponent(CompanyFormDialogComponent);
    fixture.componentRef.setInput('companyId', '170125212778496001');
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/companies/170125212778496001').flush(detail);
    fixture.detectChanges();

    setInput('#company-form-csc', 'novo-csc');
    submit();

    const request = httpTesting.expectOne('/api/v1/companies/170125212778496001');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body.csc).toBe('novo-csc');
    request.flush({ id: '170125212778496001', code: '000001' });
  });
});
