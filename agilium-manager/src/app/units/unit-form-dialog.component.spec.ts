import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UnitFormDialogComponent } from './unit-form-dialog.component';

describe('UnitFormDialogComponent', () => {
  let fixture: ComponentFixture<UnitFormDialogComponent>;
  let httpTesting: HttpTestingController;
  let saved: boolean | undefined;
  let cancelled: boolean;

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function setInput(selector: string, value: string): void {
    const input = element().querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function setSelect(selector: string, value: string): void {
    const select = element().querySelector<HTMLSelectElement>(selector)!;
    select.value = value;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  function submit(): void {
    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UnitFormDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    saved = undefined;
    cancelled = false;
    fixture = TestBed.createComponent(UnitFormDialogComponent);
    fixture.componentInstance.saved.subscribe((value) => (saved = value));
    fixture.componentInstance.cancelled.subscribe(() => (cancelled = true));
  });

  afterEach(() => httpTesting.verify());

  it('validates and creates a unit normalizing the sigla', () => {
    fixture.detectChanges();
    expect(element().textContent).toContain('Nova unidade');

    submit();
    httpTesting.expectNone('/api/v1/units');
    expect(element().querySelector('[data-field-error="sigla"]')?.textContent).toContain(
      'Informe a sigla',
    );

    setInput('#unit-form-sigla', '  pc ');
    submit();
    expect(element().querySelector('[data-field-error="description"]')?.textContent).toContain(
      'Informe a descrição',
    );

    setInput('#unit-form-description', '  Peça  ');
    submit();
    const created = httpTesting.expectOne('/api/v1/units');
    expect(created.request.method).toBe('POST');
    expect(created.request.body).toEqual({
      sigla: 'PC',
      description: 'Peça',
      status: 1,
    });
    created.flush({ id: '305' });
    expect(saved).toBe(true);
  });

  it('loads the detail and saves changes with PUT', () => {
    fixture.componentRef.setInput('unitId', '302');
    fixture.detectChanges();
    expect(element().querySelector('[data-form="loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/units/302').flush({
      unitId: '302',
      sigla: 'KG',
      description: 'Quilograma',
      status: 0,
    });
    fixture.detectChanges();

    expect(element().textContent).toContain('Editar unidade');
    expect(element().querySelector<HTMLInputElement>('#unit-form-sigla')?.value).toBe('KG');
    expect(element().querySelector<HTMLInputElement>('#unit-form-description')?.value).toBe(
      'Quilograma',
    );
    expect(element().querySelector<HTMLSelectElement>('#unit-form-status')?.value).toBe('0');

    setInput('#unit-form-description', 'Quilograma atualizado');
    setSelect('#unit-form-status', '1');
    submit();

    const updated = httpTesting.expectOne('/api/v1/units/302');
    expect(updated.request.method).toBe('PUT');
    expect(updated.request.body).toEqual({
      sigla: 'KG',
      description: 'Quilograma atualizado',
      status: 1,
    });
    updated.flush({ id: '302' });
    expect(saved).toBe(false);
  });

  it('maps validation, duplicate sigla, permission and load errors', () => {
    fixture.detectChanges();
    setInput('#unit-form-sigla', 'UN');
    setInput('#unit-form-description', 'Unidade');

    submit();
    const invalid = httpTesting.expectOne('/api/v1/units');
    invalid.flush(
      { errors: { sigla: ['Sigla is required.'] } },
      { status: 400, statusText: 'Bad Request' },
    );
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Corrija os campos destacados',
    );
    expect(element().querySelector('[data-field-error="sigla"]')?.textContent).toContain(
      'Valor inválido',
    );

    submit();
    const duplicate = httpTesting.expectOne('/api/v1/units');
    duplicate.flush({ error: 'UNIT_SIGLA_IN_USE' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Já existe uma unidade com esta sigla',
    );

    submit();
    const forbidden = httpTesting.expectOne('/api/v1/units');
    forbidden.flush({ error: 'FORBIDDEN' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Sem permissão para salvar unidades',
    );
  });

  it('shows the load error when the unit cannot be read', () => {
    const loadFixture = TestBed.createComponent(UnitFormDialogComponent);
    loadFixture.componentRef.setInput('unitId', '999');
    loadFixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/units/999')
      .flush({ error: 'UNIT_NOT_FOUND' }, { status: 404, statusText: 'Not Found' });
    loadFixture.detectChanges();
    expect(
      (loadFixture.nativeElement as HTMLElement).querySelector('[data-form="load-error"]')
        ?.textContent,
    ).toContain('Não foi possível carregar a unidade');

    (loadFixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.secondary-button')!.click();
  });

  it('closes on escape and backdrop click', () => {
    fixture.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(cancelled).toBe(true);

    cancelled = false;
    fixture.detectChanges();
    const backdrop = element().querySelector<HTMLElement>('[data-modal="backdrop"]')!;
    backdrop.click();
    expect(cancelled).toBe(true);
  });
});
