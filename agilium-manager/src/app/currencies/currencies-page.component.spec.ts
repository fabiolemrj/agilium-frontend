import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { CurrenciesPageComponent } from './currencies-page.component';

describe('CurrenciesPageComponent', () => {
  let fixture: ComponentFixture<CurrenciesPageComponent>;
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

  function currenciesPage(items: unknown[]) {
    return { items, page: 1, pageSize: 20, totalCount: items.length };
  }

  const currency = {
    currencyId: '5001',
    code: '000001',
    name: 'DINHEIRO',
    status: 1,
    documentType: 1,
    type: 1,
    rate: null,
    changeStatus: 1,
    shortcutKey: 'F3',
    buttonColor: '#008000',
    fontColor: '#ffffff',
  };
  const listUrl = '/api/v1/currencies?page=1&pageSize=20';

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [CurrenciesPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CurrenciesPageComponent);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('shows loading and then the explicit empty state', () => {
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();

    httpTesting.expectOne(listUrl).flush(currenciesPage([]));
    fixture.detectChanges();

    expect(element().querySelector('[data-state="empty"]')?.textContent).toContain(
      'Nenhuma moeda encontrada',
    );
  });

  it('renders the currencies with labels, colors and hides write actions without permissions', () => {
    authenticatedWith(['TAG:1011']);
    httpTesting.expectOne(listUrl).flush(currenciesPage([currency]));
    fixture.detectChanges();

    const row = element().querySelector('[data-currency-row="5001"]');
    expect(row?.textContent).toContain('000001');
    expect(row?.textContent).toContain('DINHEIRO');
    expect(row?.textContent).toContain('Ativo');
    expect(row?.textContent).toContain('Todos');
    expect(row?.textContent).toContain('Dinheiro');
    expect(row?.textContent).toContain('Permite Troco');
    expect(row?.textContent).toContain('F3');

    const preview = element().querySelector<HTMLElement>('[data-currency-preview="5001"]')!;
    expect(preview.textContent?.trim()).toBe('DINHEIRO');
    expect(preview.style.backgroundColor).toBe('rgb(0, 128, 0)');
    expect(preview.style.color).toBe('rgb(255, 255, 255)');

    expect(element().querySelector('[data-action="new-currency"]')).toBeNull();
    expect(element().querySelector('[data-edit-currency="5001"]')).toBeNull();
    expect(element().querySelector('[data-delete-currency="5001"]')).toBeNull();
    expect(element().querySelector('.readonly-badge')).not.toBeNull();
  });

  it('creates a currency through the form dialog and reloads the list', () => {
    authenticatedWith(['TAG:1011', 'TAG:2128', 'TAG:2131', 'TAG:2129']);
    httpTesting.expectOne(listUrl).flush(currenciesPage([currency]));
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-action="new-currency"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('#currency-form-title')?.textContent).toContain('Nova moeda');

    const nameInput = element().querySelector<HTMLInputElement>('#currency-form-name')!;
    nameInput.value = '  PIX  ';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    element()
      .querySelector<HTMLFormElement>('[data-modal="backdrop"] form')!
      .dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const postRequest = httpTesting.expectOne('/api/v1/currencies');
    expect(postRequest.request.method).toBe('POST');
    expect(postRequest.request.body).toEqual({
      code: null,
      name: 'PIX',
      status: 1,
      documentType: 1,
      type: 1,
      rate: null,
      changeStatus: 1,
      shortcutKey: null,
      buttonColor: '#f0f0f0',
      fontColor: '#000000',
    });
    postRequest.flush({ id: '5100' });
    fixture.detectChanges();

    expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
      'Moeda incluída com sucesso.',
    );
    httpTesting.expectOne(listUrl).flush(currenciesPage([currency]));
  });

  it('maps the in-use conflict when deleting a currency', () => {
    authenticatedWith(['TAG:1011', 'TAG:2131', 'TAG:2129']);
    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      httpTesting.expectOne(listUrl).flush(currenciesPage([currency]));
      fixture.detectChanges();

      element().querySelector<HTMLButtonElement>('[data-delete-currency="5001"]')!.click();
      fixture.detectChanges();

      const deleteRequest = httpTesting.expectOne('/api/v1/currencies/5001');
      expect(deleteRequest.request.method).toBe('DELETE');
      deleteRequest.flush({ error: 'CURRENCY_IN_USE' }, { status: 409, statusText: 'Conflict' });
      fixture.detectChanges();

      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'Não é possível excluir: a moeda está vinculada a caixas, vendas ou pedidos.',
      );
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('deletes a currency after confirmation and reloads the list', () => {
    authenticatedWith(['TAG:1011', 'TAG:2131', 'TAG:2129']);
    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      httpTesting.expectOne(listUrl).flush(currenciesPage([currency]));
      fixture.detectChanges();

      element().querySelector<HTMLButtonElement>('[data-delete-currency="5001"]')!.click();
      fixture.detectChanges();
      httpTesting.expectOne('/api/v1/currencies/5001').flush(null);
      fixture.detectChanges();

      expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
        'Moeda excluída com sucesso.',
      );
      httpTesting.expectOne(listUrl).flush(currenciesPage([]));
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('shows the forbidden state when the list request is denied', () => {
    httpTesting
      .expectOne(listUrl)
      .flush({ error: 'forbidden' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar moedas.',
    );
  });
});
