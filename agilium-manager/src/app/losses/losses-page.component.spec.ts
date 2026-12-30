import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { LossesPageComponent } from './losses-page.component';

describe('LossesPageComponent', () => {
  let fixture: ComponentFixture<LossesPageComponent>;
  let httpTesting: HttpTestingController;
  const userSignal = signal<AuthenticatedUser | null>(null);

  function authenticatedWith(permissions: string[]): void {
    userSignal.set({
      id: 9,
      userName: 'tester',
      displayName: 'Tester',
      companyId: 1,
      roles: [],
      permissions,
    });
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function lossesPage(items: unknown[], totalCount = items.length) {
    return { items, page: 1, pageSize: 20, totalCount };
  }

  function flushDialogLookups(): void {
    httpTesting.expectOne('/api/v1/losses/lookups').flush({
      stocks: [{ stockId: '301', description: 'Loja' }],
    });
    httpTesting
      .expectOne((request) => request.url === '/api/v1/losses/product-options')
      .flush([
        { productId: '401', code: 'P0001', name: 'Café Torrado', unit: 'UN' },
        { productId: '402', code: 'P0002', name: 'Açúcar', unit: 'KG' },
      ]);
    fixture.detectChanges();
  }

  function setSelect(selector: string, value: string): void {
    const select = element().querySelector<HTMLSelectElement>(selector)!;
    select.value = value;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  function setDate(selector: string, value: string): void {
    const input = element().querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  const loss = {
    lossId: '501',
    code: '000001',
    occurredAt: '2026-12-20T10:30:00',
    productId: '401',
    productName: 'Café Torrado',
    unit: 'UN',
    stockId: '301',
    stockDescription: 'Loja',
    quantity: 5,
    movement: 1,
    reason: 1,
    userName: 'Maria',
    observation: 'Quebra no transporte',
  };

  const surplus = {
    ...loss,
    lossId: '502',
    code: '000002',
    productName: 'Açúcar',
    unit: 'KG',
    quantity: 12.5,
    movement: 2,
    reason: 4,
    observation: null,
  };

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [LossesPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(LossesPageComponent);
    httpTesting = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('shows loading and then the explicit empty state', () => {
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/losses?page=1&pageSize=20').flush({
      items: [],
      page: 1,
      pageSize: 20,
      totalCount: 0,
    });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="empty"]')?.textContent).toContain(
      'Nenhum lançamento encontrado',
    );
  });

  it('renders losses with movement colors and paginates without mutation controls', () => {
    httpTesting
      .expectOne('/api/v1/losses?page=1&pageSize=20')
      .flush(lossesPage([loss, surplus], 21));
    fixture.detectChanges();

    const text = element().textContent ?? '';
    expect(text).toContain('000001');
    expect(text).toContain('Café Torrado');
    expect(text).toContain('Loja');
    expect(text).toContain('5,000');
    expect(text).toContain('Perda');
    expect(text).toContain('Sobra');
    expect(text).toContain('Quebra ou Inutilização');
    expect(text).toContain('Acerto de Saldo');
    expect(text).toContain('Maria');
    expect(text).toContain('Quebra no transporte');
    expect(text).toContain('20/12/2026');
    expect(element().querySelector('[data-movement="1"]')?.classList).toContain('movement-loss');
    expect(element().querySelector('[data-movement="2"]')?.classList).toContain(
      'movement-surplus',
    );

    expect(text).not.toContain('Novo lançamento');
    expect(element().querySelector('[data-edit-loss]')).toBeNull();
    expect(element().querySelector('[data-delete-loss]')).toBeNull();
    expect(element().querySelector('.readonly-badge')).not.toBeNull();

    element().querySelector<HTMLButtonElement>('[aria-label="Próxima página"]')!.click();
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/losses?page=2&pageSize=20').flush({
      items: [],
      page: 2,
      pageSize: 20,
      totalCount: 21,
    });
    fixture.detectChanges();
    expect(element().querySelector('[data-state="empty"]')).not.toBeNull();
  });

  it('sends movement, reason and period filters and blocks inverted dates', () => {
    httpTesting
      .expectOne('/api/v1/losses?page=1&pageSize=20')
      .flush(lossesPage([loss, surplus]));
    fixture.detectChanges();

    setSelect('#loss-movement-filter', '2');
    httpTesting
      .expectOne('/api/v1/losses?page=1&pageSize=20&movement=2')
      .flush(lossesPage([surplus]));
    fixture.detectChanges();

    setSelect('#loss-reason-filter', '4');
    httpTesting
      .expectOne('/api/v1/losses?page=1&pageSize=20&movement=2&reason=4')
      .flush(lossesPage([surplus]));
    fixture.detectChanges();

    setDate('#loss-date-from', '2026-12-22');
    httpTesting
      .expectOne('/api/v1/losses?page=1&pageSize=20&movement=2&reason=4&dateFrom=2026-12-22')
      .flush(lossesPage([]));
    fixture.detectChanges();

    setDate('#loss-date-to', '2026-12-01');
    httpTesting.expectNone((request) => request.url === '/api/v1/losses');
    fixture.detectChanges();
    expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
      'A data final deve ser maior ou igual à data inicial',
    );

    setDate('#loss-date-to', '2026-12-31');
    httpTesting
      .expectOne(
        '/api/v1/losses?page=1&pageSize=20&movement=2&reason=4&dateFrom=2026-12-22&dateTo=2026-12-31',
      )
      .flush(lossesPage([surplus]));
    fixture.detectChanges();
    expect(element().querySelector('[data-action="error"]')).toBeNull();
  });

  it('shows tags-gated actions and opens the create dialog only with the create tag', () => {
    authenticatedWith(['TAG:2102']);
    httpTesting.expectOne('/api/v1/losses?page=1&pageSize=20').flush(lossesPage([loss]));
    fixture.detectChanges();

    const createButton = element().querySelector<HTMLButtonElement>('[data-action="new-loss"]');
    expect(createButton).not.toBeNull();
    expect(element().querySelector('[data-edit-loss]')).toBeNull();
    expect(element().querySelector('[data-delete-loss]')).toBeNull();

    createButton!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-modal="backdrop"]')).not.toBeNull();
    expect(element().textContent).toContain('Nova perda / sobra');

    flushDialogLookups();

    element().querySelector<HTMLButtonElement>('.modal-close')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-modal="backdrop"]')).toBeNull();
  });

  it('opens the edit dialog and loads the loss detail', () => {
    authenticatedWith(['TAG:2105', 'TAG:2103']);
    httpTesting.expectOne('/api/v1/losses?page=1&pageSize=20').flush(lossesPage([loss]));
    fixture.detectChanges();

    expect(element().querySelector('[data-delete-loss="501"]')).not.toBeNull();
    element().querySelector<HTMLButtonElement>('[data-edit-loss="501"]')!.click();
    fixture.detectChanges();
    expect(element().textContent).toContain('Editar perda / sobra');

    flushDialogLookups();
    httpTesting.expectOne('/api/v1/losses/501').flush({
      lossId: '501',
      code: '000001',
      occurredAt: '2026-12-20T10:30:00',
      productId: '401',
      productName: 'Café Torrado',
      unit: 'UN',
      stockId: '301',
      stockDescription: 'Loja',
      quantity: 5,
      movement: 1,
      reason: 1,
      userName: 'Maria',
      observation: 'Quebra no transporte',
      averageCost: 18.5,
      historyId: '9001',
    });
    fixture.detectChanges();

    expect(element().querySelector<HTMLSelectElement>('#loss-form-reason')?.value).toBe('1');
    expect(element().querySelector<HTMLTextAreaElement>('#loss-form-observation')?.value).toBe(
      'Quebra no transporte',
    );
    expect(
      element().querySelector<HTMLSelectElement>('#loss-form-movement')?.disabled,
    ).toBe(true);
    expect(element().querySelector<HTMLSelectElement>('#loss-form-stock')?.disabled).toBe(true);
    expect(element().querySelector<HTMLInputElement>('#loss-form-quantity')?.disabled).toBe(true);
    expect(element().querySelector<HTMLSelectElement>('#loss-form-product')?.disabled).toBe(true);
  });

  it('deletes a loss after confirmation and surfaces permission errors', () => {
    authenticatedWith(['TAG:2103']);
    httpTesting.expectOne('/api/v1/losses?page=1&pageSize=20').flush(lossesPage([loss]));
    fixture.detectChanges();

    const originalConfirm = window.confirm;
    let confirmAnswer = false;
    window.confirm = () => confirmAnswer;
    try {
      element().querySelector<HTMLButtonElement>('[data-delete-loss="501"]')!.click();
      httpTesting.expectNone('/api/v1/losses/501');

      confirmAnswer = true;
      element().querySelector<HTMLButtonElement>('[data-delete-loss="501"]')!.click();
      fixture.detectChanges();
      const forbidden = httpTesting.expectOne('/api/v1/losses/501');
      expect(forbidden.request.method).toBe('DELETE');
      forbidden.flush({ error: 'FORBIDDEN' }, { status: 403, statusText: 'Forbidden' });
      fixture.detectChanges();
      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'Sem permissão para excluir lançamentos',
      );

      element().querySelector<HTMLButtonElement>('[data-delete-loss="501"]')!.click();
      const deleted = httpTesting.expectOne('/api/v1/losses/501');
      deleted.flush(null);
      fixture.detectChanges();
      expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
        'Lançamento excluído com sucesso',
      );
      httpTesting
        .expectOne('/api/v1/losses?page=1&pageSize=20')
        .flush(lossesPage([], 0));
    } finally {
      window.confirm = originalConfirm;
    }
  });
});
