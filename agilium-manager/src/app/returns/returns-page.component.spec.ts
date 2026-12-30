import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { ReturnsPageComponent } from './returns-page.component';

describe('ReturnsPageComponent', () => {
  let fixture: ComponentFixture<ReturnsPageComponent>;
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

  function returnsPage(items: unknown[], totalCount = items.length) {
    return { items, page: 1, pageSize: 20, totalCount };
  }

  const openReturn = {
    returnId: '702',
    code: '000071',
    status: 1,
    createdAt: '2024-04-02T09:00:00',
    total: 30,
    observation: null,
    saleId: '902',
    saleNumber: '13',
    saleAt: '2024-04-02T10:00:00',
    cashierNumber: '1959',
    clientName: 'Maria Cliente',
    reasonName: 'PRODUTO DANIFICADO',
    voucherId: null,
    voucherCode: null,
  };

  const realizedWithoutVoucher = {
    ...openReturn,
    returnId: '701',
    code: '000072',
    status: 2,
    voucherId: null,
    voucherCode: null,
  };

  const realizedWithVoucher = {
    ...openReturn,
    returnId: '700',
    code: '000069',
    status: 2,
    voucherId: '951',
    voucherCode: '000005',
  };

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [ReturnsPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ReturnsPageComponent);
    httpTesting = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('shows loading and then the explicit empty state', () => {
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/returns?page=1&pageSize=20').flush({
      items: [],
      page: 1,
      pageSize: 20,
      totalCount: 0,
    });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="empty"]')?.textContent).toContain(
      'Nenhuma devolução encontrada',
    );
  });

  it('renders returns with sale, client, reason and voucher columns', () => {
    httpTesting
      .expectOne('/api/v1/returns?page=1&pageSize=20')
      .flush(returnsPage([openReturn, realizedWithVoucher]));
    fixture.detectChanges();

    const text = element().textContent ?? '';
    expect(text).toContain('000071');
    expect(text).toContain('Aberta');
    expect(text).toContain('Caixa 1959 · Venda 13');
    expect(text).toContain('Maria Cliente');
    expect(text).toContain('PRODUTO DANIFICADO');
    expect(text).toContain('000005');
    expect(text).not.toContain('Nova devolução');
    expect(element().querySelector('[data-edit-return]')).toBeNull();
    expect(element().querySelector('[data-realize-return]')).toBeNull();
    expect(element().querySelector('.readonly-badge')).not.toBeNull();

    const row = element().querySelector('[data-return-row="702"]')!;
    const sublistTrigger = row.querySelector<HTMLButtonElement>('[data-return-records="702"]')!;
    expect(sublistTrigger.getAttribute('title')).toBe('Sublistas da devolução: 000071');

    element().querySelector<HTMLSelectElement>('#return-status-filter')!.value = '1';
    element()
      .querySelector<HTMLSelectElement>('#return-status-filter')!
      .dispatchEvent(new Event('change'));
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/returns?page=1&pageSize=20&status=1')
      .flush(returnsPage([openReturn]));
  });

  it('opens the create dialog with the create tag and loads the lookups', () => {
    authenticatedWith(['TAG:2168']);
    httpTesting
      .expectOne('/api/v1/returns?page=1&pageSize=20')
      .flush(returnsPage([openReturn]));
    fixture.detectChanges();

    const createButton = element().querySelector<HTMLButtonElement>('[data-action="new-return"]');
    expect(createButton).not.toBeNull();
    createButton!.click();
    fixture.detectChanges();
    expect(element().textContent).toContain('Nova devolução');

    httpTesting
      .expectOne((candidate) => candidate.url === '/api/v1/returns/lookups')
      .flush({ reasons: [{ id: '801', name: 'DESISTÊNCIA' }], sales: [] });
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('.modal-close')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-modal="backdrop"]')).toBeNull();
  });

  it('realizes an open return after confirmation', () => {
    authenticatedWith(['TAG:2173']);
    httpTesting
      .expectOne('/api/v1/returns?page=1&pageSize=20')
      .flush(returnsPage([openReturn]));
    fixture.detectChanges();

    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      element().querySelector<HTMLButtonElement>('[data-realize-return="702"]')!.click();
      fixture.detectChanges();
      const realize = httpTesting.expectOne('/api/v1/returns/702/realize');
      expect(realize.request.method).toBe('POST');
      realize.flush({ id: '702' });
      fixture.detectChanges();
      expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
        'Devolução realizada com sucesso',
      );
      httpTesting
        .expectOne('/api/v1/returns?page=1&pageSize=20')
        .flush(returnsPage([{ ...openReturn, status: 2 }]));
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('shows voucher action only for realized returns without voucher and maps conflicts', () => {
    authenticatedWith(['TAG:2174', 'TAG:2169']);
    httpTesting
      .expectOne('/api/v1/returns?page=1&pageSize=20')
      .flush(returnsPage([openReturn, realizedWithoutVoucher, realizedWithVoucher]));
    fixture.detectChanges();

    expect(element().querySelector('[data-voucher-return="702"]')).toBeNull();
    expect(element().querySelector('[data-voucher-return="700"]')).toBeNull();
    expect(element().querySelector('[data-voucher-return="701"]')).not.toBeNull();

    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      element().querySelector<HTMLButtonElement>('[data-cancel-return="702"]')!.click();
      fixture.detectChanges();
      httpTesting
        .expectOne('/api/v1/returns/702/cancel')
        .flush({ error: 'RETURN_NOT_OPEN' }, { status: 409, statusText: 'Conflict' });
      fixture.detectChanges();
      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'Somente devoluções com status ABERTA podem ser canceladas',
      );

      element().querySelector<HTMLButtonElement>('[data-voucher-return="701"]')!.click();
      fixture.detectChanges();
      httpTesting
        .expectOne('/api/v1/returns/701/voucher')
        .flush({ error: 'RETURN_VOUCHER_EXISTS' }, { status: 409, statusText: 'Conflict' });
      fixture.detectChanges();
      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'já gerou o Vale Troca',
      );
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('opens the sublists dialog and loads the return items', () => {
    httpTesting
      .expectOne('/api/v1/returns?page=1&pageSize=20')
      .flush(returnsPage([openReturn]));
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-return-records="702"]')!.click();
    fixture.detectChanges();
    expect(element().textContent).toContain('Sublistas da devolução');

    httpTesting.expectOne('/api/v1/returns/702/items').flush([]);
    fixture.detectChanges();
    expect(element().querySelector('[data-records="empty"]')?.textContent).toContain(
      'Nenhum item devolvido nesta devolução',
    );

    element().querySelector<HTMLButtonElement>('.modal-close')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-modal="backdrop"]')).toBeNull();
  });

  it('shows a forbidden state when the return list is denied', () => {
    httpTesting
      .expectOne('/api/v1/returns?page=1&pageSize=20')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar devoluções',
    );
  });
});
