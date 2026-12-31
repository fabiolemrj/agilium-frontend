import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PlanAccountItem } from './plan-account.models';
import { PlanAccountFormDialogComponent } from './plan-account-form-dialog.component';

describe('PlanAccountFormDialogComponent', () => {
  let fixture: ComponentFixture<PlanAccountFormDialogComponent>;
  let httpTesting: HttpTestingController;

  const tree: PlanAccountItem[] = [
    {
      id: '5001',
      parentId: null,
      code: '1',
      name: 'ATIVO',
      type: 'debit',
      status: 1,
      balance: 0,
      hasChildren: true,
      depth: 0,
      selectable: false,
    },
    {
      id: '5002',
      parentId: '5001',
      code: '1.01',
      name: 'CAIXA',
      type: 'debit',
      status: 1,
      balance: 250,
      hasChildren: false,
      depth: 1,
      selectable: true,
    },
  ];

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function submit(): void {
    element().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  function setInput(selector: string, value: string, eventName = 'input'): void {
    const input = element().querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event(eventName));
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PlanAccountFormDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('validates root account required fields without calling the API', () => {
    fixture = TestBed.createComponent(PlanAccountFormDialogComponent);
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/plan-accounts/tree?status=1').flush(tree);
    fixture.detectChanges();

    submit();

    httpTesting.expectNone('/api/v1/plan-accounts');
    expect(element().querySelector('[data-field-error="name"]')?.textContent).toContain(
      'Informe a descrição da conta.',
    );
    expect(element().querySelector('[data-field-error="code"]')?.textContent).toContain(
      'Informe o código da conta.',
    );
    expect(element().querySelector('[data-field-error="type"]')?.textContent).toContain(
      'Informe o tipo da conta.',
    );
  });

  it('rejects an invalid root code', () => {
    fixture = TestBed.createComponent(PlanAccountFormDialogComponent);
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/plan-accounts/tree?status=1').flush(tree);
    fixture.detectChanges();

    setInput('#plan-account-name', 'DESPESAS');
    setInput('#plan-account-code', '9A');
    setInput('#plan-account-type', '1', 'change');
    submit();

    httpTesting.expectNone('/api/v1/plan-accounts');
    expect(element().querySelector('[data-field-error="code"]')?.textContent).toContain(
      'Use apenas números separados por ponto',
    );
  });

  it('creates a root account with code and type', () => {
    fixture = TestBed.createComponent(PlanAccountFormDialogComponent);
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/plan-accounts/tree?status=1').flush(tree);
    fixture.detectChanges();

    setInput('#plan-account-name', '  DESPESAS  ');
    setInput('#plan-account-code', '9');
    setInput('#plan-account-type', '1', 'change');

    let created: boolean | undefined;
    fixture.componentInstance.saved.subscribe((value) => (created = value));
    submit();

    const request = httpTesting.expectOne('/api/v1/plan-accounts');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      parentId: null,
      code: '9',
      name: 'DESPESAS',
      type: 1,
      status: 1,
    });
    request.flush({ id: '7000', code: '9' });
    expect(created).toBe(true);
  });

  it('creates a child account inheriting the parent type and code generation', () => {
    fixture = TestBed.createComponent(PlanAccountFormDialogComponent);
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/plan-accounts/tree?status=1').flush(tree);
    fixture.detectChanges();

    setInput('#plan-account-parent', '5001', 'change');
    expect(element().querySelector<HTMLSelectElement>('#plan-account-type')!.disabled).toBe(true);
    expect(element().querySelector<HTMLSelectElement>('#plan-account-type')!.value).toBe('1');

    setInput('#plan-account-name', 'APLICACOES');
    submit();

    const request = httpTesting.expectOne('/api/v1/plan-accounts');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      parentId: '5001',
      code: null,
      name: 'APLICACOES',
      type: null,
      status: 1,
    });
    request.flush({ id: '7001', code: '1.03' });
  });

  it('maps code conflict to the code field', () => {
    fixture = TestBed.createComponent(PlanAccountFormDialogComponent);
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/plan-accounts/tree?status=1').flush(tree);
    fixture.detectChanges();

    setInput('#plan-account-name', 'DUPLICADA');
    setInput('#plan-account-code', '1');
    setInput('#plan-account-type', '1', 'change');
    submit();

    const request = httpTesting.expectOne('/api/v1/plan-accounts');
    request.flush(
      { error: 'PLAN_ACCOUNT_CODE_IN_USE' },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    expect(element().querySelector('[data-field-error="code"]')?.textContent).toContain(
      'Já existe uma conta com este código.',
    );
  });

  it('loads the account on edit and saves it with PUT', () => {
    fixture = TestBed.createComponent(PlanAccountFormDialogComponent);
    fixture.componentRef.setInput('accountId', '5002');
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/plan-accounts/tree?status=1').flush(tree);
    httpTesting.expectOne('/api/v1/plan-accounts/5002').flush(tree[1]);
    fixture.detectChanges();

    expect(element().querySelector('#plan-account-form-title')?.textContent).toContain(
      'Editar conta',
    );
    expect(element().querySelector<HTMLInputElement>('#plan-account-code')!.value).toBe('1.01');
    expect(element().querySelector<HTMLInputElement>('#plan-account-code')!.disabled).toBe(true);
    expect(element().querySelector<HTMLSelectElement>('#plan-account-type')!.disabled).toBe(true);

    setInput('#plan-account-name', 'CAIXA GERAL');
    let created: boolean | undefined;
    fixture.componentInstance.saved.subscribe((value) => (created = value));
    submit();

    const request = httpTesting.expectOne('/api/v1/plan-accounts/5002');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      parentId: null,
      code: null,
      name: 'CAIXA GERAL',
      type: null,
      status: 1,
    });
    request.flush({ id: '5002', code: '1.01' });
    expect(created).toBe(false);
  });
});
