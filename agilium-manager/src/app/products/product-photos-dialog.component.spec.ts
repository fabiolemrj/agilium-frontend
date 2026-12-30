import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProductPhotosDialogComponent } from './product-photos-dialog.component';

describe('ProductPhotosDialogComponent', () => {
  let fixture: ComponentFixture<ProductPhotosDialogComponent>;
  let httpTesting: HttpTestingController;

  const jpegBytes = new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 0x01]);
  const jpegDataUrl = `data:image/jpeg;base64,${btoa(String.fromCharCode(...jpegBytes))}`;

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 20));
    fixture.detectChanges();
  }

  function chooseFile(selector: string, file: File): void {
    const input = element().querySelector<HTMLInputElement>(selector)!;
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
  }

  function setDescription(value: string): void {
    const input = element().querySelector<HTMLInputElement>('#product-photo-description')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductPhotosDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ProductPhotosDialogComponent);
    fixture.componentRef.setInput('productId', '101');
    fixture.componentRef.setInput('productLabel', '000001 — Alpha Product');
    fixture.componentRef.setInput('canUpdate', true);
  });

  afterEach(() => httpTesting.verify());

  it('lists photos, previews the selected image and saves the description', () => {
    fixture.detectChanges();
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/products/101/photos').flush([
      { id: '9100', description: 'Frente', createdAt: '2026-12-27T10:00:00Z' },
      { id: '9101', description: null, createdAt: null },
    ]);
    fixture.detectChanges();
    expect(element().querySelector('[data-state="photo-loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/products/101/photos/9100/content').flush(jpegBytes.buffer);
    fixture.detectChanges();

    expect(element().querySelector('[data-photo-row="9100"]')?.classList.contains('selected')).toBe(
      true,
    );
    expect(element().querySelector('[data-photo-row="9101"]')?.textContent).toContain(
      'Sem descrição',
    );
    expect(element().querySelector<HTMLImageElement>('[data-photo-preview]')?.getAttribute('src')).toBe(
      jpegDataUrl,
    );
    expect(element().querySelector<HTMLInputElement>('#product-photo-description')?.value).toBe(
      'Frente',
    );

    setDescription('  Frente atualizada  ');
    element().querySelector<HTMLButtonElement>('[data-action="save-photo-description"]')!.click();
    fixture.detectChanges();

    const updated = httpTesting.expectOne('/api/v1/products/101/photos/9100');
    expect(updated.request.method).toBe('PUT');
    expect(updated.request.body).toEqual({ description: 'Frente atualizada' });
    updated.flush({ id: '9100' });
    fixture.detectChanges();
    expect(element().querySelector('[data-photo-row="9100"]')?.textContent).toContain(
      'Frente atualizada',
    );

    element().querySelector<HTMLButtonElement>('[data-photo-row="9101"] button')!.click();
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/products/101/photos/9101/content').flush(jpegBytes.buffer);
    fixture.detectChanges();
    expect(element().querySelector<HTMLInputElement>('#product-photo-description')?.value).toBe('');
  });

  it('rejects non-JPEG files and uploads new photos and replacements', async () => {
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/products/101/photos')
      .flush([{ id: '9100', description: 'Frente', createdAt: null }]);
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/products/101/photos/9100/content').flush(jpegBytes.buffer);
    fixture.detectChanges();

    chooseFile('#product-photo-new-file', new File([jpegBytes], 'foto.png', { type: 'image/png' }));
    await settle();
    httpTesting.expectNone('/api/v1/products/101/photos');
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Selecione uma imagem JPEG',
    );

    chooseFile('#product-photo-new-file', new File([jpegBytes], 'foto.jpg', { type: 'image/jpeg' }));
    await settle();
    const created = httpTesting.expectOne('/api/v1/products/101/photos');
    expect(created.request.method).toBe('POST');
    expect(created.request.body).toEqual({
      description: null,
      contentBase64: expect.stringContaining('data:image/jpeg;base64,'),
    });
    created.flush({ id: '9102' });
    fixture.detectChanges();

    httpTesting.expectOne('/api/v1/products/101/photos').flush([
      { id: '9100', description: 'Frente', createdAt: null },
      { id: '9102', description: null, createdAt: '2026-12-27T11:00:00Z' },
    ]);
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/products/101/photos/9102/content').flush(jpegBytes.buffer);
    fixture.detectChanges();
    expect(element().querySelector('[data-photo-row="9102"]')?.classList.contains('selected')).toBe(
      true,
    );

    chooseFile(
      '#product-photo-replace-file',
      new File([jpegBytes], 'nova.jpg', { type: 'image/jpeg' }),
    );
    await settle();
    const replaced = httpTesting.expectOne('/api/v1/products/101/photos/9102');
    expect(replaced.request.method).toBe('PUT');
    expect(replaced.request.body).toEqual({
      contentBase64: expect.stringContaining('data:image/jpeg;base64,'),
    });
    replaced.flush({ id: '9102' });
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/products/101/photos/9102/content').flush(jpegBytes.buffer);
    fixture.detectChanges();
    expect(element().querySelector<HTMLImageElement>('[data-photo-preview]')?.getAttribute('src')).toBe(
      jpegDataUrl,
    );
  });

  it('removes the selected photo after the legacy confirmation', () => {
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/products/101/photos')
      .flush([{ id: '9100', description: 'Frente', createdAt: null }]);
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/products/101/photos/9100/content').flush(jpegBytes.buffer);
    fixture.detectChanges();

    const originalConfirm = window.confirm;
    let confirmed = false;
    window.confirm = () => confirmed;
    try {
      element().querySelector<HTMLButtonElement>('[data-action="remove-photo"]')!.click();
      httpTesting.expectNone('/api/v1/products/101/photos/9100');

      confirmed = true;
      element().querySelector<HTMLButtonElement>('[data-action="remove-photo"]')!.click();
      fixture.detectChanges();
      const removed = httpTesting.expectOne('/api/v1/products/101/photos/9100');
      expect(removed.request.method).toBe('DELETE');
      removed.flush(null);
      fixture.detectChanges();

      httpTesting.expectOne('/api/v1/products/101/photos').flush([]);
      fixture.detectChanges();
      expect(element().textContent).toContain('Nenhuma foto cadastrada');
      expect(element().querySelector('[data-photo-preview]')).toBeNull();
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('hides mutation controls in read-only mode and shows explicit load errors', () => {
    fixture.componentRef.setInput('canUpdate', false);
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/products/101/photos')
      .flush([{ id: '9100', description: 'Frente', createdAt: null }]);
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/products/101/photos/9100/content').flush(jpegBytes.buffer);
    fixture.detectChanges();

    expect(element().querySelector<HTMLInputElement>('#product-photo-description')?.disabled).toBe(
      true,
    );
    expect(element().querySelector('#product-photo-new-file')).toBeNull();
    expect(element().querySelector('#product-photo-replace-file')).toBeNull();
    expect(element().querySelector('[data-action="remove-photo"]')).toBeNull();
    expect(element().textContent).toContain('Somente leitura');

    fixture.destroy();

    const errorFixture = TestBed.createComponent(ProductPhotosDialogComponent);
    errorFixture.componentRef.setInput('productId', '101');
    errorFixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/products/101/photos')
      .flush({ error: 'FORBIDDEN' }, { status: 403, statusText: 'Forbidden' });
    errorFixture.detectChanges();
    expect(
      (errorFixture.nativeElement as HTMLElement).querySelector('[data-state="forbidden"]')
        ?.textContent,
    ).toContain('Sem permissão para consultar fotos');
  });
});
