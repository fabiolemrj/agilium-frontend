import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { ReturnReasonsPageComponent } from './return-reasons-page.component';

describe('ReturnReasonsPageComponent', () => {
  let fixture: ComponentFixture<ReturnReasonsPageComponent>;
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

  function reasonsPage(items: unknown[]) {
    return { items, page: 1, pageSize: 20, totalCount: items.length };
  }

  const reason = { id: '4701', name: 'DESISTÊNCIA', status: 1, returnCount: 3 };
  const listUrl = '/api/v1/returns/reasons?page=1&pageSize=20';

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [ReturnReasonsPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ReturnReasonsPageComponent);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('shows loading and then the explicit empty state', () => {
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();

    httpTesting.expectOne(listUrl).flush(reasonsPage([]));
    fixture.detectChanges();

    expect(element().querySelector('[data-state="empty"]')?.textContent).toContain(
      'Nenhum motivo encontrado',
    );
  });

  it('renders the reasons and hides write actions without permissions', () => {
    authenticatedWith(['TAG:1011']);
    httpTesting.expectOne(listUrl).flush(reasonsPage([reason]));
    fixture.detectChanges();

    const row = element().querySelector('[data-reason-row="4701"]');
    expect(row?.textContent).toContain('DESISTÊNCIA');
    expect(row?.textContent).toContain('Ativo');
    expect(row?.textContent).toContain('3');
    expect(element().querySelector('[data-action="new-reason"]')).toBeNull();
    expect(element().querySelector('[data-edit-reason="4701"]')).toBeNull();
    expect(element().querySelector('[data-delete-reason="4701"]')).toBeNull();
    expect(element().querySelector('.readonly-badge')).not.toBeNull();
  });

  it('creates a reason through the form dialog and reloads the list', () => {
    authenticatedWith(['TAG:1011', 'TAG:2151', 'TAG:2154', 'TAG:2152']);
    httpTesting.expectOne(listUrl).flush(reasonsPage([reason]));
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-action="new-reason"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('#reason-form-title')?.textContent).toContain('Novo motivo');

    const nameInput = element().querySelector<HTMLInputElement>('#reason-form-name')!;
    nameInput.value = '  TROCA  ';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    element()
      .querySelector<HTMLFormElement>('[data-modal="backdrop"] form')!
      .dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const postRequest = httpTesting.expectOne('/api/v1/returns/reasons');
    expect(postRequest.request.method).toBe('POST');
    expect(postRequest.request.body).toEqual({ name: 'TROCA', status: 1 });
    postRequest.flush({ id: '4900' });
    fixture.detectChanges();

    expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
      'Motivo incluído com sucesso.',
    );
    httpTesting.expectOne(listUrl).flush(reasonsPage([reason]));
  });

  it('maps the in-use conflict when deleting a reason', () => {
    authenticatedWith(['TAG:1011', 'TAG:2154', 'TAG:2152']);
    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      httpTesting.expectOne(listUrl).flush(reasonsPage([reason]));
      fixture.detectChanges();

      element().querySelector<HTMLButtonElement>('[data-delete-reason="4701"]')!.click();
      fixture.detectChanges();

      const deleteRequest = httpTesting.expectOne('/api/v1/returns/reasons/4701');
      expect(deleteRequest.request.method).toBe('DELETE');
      deleteRequest.flush(
        { error: 'RETURN_REASON_IN_USE' },
        { status: 409, statusText: 'Conflict' },
      );
      fixture.detectChanges();

      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'Não é possível excluir: o motivo está vinculado a devoluções.',
      );
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('deletes a reason after confirmation and reloads the list', () => {
    authenticatedWith(['TAG:1011', 'TAG:2154', 'TAG:2152']);
    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      httpTesting.expectOne(listUrl).flush(reasonsPage([reason]));
      fixture.detectChanges();

      element().querySelector<HTMLButtonElement>('[data-delete-reason="4701"]')!.click();
      fixture.detectChanges();
      httpTesting.expectOne('/api/v1/returns/reasons/4701').flush(null);
      fixture.detectChanges();

      expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
        'Motivo excluído com sucesso.',
      );
      httpTesting.expectOne(listUrl).flush(reasonsPage([]));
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
      'Sem permissão para consultar motivos de devolução.',
    );
  });
});
