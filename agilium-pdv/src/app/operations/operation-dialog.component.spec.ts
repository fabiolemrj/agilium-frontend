import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  OperationDialogComponent,
  OperationDialogKind,
  OperationDialogResult,
} from './operation-dialog.component';

describe('OperationDialogComponent', () => {
  let fixture: ComponentFixture<OperationDialogComponent>;
  const results: OperationDialogResult[] = [];
  let cancelled = 0;

  function create(kind: OperationDialogKind, machineName = ''): void {
    fixture = TestBed.createComponent(OperationDialogComponent);
    fixture.componentRef.setInput('kind', kind);
    fixture.componentRef.setInput('machineName', machineName);
    fixture.componentInstance.confirmed.subscribe((result) => results.push(result));
    fixture.componentInstance.cancelled.subscribe(() => (cancelled += 1));
    fixture.detectChanges();
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function setInput(selector: string, value: string): void {
    const input = element().querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function submit(): void {
    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  beforeEach(async () => {
    results.length = 0;
    cancelled = 0;
    await TestBed.configureTestingModule({
      imports: [OperationDialogComponent],
    }).compileComponents();
  });

  it('requires the machine name to open the cash', () => {
    create('open-cash');

    submit();
    expect(element().querySelector('[data-dialog-error]')?.textContent).toContain(
      'Informe o nome da máquina',
    );
    expect(results.length).toBe(0);

    setInput('#operation-machine', '  CAIXA-01  ');
    submit();

    expect(results).toEqual([{ kind: 'open-cash', machineName: 'CAIXA-01' }]);
  });

  it('prefills the machine name from the input', () => {
    create('open-cash', 'DESKTOP-75MMA79');

    const input = element().querySelector<HTMLInputElement>('#operation-machine')!;
    expect(input.value).toBe('DESKTOP-75MMA79');

    submit();
    expect(results).toEqual([{ kind: 'open-cash', machineName: 'DESKTOP-75MMA79' }]);
  });

  it('trims the observations when closing the turn', () => {
    create('close-turn');

    submit();
    expect(results).toEqual([{ kind: 'close-turn', observations: undefined }]);

    results.length = 0;
    setInput('#operation-observations', '  Fechamento normal  ');
    submit();
    expect(results).toEqual([{ kind: 'close-turn', observations: 'Fechamento normal' }]);
  });

  it('validates the closing withdrawal and description', () => {
    create('close-cash');

    setInput('#operation-final-withdrawal', 'abc');
    submit();
    expect(element().querySelector('[data-dialog-error]')?.textContent).toContain(
      'sangria final válida',
    );
    expect(results.length).toBe(0);

    setInput('#operation-final-withdrawal', '25,50');
    submit();
    expect(element().querySelector('[data-dialog-error]')?.textContent).toContain(
      'descrição da sangria final',
    );
    expect(results.length).toBe(0);

    setInput('#operation-final-description', 'Retirada para banco');
    setInput('#operation-machine', 'CAIXA-01');
    submit();
    expect(results).toEqual([
      {
        kind: 'close-cash',
        finalWithdrawalAmount: 25.5,
        finalWithdrawalDescription: 'Retirada para banco',
        machineName: 'CAIXA-01',
      },
    ]);
  });

  it('accepts closing the cash without a final withdrawal', () => {
    create('close-cash');

    submit();
    expect(results).toEqual([
      {
        kind: 'close-cash',
        finalWithdrawalAmount: 0,
        finalWithdrawalDescription: undefined,
        machineName: undefined,
      },
    ]);
  });

  it('validates amount and description for cash movements', () => {
    create('withdrawal');

    submit();
    expect(element().querySelector('[data-dialog-error]')?.textContent).toContain(
      'valor maior que zero',
    );
    expect(results.length).toBe(0);

    setInput('#operation-amount', '12,34');
    submit();
    expect(element().querySelector('[data-dialog-error]')?.textContent).toContain(
      'Informe a descrição',
    );
    expect(results.length).toBe(0);

    setInput('#operation-description', '  Sangria para cofre  ');
    submit();
    expect(results).toEqual([
      {
        kind: 'withdrawal',
        amount: 12.34,
        description: 'Sangria para cofre',
        machineName: undefined,
      },
    ]);
  });

  it('shows the movement title and cancels', () => {
    create('supply');
    expect(element().querySelector('h2')?.textContent).toContain('Suprimento');

    element().querySelector<HTMLButtonElement>('.secondary-button')!.click();
    fixture.detectChanges();
    expect(cancelled).toBe(1);
  });
});
