import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CancelSaleDialogComponent } from './cancel-sale-dialog.component';

describe('CancelSaleDialogComponent', () => {
  let fixture: ComponentFixture<CancelSaleDialogComponent>;
  let confirmedReason: string | null = null;
  let cancelled = 0;

  function create(serverError: string | null = null): void {
    fixture = TestBed.createComponent(CancelSaleDialogComponent);
    fixture.componentRef.setInput('saleNumber', 12);
    fixture.componentRef.setInput('serverError', serverError);
    fixture.componentInstance.confirmed.subscribe((reason) => (confirmedReason = reason));
    fixture.componentInstance.cancelled.subscribe(() => (cancelled += 1));
    fixture.detectChanges();
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(async () => {
    confirmedReason = null;
    cancelled = 0;
    await TestBed.configureTestingModule({
      imports: [CancelSaleDialogComponent],
    }).compileComponents();
  });

  it('requires a reason with at least 15 characters', () => {
    create();
    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(element().querySelector('[data-cancel-error]')?.textContent).toContain(
      'pelo menos 15 caracteres',
    );
    expect(confirmedReason).toBeNull();
  });

  it('emits the trimmed reason when valid', () => {
    create();
    const textarea = element().querySelector<HTMLTextAreaElement>('#cancel-sale-reason')!;
    textarea.value = '  Cancelamento por erro de digitacao  ';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    expect(confirmedReason).toBe('Cancelamento por erro de digitacao');
  });

  it('shows the server error and allows cancelling the dialog', () => {
    create('Esta venda possui NFC-e emitida.');
    expect(element().querySelector('[data-cancel-error]')?.textContent).toContain(
      'NFC-e emitida',
    );

    element().querySelector<HTMLButtonElement>('.dialog-actions .secondary-button')!.click();
    expect(cancelled).toBe(1);
  });
});
