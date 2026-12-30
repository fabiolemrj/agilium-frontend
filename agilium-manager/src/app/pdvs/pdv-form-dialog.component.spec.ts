import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PdvFormDialogComponent } from './pdv-form-dialog.component';

describe('PdvFormDialogComponent', () => {
  let fixture: ComponentFixture<PdvFormDialogComponent>;
  let httpTesting: HttpTestingController;

  const detail = {
    pdvId: '6001',
    code: '000001',
    name: 'PDV001',
    status: 1,
    stockId: '501',
    stockName: 'Principal',
    machineName: 'MAQ-A',
    certificatePath: 'C:\\cert\\pdv001.pfx',
    hasCertificatePassword: true,
    printerName: 'EPSON',
    printerPort: 'USB001',
    usesDrawer: 1,
    scaleModel: 2,
    scaleHandshake: 1,
    scaleParity: 0,
    scaleStopBits: 0,
    scaleDataBits: 8,
    scaleBaudRate: 9600,
    scalePort: 'COM2',
  };

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function flushLookups(): void {
    httpTesting
      .expectOne('/api/v1/pdvs/lookups')
      .flush({ stocks: [{ id: '501', name: 'Principal' }] });
    fixture.detectChanges();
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

  function submit(): void {
    element()
      .querySelector<HTMLFormElement>('form[aria-label="Dados do PDV"]')!
      .dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PdvFormDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('validates name, stock and the drawer rule before calling the API', () => {
    fixture = TestBed.createComponent(PdvFormDialogComponent);
    fixture.detectChanges();
    flushLookups();

    submit();
    expect(element().querySelector('[data-field-error="name"]')?.textContent).toContain(
      'Informe a descrição do PDV.',
    );
    expect(element().querySelector('[data-field-error="stockId"]')?.textContent).toContain(
      'Selecione o estoque do PDV.',
    );

    setInput('#pdv-form-name', 'PDV900');
    setSelect('#pdv-form-stock', '501');
    openTab('peripherals');
    setSelect('#pdv-form-uses-drawer', '1');
    fixture.detectChanges();
    submit();

    httpTesting.expectNone('/api/v1/pdvs');
    expect(element().querySelector('[data-panel="peripherals"]')).not.toBeNull();
    expect(element().querySelector('[data-field-error="printerPort"]')?.textContent).toContain(
      'informe a porta da impressora de cupom',
    );
  });

  it('rejects a non numeric code locally', () => {
    fixture = TestBed.createComponent(PdvFormDialogComponent);
    fixture.detectChanges();
    flushLookups();

    setInput('#pdv-form-name', 'PDV900');
    setSelect('#pdv-form-stock', '501');
    setInput('#pdv-form-code', 'A1');
    fixture.detectChanges();
    submit();

    httpTesting.expectNone('/api/v1/pdvs');
    expect(element().querySelector('[data-field-error="code"]')?.textContent).toContain(
      'até 6 dígitos numéricos',
    );
  });

  it('submits the peripherals and balance defaults on create', () => {
    fixture = TestBed.createComponent(PdvFormDialogComponent);
    fixture.detectChanges();
    flushLookups();

    setInput('#pdv-form-name', '  PDV900  ');
    setSelect('#pdv-form-stock', '501');
    openTab('peripherals');
    setInput('#pdv-form-printer-name', '  Bematech  ');
    setSelect('#pdv-form-scale-port', 'COM3');
    setSelect('#pdv-form-scale-baud-rate', '9600');
    setSelect('#pdv-form-scale-data-bits', '8');
    fixture.detectChanges();

    let created: boolean | undefined;
    fixture.componentInstance.saved.subscribe((value) => (created = value));
    submit();

    const request = httpTesting.expectOne('/api/v1/pdvs');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      code: null,
      name: 'PDV900',
      status: 1,
      stockId: '501',
      certificatePath: null,
      certificatePassword: null,
      printerName: 'Bematech',
      printerPort: null,
      usesDrawer: 0,
      scaleModel: -1,
      scaleHandshake: -1,
      scaleParity: -1,
      scaleStopBits: -1,
      scaleDataBits: 8,
      scaleBaudRate: 9600,
      scalePort: 'COM3',
    });
    request.flush({ id: '6100' });
    expect(created).toBe(true);
  });

  it('loads the detail on edit and keeps the stored password when the field is blank', () => {
    fixture = TestBed.createComponent(PdvFormDialogComponent);
    fixture.componentRef.setInput('pdvId', '6001');
    fixture.detectChanges();
    expect(element().querySelector('[data-form="loading"]')).not.toBeNull();

    flushLookups();
    httpTesting.expectOne('/api/v1/pdvs/6001').flush(detail);
    fixture.detectChanges();

    expect(element().querySelector('#pdv-form-title')?.textContent).toContain('Editar PDV');
    expect(element().querySelector<HTMLInputElement>('#pdv-form-name')?.value).toBe('PDV001');
    expect(element().querySelector<HTMLInputElement>('#pdv-form-machine')?.value).toBe('MAQ-A');
    expect(element().querySelector<HTMLSelectElement>('#pdv-form-stock')?.value).toBe('501');
    expect(element().querySelector<HTMLInputElement>('#pdv-form-clear-password')).not.toBeNull();

    openTab('peripherals');
    expect(element().querySelector<HTMLInputElement>('#pdv-form-printer-name')?.value).toBe(
      'EPSON',
    );
    expect(element().querySelector<HTMLInputElement>('#pdv-form-printer-port')?.value).toBe(
      'USB001',
    );
    expect(element().querySelector<HTMLSelectElement>('#pdv-form-uses-drawer')?.value).toBe('1');
    expect(element().querySelector<HTMLInputElement>('#pdv-form-scale-model')?.value).toBe('2');
    expect(element().querySelector<HTMLSelectElement>('#pdv-form-scale-handshake')?.value).toBe(
      '1',
    );
    expect(element().querySelector<HTMLSelectElement>('#pdv-form-scale-parity')?.value).toBe('0');
    expect(element().querySelector<HTMLSelectElement>('#pdv-form-scale-stop-bits')?.value).toBe(
      '0',
    );
    expect(element().querySelector<HTMLSelectElement>('#pdv-form-scale-data-bits')?.value).toBe(
      '8',
    );
    expect(element().querySelector<HTMLSelectElement>('#pdv-form-scale-baud-rate')?.value).toBe(
      '9600',
    );
    expect(element().querySelector<HTMLSelectElement>('#pdv-form-scale-port')?.value).toBe('COM2');

    let created: boolean | undefined;
    fixture.componentInstance.saved.subscribe((value) => (created = value));
    submit();

    const request = httpTesting.expectOne('/api/v1/pdvs/6001');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      code: '000001',
      name: 'PDV001',
      status: 1,
      stockId: '501',
      certificatePath: 'C:\\cert\\pdv001.pfx',
      certificatePassword: null,
      printerName: 'EPSON',
      printerPort: 'USB001',
      usesDrawer: 1,
      scaleModel: 2,
      scaleHandshake: 1,
      scaleParity: 0,
      scaleStopBits: 0,
      scaleDataBits: 8,
      scaleBaudRate: 9600,
      scalePort: 'COM2',
    });
    request.flush({ id: '6001' });
    expect(created).toBe(false);
  });

  it('sends a typed password and an empty string when the stored password is cleared', () => {
    fixture = TestBed.createComponent(PdvFormDialogComponent);
    fixture.componentRef.setInput('pdvId', '6001');
    fixture.detectChanges();
    flushLookups();
    httpTesting.expectOne('/api/v1/pdvs/6001').flush(detail);
    fixture.detectChanges();

    setInput('#pdv-form-certificate-password', 'nova-senha');
    fixture.detectChanges();
    submit();
    const firstRequest = httpTesting.expectOne('/api/v1/pdvs/6001');
    expect(firstRequest.request.body).toMatchObject({ certificatePassword: 'nova-senha' });
    firstRequest.flush({ id: '6001' });

    const checkbox = element().querySelector<HTMLInputElement>('#pdv-form-clear-password')!;
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(
      element().querySelector<HTMLInputElement>('#pdv-form-certificate-password')?.disabled,
    ).toBe(true);

    submit();
    const secondRequest = httpTesting.expectOne('/api/v1/pdvs/6001');
    expect(secondRequest.request.body).toMatchObject({ certificatePassword: '' });
    secondRequest.flush({ id: '6001' });
  });

  it('maps the duplicated code conflict to the code field', () => {
    fixture = TestBed.createComponent(PdvFormDialogComponent);
    fixture.detectChanges();
    flushLookups();

    setInput('#pdv-form-name', 'PDV900');
    setSelect('#pdv-form-stock', '501');
    setInput('#pdv-form-code', '000001');
    fixture.detectChanges();
    submit();

    httpTesting
      .expectOne('/api/v1/pdvs')
      .flush({ error: 'PDV_CODE_IN_USE' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();

    expect(element().querySelector('[data-field-error="code"]')?.textContent).toContain(
      'Já existe um PDV com este código.',
    );
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Corrija os campos destacados.',
    );
  });

  it('shows the permission message when the save is denied', () => {
    fixture = TestBed.createComponent(PdvFormDialogComponent);
    fixture.detectChanges();
    flushLookups();

    setInput('#pdv-form-name', 'PDV900');
    setSelect('#pdv-form-stock', '501');
    fixture.detectChanges();
    submit();

    httpTesting
      .expectOne('/api/v1/pdvs')
      .flush({ error: 'forbidden' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Sem permissão para salvar PDVs.',
    );
  });

  it('shows a load error when the detail request fails', () => {
    fixture = TestBed.createComponent(PdvFormDialogComponent);
    fixture.componentRef.setInput('pdvId', '6001');
    fixture.detectChanges();
    flushLookups();

    httpTesting
      .expectOne('/api/v1/pdvs/6001')
      .flush({ error: 'not found' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    expect(element().querySelector('[data-form="load-error"]')?.textContent).toContain(
      'Não foi possível carregar o PDV. Tente novamente.',
    );
  });
});
