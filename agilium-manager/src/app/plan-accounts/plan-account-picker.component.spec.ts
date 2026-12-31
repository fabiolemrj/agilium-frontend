import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PlanAccountItem } from './plan-account.models';
import { PlanAccountPickerComponent } from './plan-account-picker.component';

describe('PlanAccountPickerComponent', () => {
  let fixture: ComponentFixture<PlanAccountPickerComponent>;
  let httpTesting: HttpTestingController;

  const items: PlanAccountItem[] = [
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
      balance: 0,
      hasChildren: false,
      depth: 1,
      selectable: true,
    },
  ];

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PlanAccountPickerComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PlanAccountPickerComponent);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('loads only active accounts and keeps parent rows disabled', () => {
    httpTesting.expectOne('/api/v1/plan-accounts/tree?status=1').flush(items);
    fixture.detectChanges();

    const parent = element().querySelector<HTMLElement>('[data-account-option="5001"]')!;
    const leaf = element().querySelector<HTMLElement>('[data-account-option="5002"]')!;
    expect(parent.getAttribute('aria-disabled')).toBe('true');
    expect(leaf.getAttribute('aria-disabled')).toBe('false');

    parent.click();
    fixture.detectChanges();
    expect(leaf.getAttribute('aria-selected')).toBe('false');

    leaf.click();
    fixture.detectChanges();
    expect(leaf.getAttribute('aria-selected')).toBe('true');
  });

  it('emits the selected leaf account and cancels', () => {
    httpTesting.expectOne('/api/v1/plan-accounts/tree?status=1').flush(items);
    fixture.detectChanges();

    let picked: PlanAccountItem | undefined;
    let cancelled = false;
    fixture.componentInstance.selected.subscribe((value) => (picked = value));
    fixture.componentInstance.cancelled.subscribe(() => (cancelled = true));

    element().querySelector<HTMLElement>('[data-account-option="5002"]')!.click();
    fixture.detectChanges();
    element().querySelector<HTMLButtonElement>('[data-action="confirm-account-picker"]')!.click();

    expect(picked).toEqual(items[1]);

    element().querySelector<HTMLButtonElement>('[data-action="close-account-picker"]')!.click();
    expect(cancelled).toBe(true);
  });

  it('filters by search keeping ancestors and maps forbidden errors', () => {
    httpTesting.expectOne('/api/v1/plan-accounts/tree?status=1').flush(items);
    fixture.detectChanges();

    const search = element().querySelector<HTMLInputElement>('#plan-account-picker-search')!;
    search.value = 'caixa';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(element().querySelector('[data-account-option="5001"]')).not.toBeNull();
    expect(element().querySelector('[data-account-option="5002"]')).not.toBeNull();

    fixture = TestBed.createComponent(PlanAccountPickerComponent);
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/plan-accounts/tree?status=1')
      .flush({ error: 'FORBIDDEN' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(element().textContent).toContain('Sem permissão para consultar o plano de contas.');
  });
});
