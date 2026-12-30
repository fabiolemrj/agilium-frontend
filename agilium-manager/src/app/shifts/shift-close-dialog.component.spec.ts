import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ShiftItem } from './shift.models';
import { ShiftCloseDialogComponent } from './shift-close-dialog.component';

describe('ShiftCloseDialogComponent', () => {
  let fixture: ComponentFixture<ShiftCloseDialogComponent>;
  let httpTesting: HttpTestingController;
  let closed: number;
  let cancelled: number;

  const shift: ShiftItem = {
    id: '9101',
    number: 12,
    date: '2026-12-27',
    openedAt: '2026-12-27T07:00:00',
    closedAt: null,
    companyName: 'Empresa Teste',
    openedBy: 'ana',
    closedBy: null,
    notes: null,
  };

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function submitForm(): void {
    element().querySelector<HTMLFormElement>('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
  }

  beforeEach(async () => {
    closed = 0;
    cancelled = 0;
    await TestBed.configureTestingModule({
      imports: [ShiftCloseDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ShiftCloseDialogComponent);
    fixture.componentRef.setInput('shift', shift);
    fixture.componentInstance.closed.subscribe(() => (closed += 1));
    fixture.componentInstance.cancelled.subscribe(() => (cancelled += 1));
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('shows the legacy close summary fields', () => {
    expect(element().querySelector('[data-shift-field="company"]')?.textContent).toContain(
      'Empresa Teste',
    );
    expect(element().querySelector('[data-shift-field="number"]')?.textContent).toContain('12');
    expect(element().querySelector('[data-shift-field="date"]')?.textContent).toContain(
      '27/12/2026',
    );
    expect(element().querySelector('[data-shift-field="openedBy"]')?.textContent).toContain('ana');
    expect(element().querySelector('[data-shift-field="openedAt"]')?.textContent).toContain(
      '27/12/2026 07:00',
    );
    expect(
      element().querySelector<HTMLTextAreaElement>('#shift-close-observations')!.maxLength,
    ).toBe(255);
  });

  it('closes the shift with the typed observations and emits closed', () => {
    const textarea = element().querySelector<HTMLTextAreaElement>('#shift-close-observations')!;
    textarea.value = '  Fechamento manual  ';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    submitForm();

    const request = httpTesting.expectOne('/api/v1/shifts/9101/close');
    expect(request.request.body).toEqual({ observations: 'Fechamento manual' });
    request.flush({ id: '9101', number: 12 });
    fixture.detectChanges();

    expect(closed).toBe(1);
  });

  it('shows the mapped error and keeps the dialog open on conflict', () => {
    submitForm();

    httpTesting
      .expectOne('/api/v1/shifts/9101/close')
      .flush({ error: 'SHIFT_ALREADY_CLOSED' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();

    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Turno já está fechado.',
    );
    expect(closed).toBe(0);
  });

  it('maps the permission and unknown errors', () => {
    submitForm();
    httpTesting
      .expectOne('/api/v1/shifts/9101/close')
      .flush({ error: 'forbidden' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Sem permissão para abrir ou fechar turnos.',
    );

    submitForm();
    httpTesting
      .expectOne('/api/v1/shifts/9101/close')
      .flush({ error: 'boom' }, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Não foi possível concluir a operação no turno. Tente novamente.',
    );
  });

  it('emits cancelled on the cancel button and on escape', () => {
    element().querySelector<HTMLButtonElement>('.secondary-button')!.click();
    fixture.detectChanges();
    expect(cancelled).toBe(1);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(cancelled).toBe(2);
  });
});
