import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReturnReasonFormDialogComponent } from './return-reason-form-dialog.component';

describe('ReturnReasonFormDialogComponent', () => {
  let fixture: ComponentFixture<ReturnReasonFormDialogComponent>;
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
      imports: [ReturnReasonFormDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('validates the required description without calling the API', () => {
    fixture = TestBed.createComponent(ReturnReasonFormDialogComponent);
    fixture.detectChanges();

    submit();

    httpTesting.expectNone('/api/v1/returns/reasons');
    expect(element().querySelector('[data-field-error="name"]')?.textContent).toContain(
      'Informe a descrição do motivo.',
    );
  });

  it('creates a reason with the typed description and status', () => {
    fixture = TestBed.createComponent(ReturnReasonFormDialogComponent);
    fixture.detectChanges();

    const nameInput = element().querySelector<HTMLInputElement>('#reason-form-name')!;
    nameInput.value = '  DESISTÊNCIA  ';
    nameInput.dispatchEvent(new Event('input'));
    const statusSelect = element().querySelector<HTMLSelectElement>('#reason-form-status')!;
    statusSelect.value = '0';
    statusSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    let created: boolean | undefined;
    fixture.componentInstance.saved.subscribe((value) => (created = value));
    submit();

    const request = httpTesting.expectOne('/api/v1/returns/reasons');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ name: 'DESISTÊNCIA', status: 0 });
    request.flush({ id: '4701' });
    expect(created).toBe(true);
  });

  it('loads the reason on edit and saves it with PUT', () => {
    fixture = TestBed.createComponent(ReturnReasonFormDialogComponent);
    fixture.componentRef.setInput('reasonId', '4701');
    fixture.detectChanges();
    expect(element().querySelector('[data-form="loading"]')).not.toBeNull();

    httpTesting
      .expectOne('/api/v1/returns/reasons/4701')
      .flush({ id: '4701', name: 'DESISTÊNCIA', status: 0, returnCount: 3 });
    fixture.detectChanges();

    expect(element().querySelector('#reason-form-title')?.textContent).toContain('Editar motivo');
    expect(element().querySelector<HTMLInputElement>('#reason-form-name')?.value).toBe(
      'DESISTÊNCIA',
    );
    expect(element().querySelector<HTMLSelectElement>('#reason-form-status')?.value).toBe('0');

    const nameInput = element().querySelector<HTMLInputElement>('#reason-form-name')!;
    nameInput.value = 'DESISTÊNCIA DO CLIENTE';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    let created: boolean | undefined;
    fixture.componentInstance.saved.subscribe((value) => (created = value));
    submit();

    const request = httpTesting.expectOne('/api/v1/returns/reasons/4701');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ name: 'DESISTÊNCIA DO CLIENTE', status: 0 });
    request.flush({ id: '4701' });
    expect(created).toBe(false);
  });

  it('maps server field validation errors to the name field', () => {
    fixture = TestBed.createComponent(ReturnReasonFormDialogComponent);
    fixture.detectChanges();

    const nameInput = element().querySelector<HTMLInputElement>('#reason-form-name')!;
    nameInput.value = 'DESISTÊNCIA';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    submit();

    httpTesting.expectOne('/api/v1/returns/reasons').flush(
      { errors: { name: ['Name must not exceed 50 characters.'] } },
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
    fixture = TestBed.createComponent(ReturnReasonFormDialogComponent);
    fixture.detectChanges();

    const nameInput = element().querySelector<HTMLInputElement>('#reason-form-name')!;
    nameInput.value = 'DESISTÊNCIA';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    submit();

    httpTesting
      .expectOne('/api/v1/returns/reasons')
      .flush({ error: 'forbidden' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Sem permissão para salvar motivos de devolução.',
    );
  });

  it('shows a load error when the detail request fails', () => {
    fixture = TestBed.createComponent(ReturnReasonFormDialogComponent);
    fixture.componentRef.setInput('reasonId', '4701');
    fixture.detectChanges();

    httpTesting
      .expectOne('/api/v1/returns/reasons/4701')
      .flush({ error: 'not found' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    expect(element().querySelector('[data-form="load-error"]')?.textContent).toContain(
      'Não foi possível carregar o motivo. Tente novamente.',
    );
  });
});
