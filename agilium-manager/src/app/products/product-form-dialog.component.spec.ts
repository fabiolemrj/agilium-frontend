import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProductFormDialogComponent } from './product-form-dialog.component';

describe('ProductFormDialogComponent', () => {
  let fixture: ComponentFixture<ProductFormDialogComponent>;
  let httpTesting: HttpTestingController;

  const detail = {
    productId: '101',
    code: '000001',
    name: 'Alpha Product',
    classification: '2',
    type: 2,
    purchaseUnit: 'UN',
    saleUnit: 'KG',
    relation: 1,
    price: 10.5,
    minQuantity: 2,
    ncm: '09012100',
    cest: '1234567',
    sefaz: null,
    anp: null,
    serviceCode: null,
    volume: null,
    status: 1,
    stockReturns: 1,
    scale: 0,
    groupId: '10',
    subGroupId: '20',
    departmentId: '30',
    brandId: '40',
    groupName: 'Bebidas',
    subGroupName: null,
    departmentName: 'Mercearia',
    brandName: 'Marca A',
    ibptFederal: 5.5,
    ibptState: 0,
    ibptMunicipal: 0,
    ibptImported: 0,
    lastPurchasePrice: 7.25,
    averageCost: 6.75,
    barcodes: [],
    icmsCst: '00',
    icmsRate: 18,
    icmsReduction: 0,
    icmsStRate: 0,
    icmsStMva: 0,
    icmsStReduction: 0,
    ipiCst: null,
    ipiRate: 0,
    pisCst: '01',
    pisRate: 1.65,
    cofinsCst: '01',
    cofinsRate: 7.6,
    nuCfop: 5102,
    storageOrigin: 0,
  };

  const defaultUnits = [
    { sigla: 'CX', description: 'Caixa' },
    { sigla: 'KG', description: 'Quilograma' },
    { sigla: 'UN', description: 'Unidade' },
  ];
  const defaultCst = [
    { code: '00', description: 'Tributada integralmente' },
    { code: '01', description: 'Tributada com cobrança de ICMS por ST' },
  ];
  const defaultCsosn = [{ code: '102', description: 'Tributada sem permissão de crédito' }];
  const defaultDepartments = [{ id: '30', name: 'Mercearia' }];
  const defaultGroups = [{ id: '10', name: 'Bebidas' }];
  const defaultSubGroups = [{ id: '20', groupId: '10', name: 'Refrigerantes' }];
  const defaultBrands = [{ id: '40', name: 'Marca A' }];
  const defaultCfopSales = [
    { code: 5102, description: 'Venda de mercadoria' },
    { code: 5405, description: 'Venda de mercadoria sujeita a ST' },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductFormDialogComponent],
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

  function setSelect(selector: string, value: string): void {
    const select = element().querySelector<HTMLSelectElement>(selector)!;
    select.value = value;
    select.dispatchEvent(new Event('change'));
  }

  function openTab(tab: string): void {
    element().querySelector<HTMLButtonElement>(`[data-tab="${tab}"]`)!.click();
    fixture.detectChanges();
  }

  function flushLookups(
    overrides: {
      units?: unknown[];
      taxRegime?: number | null;
      cst?: unknown[];
      csosn?: unknown[];
      departments?: unknown[];
      groups?: unknown[];
      subGroups?: unknown[];
      brands?: unknown[];
      cfopSales?: unknown[];
    } = {},
  ): void {
    httpTesting.expectOne('/api/v1/products/lookups').flush({
      units: overrides.units ?? defaultUnits,
      taxRegime: overrides.taxRegime === undefined ? 3 : overrides.taxRegime,
      cst: overrides.cst ?? defaultCst,
      csosn: overrides.csosn ?? defaultCsosn,
      departments: overrides.departments ?? defaultDepartments,
      groups: overrides.groups ?? defaultGroups,
      subGroups: overrides.subGroups ?? defaultSubGroups,
      brands: overrides.brands ?? defaultBrands,
      cfopSales: overrides.cfopSales ?? defaultCfopSales,
    });
  }

  it('validates the name and submits the legacy defaults on create', () => {
    fixture = TestBed.createComponent(ProductFormDialogComponent);
    fixture.detectChanges();
    flushLookups();

    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(element().querySelector('[data-field-error="name"]')?.textContent).toContain(
      'Informe o nome',
    );
    httpTesting.expectNone('/api/v1/products');

    setInput('#product-form-name', '  Novo Produto  ');
    setInput('#product-form-price', '12.345');
    fixture.detectChanges();
    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const request = httpTesting.expectOne('/api/v1/products');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      name: 'Novo Produto',
      classification: '1',
      type: 2,
      purchaseUnit: 'UN',
      saleUnit: 'UN',
      relation: 0,
      price: 12.345,
      minQuantity: 0,
      ncm: null,
      cest: null,
      sefaz: null,
      anp: null,
      serviceCode: null,
      volume: null,
      status: 1,
      stockReturns: 1,
      scale: 0,
      groupId: null,
      subGroupId: null,
      departmentId: null,
      brandId: null,
      ibptFederal: 0,
      ibptState: 0,
      ibptMunicipal: 0,
      ibptImported: 0,
      icmsCst: null,
      icmsRate: 0,
      icmsReduction: 0,
      icmsStRate: 0,
      icmsStMva: 0,
      icmsStReduction: 0,
      ipiCst: null,
      ipiRate: 0,
      pisCst: null,
      pisRate: 0,
      cofinsCst: null,
      cofinsRate: 0,
      averageCost: 0,
      nuCfop: null,
      storageOrigin: 0,
    });

    let created: boolean | undefined;
    fixture.componentInstance.saved.subscribe((value) => (created = value));
    request.flush({ id: '301' });
    fixture.detectChanges();
    expect(created).toBe(true);
  });

  it('loads the detail on edit and preserves group references and taxes on update', () => {
    fixture = TestBed.createComponent(ProductFormDialogComponent);
    fixture.componentRef.setInput('productId', '101');
    fixture.detectChanges();
    expect(element().querySelector('[data-form="loading"]')).not.toBeNull();

    flushLookups();
    httpTesting.expectOne('/api/v1/products/101').flush(detail);
    fixture.detectChanges();

    expect(element().querySelector<HTMLInputElement>('#product-form-name')?.value).toBe(
      'Alpha Product',
    );
    expect(element().querySelector<HTMLElement>('#product-form-title')?.textContent).toBe(
      'Editar produto',
    );

    expect(element().querySelector<HTMLSelectElement>('#product-form-department')?.value).toBe('30');
    expect(element().querySelector<HTMLSelectElement>('#product-form-brand')?.value).toBe('40');
    expect(element().querySelector<HTMLInputElement>('#product-form-average-cost')?.value).toBe('6.75');
    const lastPurchase = element().querySelector<HTMLInputElement>('#product-form-last-purchase');
    expect(lastPurchase?.value).toBe('7.25');
    expect(lastPurchase?.disabled).toBe(true);

    openTab('taxes');
    expect(element().querySelector<HTMLSelectElement>('#product-form-icms-cst')?.value).toBe('00');
    expect(element().querySelector<HTMLInputElement>('#product-form-icms-rate')?.value).toBe('18');
    expect(element().querySelector<HTMLInputElement>('#product-form-pis-rate')?.value).toBe('1.65');
    expect(element().querySelector<HTMLSelectElement>('#product-form-cfop')?.value).toBe('5102');
    expect(element().querySelector<HTMLSelectElement>('#product-form-origin')?.value).toBe('0');

    openTab('general');
    setInput('#product-form-name', 'Alpha Updated');
    fixture.detectChanges();
    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const request = httpTesting.expectOne('/api/v1/products/101');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toMatchObject({
      name: 'Alpha Updated',
      classification: '2',
      type: 2,
      purchaseUnit: 'UN',
      saleUnit: 'KG',
      price: 10.5,
      groupId: '10',
      subGroupId: '20',
      departmentId: '30',
      brandId: '40',
      ibptFederal: 5.5,
      icmsCst: '00',
      icmsRate: 18,
      icmsStMva: 0,
      ipiCst: null,
      pisCst: '01',
      pisRate: 1.65,
      cofinsCst: '01',
      cofinsRate: 7.6,
      averageCost: 6.75,
      nuCfop: 5102,
      storageOrigin: 0,
    });
    expect(request.request.body).not.toHaveProperty('lastPurchasePrice');
    request.flush({ id: '101' });
  });

  it('edits cost, cfop, origin, department and brand and keeps last purchase price read-only', () => {
    fixture = TestBed.createComponent(ProductFormDialogComponent);
    fixture.componentRef.setInput('productId', '101');
    fixture.detectChanges();
    flushLookups();
    httpTesting.expectOne('/api/v1/products/101').flush(detail);
    fixture.detectChanges();

    setInput('#product-form-average-cost', '9.99');
    setSelect('#product-form-department', '30');
    setSelect('#product-form-brand', '40');
    fixture.detectChanges();

    openTab('taxes');
    const cfopOptions = Array.from(
      element().querySelectorAll<HTMLSelectElement>('#product-form-cfop option'),
    ).map((option) => ({
      value: option.value,
      label: option.textContent?.trim(),
    }));
    expect(cfopOptions).toEqual([
      { value: '', label: 'Selecione' },
      { value: '5102', label: '5102 - Venda de mercadoria' },
      { value: '5405', label: '5405 - Venda de mercadoria sujeita a ST' },
    ]);
    setSelect('#product-form-cfop', '5405');
    const originOptions = Array.from(
      element().querySelectorAll<HTMLSelectElement>('#product-form-origin option'),
    ).map((option) => option.textContent?.trim());
    expect(originOptions).toEqual([
      'Nacional',
      'Estrangeira Importação Direta',
      'Estrangeira Adquirida Brasil',
    ]);
    setSelect('#product-form-origin', '2');
    fixture.detectChanges();

    openTab('general');
    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const request = httpTesting.expectOne('/api/v1/products/101');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toMatchObject({
      averageCost: 9.99,
      nuCfop: 5405,
      storageOrigin: 2,
      departmentId: '30',
      brandId: '40',
    });
    request.flush({ id: '101' });
  });

  it('rejects a negative average cost without calling the API', () => {
    fixture = TestBed.createComponent(ProductFormDialogComponent);
    fixture.detectChanges();
    flushLookups();
    fixture.detectChanges();

    setInput('#product-form-name', 'Produto');
    setInput('#product-form-average-cost', '-1');
    fixture.detectChanges();
    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    httpTesting.expectNone('/api/v1/products');
    expect(element().querySelector('[data-field-error="averageCost"]')?.textContent).toContain(
      'igual ou maior que zero',
    );
  });

  it('rejects an invalid cfop typed in the free-text fallback', () => {
    fixture = TestBed.createComponent(ProductFormDialogComponent);
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/products/lookups').flush(
      { error: 'unavailable' },
      { status: 503, statusText: 'Service Unavailable' },
    );
    fixture.detectChanges();

    setInput('#product-form-name', 'Produto');
    openTab('taxes');
    fixture.detectChanges();
    setInput('#product-form-cfop', '12345');
    fixture.detectChanges();
    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    httpTesting.expectNone('/api/v1/products');
    expect(element().querySelector('[data-field-error="nuCfop"]')?.textContent).toContain(
      'CFOP de venda válido',
    );
  });

  it('keeps current department, brand and cfop selectable when the lookup omits them', () => {
    fixture = TestBed.createComponent(ProductFormDialogComponent);
    fixture.componentRef.setInput('productId', '101');
    fixture.detectChanges();
    flushLookups({ departments: [], brands: [], cfopSales: [] });
    httpTesting.expectOne('/api/v1/products/101').flush(detail);
    fixture.detectChanges();

    const department = element().querySelector<HTMLSelectElement>('#product-form-department')!;
    expect(Array.from(department.options).map((option) => option.value)).toEqual(['', '30']);
    expect(department.value).toBe('30');
    expect(Array.from(department.options)[1].textContent?.trim()).toBe('Mercearia');

    const brand = element().querySelector<HTMLSelectElement>('#product-form-brand')!;
    expect(Array.from(brand.options).map((option) => option.value)).toEqual(['', '40']);
    expect(brand.value).toBe('40');

    openTab('taxes');
    const cfop = element().querySelector<HTMLSelectElement>('#product-form-cfop')!;
    expect(Array.from(cfop.options).map((option) => option.value)).toEqual(['', '5102']);
    expect(cfop.value).toBe('5102');
  });

  it('feeds the group and subgroup combos and clears the subgroup when the group changes', () => {
    fixture = TestBed.createComponent(ProductFormDialogComponent);
    fixture.componentRef.setInput('productId', '101');
    fixture.detectChanges();
    flushLookups({
      groups: [
        { id: '10', name: 'Bebidas' },
        { id: '11', name: 'Limpeza' },
      ],
      subGroups: [
        { id: '20', groupId: '10', name: 'Refrigerantes' },
        { id: '21', groupId: '11', name: 'Sabão em pó' },
      ],
    });
    httpTesting.expectOne('/api/v1/products/101').flush(detail);
    fixture.detectChanges();

    const group = element().querySelector<HTMLSelectElement>('#product-form-group')!;
    expect(Array.from(group.options).map((option) => option.textContent?.trim())).toEqual([
      'Selecione',
      'Bebidas',
      'Limpeza',
    ]);
    expect(group.value).toBe('10');

    const subGroup = element().querySelector<HTMLSelectElement>('#product-form-subgroup')!;
    expect(Array.from(subGroup.options).map((option) => option.value)).toEqual(['', '20']);
    expect(subGroup.value).toBe('20');

    setSelect('#product-form-group', '11');
    fixture.detectChanges();

    const updatedSubGroup = element().querySelector<HTMLSelectElement>('#product-form-subgroup')!;
    expect(Array.from(updatedSubGroup.options).map((option) => option.value)).toEqual(['', '21']);
    expect(updatedSubGroup.value).toBe('');

    setSelect('#product-form-subgroup', '21');
    fixture.detectChanges();
    setInput('#product-form-name', 'Alpha Updated');
    fixture.detectChanges();
    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const request = httpTesting.expectOne('/api/v1/products/101');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toMatchObject({ groupId: '11', subGroupId: '21' });
    request.flush({ id: '101' });
  });

  it('keeps the current group selectable when the lookup omits it', () => {
    fixture = TestBed.createComponent(ProductFormDialogComponent);
    fixture.componentRef.setInput('productId', '101');
    fixture.detectChanges();
    flushLookups({ groups: [], subGroups: [] });
    httpTesting.expectOne('/api/v1/products/101').flush(detail);
    fixture.detectChanges();

    const group = element().querySelector<HTMLSelectElement>('#product-form-group')!;
    expect(Array.from(group.options).map((option) => option.value)).toEqual(['', '10']);
    expect(group.value).toBe('10');
    expect(Array.from(group.options)[1].textContent?.trim()).toBe('Bebidas');

    const subGroup = element().querySelector<HTMLSelectElement>('#product-form-subgroup')!;
    expect(Array.from(subGroup.options).map((option) => option.value)).toEqual(['', '20']);
    expect(subGroup.value).toBe('20');
  });

  it('feeds the unit combos from the registry lookup', () => {
    fixture = TestBed.createComponent(ProductFormDialogComponent);
    fixture.detectChanges();
    flushLookups();
    fixture.detectChanges();

    const purchaseUnit = element().querySelector<HTMLSelectElement>(
      '#product-form-purchase-unit',
    )!;
    expect(purchaseUnit).not.toBeNull();
    expect(purchaseUnit.value).toBe('UN');
    const options = Array.from(purchaseUnit.options).map((option) => ({
      value: option.value,
      label: option.textContent?.trim(),
    }));
    expect(options).toEqual([
      { value: '', label: 'Selecione' },
      { value: 'CX', label: 'Caixa' },
      { value: 'KG', label: 'Quilograma' },
      { value: 'UN', label: 'Unidade' },
    ]);

    const saleUnit = element().querySelector<HTMLSelectElement>('#product-form-sale-unit')!;
    expect(saleUnit.value).toBe('UN');
    saleUnit.value = 'CX';
    saleUnit.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    setInput('#product-form-name', 'Produto em caixa');
    fixture.detectChanges();
    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const request = httpTesting.expectOne('/api/v1/products');
    expect(request.request.body).toMatchObject({ purchaseUnit: 'UN', saleUnit: 'CX' });
    request.flush({ id: '302' });
  });

  it('shows the fiscal code and tax sections in sub-tabs and submits the chosen taxes', () => {
    fixture = TestBed.createComponent(ProductFormDialogComponent);
    fixture.detectChanges();
    flushLookups();
    fixture.detectChanges();

    expect(element().querySelector('[data-panel="general"]')).not.toBeNull();
    expect(element().querySelector('[data-panel="fiscal"]')).toBeNull();
    expect(element().querySelector('[data-panel="taxes"]')).toBeNull();

    openTab('fiscal');
    expect(element().querySelector('[data-panel="fiscal"]')).not.toBeNull();
    expect(element().querySelector('#product-form-ncm')).not.toBeNull();
    expect(element().querySelector('#product-form-cest')).not.toBeNull();
    expect(element().querySelector('#product-form-sefaz')).not.toBeNull();
    expect(element().querySelector('#product-form-service-code')).not.toBeNull();
    expect(element().querySelector('#product-form-anp')).not.toBeNull();
    const fiscalLabels = Array.from(element().querySelectorAll('[data-panel="fiscal"] label')).map(
      (label) => (label.textContent ?? '').trim().split('\n')[0].trim(),
    );
    expect(fiscalLabels).toEqual([
      'Código NCM',
      'Código CEST',
      'Código Sefaz',
      'Código de serviço',
      'Código ANP',
    ]);
    setInput('#product-form-ncm', '09012100');
    setInput('#product-form-cest', '1234567');

    openTab('taxes');
    expect(element().querySelector('[data-panel="taxes"]')).not.toBeNull();
    const icmsSelect = element().querySelector<HTMLSelectElement>('#product-form-icms-cst')!;
    expect(element().querySelector('[data-panel="taxes"]')?.textContent).toContain('CST ICMS');
    expect(Array.from(icmsSelect.options).map((option) => option.value)).toEqual(['', '00', '01']);
    expect(Array.from(icmsSelect.options).map((option) => option.textContent?.trim())).toEqual([
      'Selecione',
      '00 - Tributada integralmente',
      '01 - Tributada com cobrança de ICMS por ST',
    ]);

    setSelect('#product-form-icms-cst', '00');
    setInput('#product-form-icms-rate', '18');
    setInput('#product-form-icms-reduction', '33.33');
    setInput('#product-form-icms-st-rate', '18');
    setInput('#product-form-icms-st-mva', '40.5');
    setInput('#product-form-icms-st-reduction', '10');
    setSelect('#product-form-ipi-cst', '01');
    setInput('#product-form-ipi-rate', '5');
    setSelect('#product-form-pis-cst', '00');
    setInput('#product-form-pis-rate', '1.65');
    setSelect('#product-form-cofins-cst', '01');
    setInput('#product-form-cofins-rate', '7.6');
    fixture.detectChanges();

    openTab('general');
    setInput('#product-form-name', 'Produto tributado');
    fixture.detectChanges();
    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const request = httpTesting.expectOne('/api/v1/products');
    expect(request.request.body).toMatchObject({
      ncm: '09012100',
      cest: '1234567',
      icmsCst: '00',
      icmsRate: 18,
      icmsReduction: 33.33,
      icmsStRate: 18,
      icmsStMva: 40.5,
      icmsStReduction: 10,
      ipiCst: '01',
      ipiRate: 5,
      pisCst: '00',
      pisRate: 1.65,
      cofinsCst: '01',
      cofinsRate: 7.6,
    });
    request.flush({ id: '303' });
  });

  it('uses the CSOSN list for ICMS when the company is not in the normal tax regime', () => {
    fixture = TestBed.createComponent(ProductFormDialogComponent);
    fixture.detectChanges();
    flushLookups({ taxRegime: 1 });
    fixture.detectChanges();

    openTab('taxes');
    expect(element().querySelector('[data-panel="taxes"]')?.textContent).toContain('CSOSN ICMS');
    const icmsSelect = element().querySelector<HTMLSelectElement>('#product-form-icms-cst')!;
    expect(Array.from(icmsSelect.options).map((option) => option.value)).toEqual(['', '102']);
    expect(Array.from(icmsSelect.options).map((option) => option.textContent?.trim())).toEqual([
      'Selecione',
      '102 - Tributada sem permissão de crédito',
    ]);
  });

  it('keeps the current unit and tax code selectable when the lookup omits them', () => {
    fixture = TestBed.createComponent(ProductFormDialogComponent);
    fixture.componentRef.setInput('productId', '101');
    fixture.detectChanges();
    flushLookups({ units: [{ sigla: 'CX', description: 'Caixa' }], cst: [], csosn: [] });
    httpTesting.expectOne('/api/v1/products/101').flush(detail);
    fixture.detectChanges();

    const purchaseUnit = element().querySelector<HTMLSelectElement>(
      '#product-form-purchase-unit',
    )!;
    expect(Array.from(purchaseUnit.options).map((option) => option.value)).toEqual([
      '',
      'CX',
      'UN',
      'KG',
    ]);
    expect(purchaseUnit.value).toBe('UN');

    openTab('taxes');
    const icmsSelect = element().querySelector<HTMLSelectElement>('#product-form-icms-cst')!;
    expect(Array.from(icmsSelect.options).map((option) => option.value)).toEqual(['', '00']);
    expect(icmsSelect.value).toBe('00');
  });

  it('switches to the section of the first validation error', () => {
    fixture = TestBed.createComponent(ProductFormDialogComponent);
    fixture.detectChanges();
    flushLookups();
    fixture.detectChanges();

    setInput('#product-form-name', 'Produto com erro');
    openTab('taxes');
    setInput('#product-form-icms-rate', '-1');
    openTab('general');
    fixture.detectChanges();

    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    httpTesting.expectNone('/api/v1/products');
    expect(element().querySelector('[data-panel="taxes"]')).not.toBeNull();
    expect(element().querySelector('[data-field-error="icmsRate"]')?.textContent).toContain(
      'igual ou maior que zero',
    );
  });

  it('falls back to text inputs when the lookup fails', () => {
    fixture = TestBed.createComponent(ProductFormDialogComponent);
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/products/lookups')
      .flush({}, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();

    expect(element().querySelector('#product-form-purchase-unit')?.tagName).toBe('INPUT');
    expect(element().querySelector('#product-form-sale-unit')?.tagName).toBe('INPUT');
    expect(element().querySelector('[data-lookups="unavailable"]')?.textContent).toContain(
      'informe a sigla manualmente',
    );

    openTab('taxes');
    expect(element().querySelector('#product-form-icms-cst')?.tagName).toBe('INPUT');
    expect(element().querySelector('#product-form-ipi-cst')?.tagName).toBe('INPUT');
    expect(element().querySelector('#product-form-pis-cst')?.tagName).toBe('INPUT');
    expect(element().querySelector('#product-form-cofins-cst')?.tagName).toBe('INPUT');
  });

  it('maps server validation and permission errors', () => {
    fixture = TestBed.createComponent(ProductFormDialogComponent);
    fixture.detectChanges();
    flushLookups();

    setInput('#product-form-name', 'Produto');
    fixture.detectChanges();
    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    httpTesting
      .expectOne('/api/v1/products')
      .flush(
        { errors: { name: ['Name is required.'] } },
        { status: 400, statusText: 'Bad Request' },
      );
    fixture.detectChanges();
    expect(element().querySelector('[data-field-error="name"]')?.textContent).toContain(
      'Valor inválido',
    );

    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/products')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Sem permissão para salvar produtos',
    );
  });
});
