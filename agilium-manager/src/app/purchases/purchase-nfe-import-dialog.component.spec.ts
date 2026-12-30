import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NFeImportPreview } from './purchase-directory.models';
import { PurchaseNFeImportDialogComponent } from './purchase-nfe-import-dialog.component';

describe('PurchaseNFeImportDialogComponent', () => {
  let fixture: ComponentFixture<PurchaseNFeImportDialogComponent>;
  let httpTesting: HttpTestingController;
  let importedId: string | null;
  let cancelled: boolean;

  const xml =
    '<nfeProc><NFe><infNFe Id="NFe43230714239748000156550010000131081557406941" /></NFe></nfeProc>';

  const basePreview: NFeImportPreview = {
    accessKey: '43230714239748000156550010000131081557406941',
    number: '13108',
    series: '1',
    model: '55',
    issuedAt: '2023-07-25T00:00:00',
    supplierDocument: '14239748000156',
    supplierName: 'JR INDUSTRIA E COMERCIO',
    supplierTradeName: 'JR EMBALAGEM',
    supplier: { id: '501', name: 'Distribuidora Alfa', document: '14239748000156' },
    recipientDocument: '50488395000191',
    recipientName: 'HAPPY BIRTHDAY FESTAS LTDA',
    companyDocumentMatches: true,
    duplicatePurchaseId: null,
    duplicatePurchaseCode: null,
    totalProducts: 87.28,
    total: 99.28,
    itemsCount: 2,
    matchedItemsCount: 1,
    pendingItemsCount: 1,
    items: [
      {
        number: 1,
        supplierCode: 'BK26',
        description: 'SACOLA PRETA',
        unit: 'PAC',
        ean: '7890000000011',
        quantity: 2,
        unitPrice: 36.142,
        total: 72.28,
        productId: '801',
        productCode: '000001',
        productName: 'Gasolina Comum',
        matchedBy: 'ean',
        relation: 1,
        costPrice: 36.142,
      },
      {
        number: 2,
        supplierCode: 'NOVO',
        description: 'PRODUTO NOVO',
        unit: 'UN',
        ean: null,
        quantity: 1,
        unitPrice: 5,
        total: 5,
        productId: null,
        productCode: null,
        productName: null,
        matchedBy: null,
        relation: 1,
        costPrice: 5,
      },
    ],
  };

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 20));
    fixture.detectChanges();
  }

  function chooseFile(content: string, name = 'nota.xml'): void {
    const input = element().querySelector<HTMLInputElement>('#nfe-file')!;
    Object.defineProperty(input, 'files', {
      value: [new File([content], name, { type: 'text/xml' })],
      configurable: true,
    });
    input.dispatchEvent(new Event('change'));
  }

  async function previewWith(preview: NFeImportPreview): Promise<void> {
    chooseFile(xml);
    await settle();
    const request = httpTesting.expectOne('/api/v1/purchases/import-nfe/preview');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ xml });
    request.flush(preview);
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PurchaseNFeImportDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    importedId = null;
    cancelled = false;
    fixture = TestBed.createComponent(PurchaseNFeImportDialogComponent);
    fixture.componentInstance.imported.subscribe((id) => (importedId = id));
    fixture.componentInstance.cancelled.subscribe(() => (cancelled = true));
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('reads the XML, shows the preview and imports the purchase', async () => {
    await previewWith(basePreview);

    const text = element().textContent ?? '';
    expect(text).toContain('Importar XML da NFe');
    expect(text).toContain('JR INDUSTRIA E COMERCIO');
    expect(text).toContain('Distribuidora Alfa');
    expect(text).toContain('Nº 13108 · Série 1');
    expect(text).toContain('25/07/2023');
    expect(text).toContain('2 item(ns) · 1 com produto vinculado · 1 produto(s) pendente(s)');
    expect(text).toContain('Produto não cadastrado');
    expect(element().querySelector('[data-import-item="1"]')?.textContent).toContain('000001');
    expect(element().querySelector('[data-import="create-supplier"]')).toBeNull();

    const confirm = element().querySelector<HTMLButtonElement>('[data-action="confirm-import"]')!;
    expect(confirm.disabled).toBe(false);
    confirm.click();
    fixture.detectChanges();

    const importRequest = httpTesting.expectOne('/api/v1/purchases/import-nfe');
    expect(importRequest.request.method).toBe('POST');
    expect(importRequest.request.body).toEqual({
      xml,
      createSupplier: false,
      acceptForeignCompany: false,
    });
    importRequest.flush({ id: '9501' });
    fixture.detectChanges();

    expect(importedId).toBe('9501');
  });

  it('requires supplier creation and foreign company confirmation', async () => {
    await previewWith({
      ...basePreview,
      supplier: null,
      companyDocumentMatches: false,
      recipientDocument: '12345678000199',
    });

    expect(element().textContent).toContain('Não cadastrado');
    expect(element().querySelector('[data-import="foreign-company"]')?.textContent).toContain(
      'não é o da empresa logada',
    );

    const confirm = element().querySelector<HTMLButtonElement>('[data-action="confirm-import"]')!;
    expect(confirm.disabled).toBe(true);

    const createSupplier = element().querySelector<HTMLInputElement>(
      '[data-import="create-supplier"]',
    )!;
    createSupplier.checked = true;
    createSupplier.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(confirm.disabled).toBe(true);

    const acceptForeign = element().querySelector<HTMLInputElement>(
      '[data-import="accept-foreign-company"]',
    )!;
    acceptForeign.checked = true;
    acceptForeign.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(confirm.disabled).toBe(false);

    confirm.click();
    fixture.detectChanges();
    const importRequest = httpTesting.expectOne('/api/v1/purchases/import-nfe');
    expect(importRequest.request.body).toEqual({
      xml,
      createSupplier: true,
      acceptForeignCompany: true,
    });
    importRequest.flush({ id: '9502' });
    fixture.detectChanges();

    expect(importedId).toBe('9502');
  });

  it('blocks an NFe that was already imported', async () => {
    await previewWith({
      ...basePreview,
      duplicatePurchaseId: '9001',
      duplicatePurchaseCode: '000106',
    });

    expect(element().querySelector('[data-import="duplicate"]')?.textContent).toContain(
      'compra 000106',
    );
    const confirm = element().querySelector<HTMLButtonElement>('[data-action="confirm-import"]')!;
    expect(confirm.disabled).toBe(true);
  });

  it('shows an invalid XML error without keeping the preview', async () => {
    chooseFile(xml);
    await settle();
    httpTesting
      .expectOne('/api/v1/purchases/import-nfe/preview')
      .flush(
        { errors: { xml: ['XML is not valid.'] } },
        { status: 400, statusText: 'Bad Request' },
      );
    fixture.detectChanges();

    expect(element().querySelector('[data-import="error"]')?.textContent).toContain(
      'não é um XML de NF-e válido',
    );
    expect(element().querySelector('[data-action="confirm-import"]')).toBeNull();
  });

  it('maps import conflicts to friendly messages', async () => {
    await previewWith(basePreview);

    element().querySelector<HTMLButtonElement>('[data-action="confirm-import"]')!.click();
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/purchases/import-nfe')
      .flush(
        { error: 'PURCHASE_INVOICE_KEY_IN_USE' },
        { status: 409, statusText: 'Conflict' },
      );
    fixture.detectChanges();

    expect(element().querySelector('[data-import="error"]')?.textContent).toContain(
      'já foi importada em outra compra',
    );
    expect(importedId).toBeNull();
  });

  it('rejects an empty file without calling the API', async () => {
    chooseFile('', 'vazio.xml');
    await settle();

    expect(element().querySelector('[data-import="error"]')?.textContent).toContain('está vazio');
    httpTesting.expectNone('/api/v1/purchases/import-nfe/preview');
  });

  it('cancels the dialog', () => {
    element().querySelector<HTMLButtonElement>('.modal-close')!.click();
    expect(cancelled).toBe(true);
  });
});
