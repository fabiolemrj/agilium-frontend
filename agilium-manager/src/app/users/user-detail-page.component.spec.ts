import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { UserDetailPageComponent } from './user-detail-page.component';

describe('UserDetailPageComponent', () => {
  let fixture: ComponentFixture<UserDetailPageComponent>;
  let httpTesting: HttpTestingController;
  const userSignal = signal<AuthenticatedUser | null>(null);

  const detail = {
    userId: '9',
    displayName: 'Gamma Person',
    userName: 'gamma',
    email: 'gamma@example.test',
    profileName: 'Manager',
    active: true,
    profileId: '1',
  };

  const access = {
    userId: '9',
    displayName: 'Gamma Person',
    companies: [
      { companyId: '1', displayName: 'Main Company', authorized: true },
      { companyId: '2', displayName: 'Other Company', authorized: false },
    ],
  };

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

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

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [UserDetailPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ userId: '9' }) } },
        },
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UserDetailPageComponent);
    httpTesting = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  function normalizedText(): string {
    return ((fixture.nativeElement as HTMLElement).textContent ?? '').replace(/\s+/g, ' ').trim();
  }

  it('renders the user and authorized companies as read-only', () => {
    expect(fixture.nativeElement.querySelector('[data-state="loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/users/9').flush(detail);
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('[data-company-state="loading"]'),
    ).not.toBeNull();

    httpTesting.expectOne('/api/v1/users/9/companies').flush(access);
    fixture.detectChanges();

    const text = normalizedText();
    expect(text).toContain('Gamma Person');
    expect(text).toContain('gamma@example.test');
    expect(text).toContain('Manager');
    expect(text).toContain('Main Company');
    expect(text).toContain('Other Company');
    expect(text).toContain('1 de 2 empresas');
    expect(text).toContain('Autorizada');
    expect(text).toContain('Não autorizada');
    expect(text).not.toContain('Salvar');
    expect(fixture.nativeElement.querySelectorAll('.company-row').length).toBe(2);
    expect(fixture.nativeElement.querySelector('.company-id')).toBeNull();
    expect(text).not.toContain('ID 1');
    expect(text).not.toContain('ID 2');
    expect(
      Array.from(element().querySelectorAll<HTMLElement>('.company-row')).map((row) =>
        (row.textContent ?? '').replace(/\s+/g, ' ').trim(),
      ),
    ).toEqual(['Main Company Autorizada', 'Other Company Não autorizada']);
  });

  it('shows not-found when the user does not exist', () => {
    httpTesting.expectOne('/api/v1/users/9').flush({}, { status: 404, statusText: 'Not Found' });
    httpTesting
      .expectOne('/api/v1/users/9/companies')
      .flush({}, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-state="not-found"]')?.textContent).toContain(
      'Usuário não encontrado',
    );
  });

  it('shows a forbidden company state while keeping the user detail', () => {
    httpTesting.expectOne('/api/v1/users/9').flush(detail);
    httpTesting
      .expectOne('/api/v1/users/9/companies')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(normalizedText()).toContain('Gamma Person');
    expect(
      fixture.nativeElement.querySelector('[data-company-state="forbidden"]')?.textContent,
    ).toContain('Sem permissão para consultar as empresas');
  });

  it('retries the user detail after an error', () => {
    httpTesting
      .expectOne('/api/v1/users/9')
      .flush({}, { status: 503, statusText: 'Service Unavailable' });
    httpTesting.expectOne('/api/v1/users/9/companies').flush(access);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-state="error"]')?.textContent).toContain(
      'Não foi possível carregar o usuário',
    );

    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.secondary-button',
    )!.click();
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/users/9').flush(detail);
    fixture.detectChanges();

    expect(normalizedText()).toContain('Gamma Person');
  });

  it('shows a forbidden state when the user detail is denied', () => {
    httpTesting.expectOne('/api/v1/users/9').flush({}, { status: 403, statusText: 'Forbidden' });
    httpTesting
      .expectOne('/api/v1/users/9/companies')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar este usuário',
    );
  });

  it('shows no management actions without write tags', () => {
    httpTesting.expectOne('/api/v1/users/9').flush(detail);
    httpTesting.expectOne('/api/v1/users/9/companies').flush(access);
    fixture.detectChanges();

    const labels = Array.from(element().querySelectorAll('button')).map((button) =>
      button.textContent?.trim(),
    );
    expect(labels).toEqual([]);
    expect(element().querySelector('.readonly-badge')?.textContent).toContain('Somente leitura');
  });

  it('edits the user through the shared dialog and reloads the detail', () => {
    authenticatedWith(['TAG:1004']);
    httpTesting.expectOne('/api/v1/users/9').flush(detail);
    httpTesting.expectOne('/api/v1/users/9/companies').flush(access);
    fixture.detectChanges();

    const editButton = Array.from(element().querySelectorAll<HTMLButtonElement>('button')).find(
      (button) => button.textContent?.trim() === 'Editar',
    )!;
    editButton.click();
    fixture.detectChanges();

    httpTesting
      .expectOne('/api/v1/profiles')
      .flush([{ profileId: '1', description: 'Manager', userCount: 1 }]);
    fixture.detectChanges();
    expect(element().querySelector('[role="dialog"]')).not.toBeNull();

    const nameInput = element().querySelector<HTMLInputElement>('#user-form-display-name')!;
    nameInput.value = 'Gamma Updated';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    nameInput.closest('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    httpTesting.expectOne('/api/v1/users/9').flush({ id: '9' });
    fixture.detectChanges();
    expect(element().querySelector('[role="dialog"]')).toBeNull();
    expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
      'Usuário atualizado com sucesso',
    );

    httpTesting.expectOne('/api/v1/users/9').flush({ ...detail, displayName: 'Gamma Updated' });
    fixture.detectChanges();
    expect(normalizedText()).toContain('Gamma Updated');
  });

  it('deactivates the user after confirmation and reloads the detail', () => {
    authenticatedWith(['TAG:1003']);
    const originalConfirm = window.confirm;
    window.confirm = () => true;

    try {
      httpTesting.expectOne('/api/v1/users/9').flush(detail);
      httpTesting.expectOne('/api/v1/users/9/companies').flush(access);
      fixture.detectChanges();

      const deactivate = Array.from(element().querySelectorAll<HTMLButtonElement>('button')).find(
        (button) => button.textContent?.trim() === 'Desativar',
      )!;
      deactivate.click();
      fixture.detectChanges();

      httpTesting.expectOne('/api/v1/users/9/deactivate').flush({ id: '9', active: false });
      fixture.detectChanges();
      expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
        'Usuário desativado com sucesso',
      );

      httpTesting.expectOne('/api/v1/users/9').flush({ ...detail, active: false });
      fixture.detectChanges();
      expect(normalizedText()).toContain('Inativo');
      expect(normalizedText()).toContain('Reativar');
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('toggles companies and saves the confirmed authorization set', () => {
    authenticatedWith(['TAG:2043']);
    const originalConfirm = window.confirm;
    let confirmAnswer = false;
    window.confirm = () => confirmAnswer;

    try {
      httpTesting.expectOne('/api/v1/users/9').flush(detail);
      httpTesting.expectOne('/api/v1/users/9/companies').flush(access);
      fixture.detectChanges();

      const checkboxes = () =>
        Array.from(element().querySelectorAll<HTMLInputElement>('[data-company-checkbox]'));
      expect(checkboxes().map((box) => box.checked)).toEqual([true, false]);

      const saveButton = Array.from(
        element().querySelectorAll<HTMLButtonElement>('button'),
      ).find((button) => button.textContent?.trim() === 'Salvar empresas')!;
      expect(saveButton).toBeDefined();

      saveButton.click();
      fixture.detectChanges();
      httpTesting.expectNone('/api/v1/users/9/companies');
      expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
        'Nenhuma alteração nas empresas',
      );

      checkboxes()[1].click();
      fixture.detectChanges();
      expect(checkboxes().map((box) => box.checked)).toEqual([true, true]);

      saveButton.click();
      fixture.detectChanges();
      httpTesting.expectNone('/api/v1/users/9/companies');

      confirmAnswer = true;
      saveButton.click();
      fixture.detectChanges();
      const save = httpTesting.expectOne('/api/v1/users/9/companies');
      expect(save.request.method).toBe('PUT');
      expect(save.request.body).toEqual({ companyIds: ['1', '2'] });
      save.flush({ userId: '9', authorizedCount: 2, allCompaniesAuthorized: false });
      fixture.detectChanges();

      expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
        'Empresas autorizadas atualizadas (2 empresas)',
      );

      const updatedAccess = {
        ...access,
        companies: access.companies.map((company) => ({ ...company, authorized: true })),
      };
      httpTesting.expectOne('/api/v1/users/9/companies').flush(updatedAccess);
      fixture.detectChanges();
      expect(normalizedText()).toContain('2 de 2 empresas');
      expect(checkboxes().map((box) => box.checked)).toEqual([true, true]);
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('surfaces company authorization errors without changing the local state', () => {
    authenticatedWith(['TAG:2043']);
    const originalConfirm = window.confirm;
    window.confirm = () => true;

    try {
      httpTesting.expectOne('/api/v1/users/9').flush(detail);
      httpTesting.expectOne('/api/v1/users/9/companies').flush(access);
      fixture.detectChanges();

      element().querySelector<HTMLInputElement>('[data-company-checkbox="2"]')!.click();
      fixture.detectChanges();
      const saveButton = Array.from(
        element().querySelectorAll<HTMLButtonElement>('button'),
      ).find((button) => button.textContent?.trim() === 'Salvar empresas')!;
      saveButton.click();
      fixture.detectChanges();
      httpTesting
        .expectOne('/api/v1/users/9/companies')
        .flush({}, { status: 403, statusText: 'Forbidden' });
      fixture.detectChanges();

      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'Sem permissão para autorizar empresas',
      );
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('keeps the ADMIN login companies locked with an explicit note', () => {
    authenticatedWith(['TAG:2043']);
    httpTesting.expectOne('/api/v1/users/9').flush({ ...detail, userName: 'ADMIN' });
    httpTesting.expectOne('/api/v1/users/9/companies').flush(access);
    fixture.detectChanges();

    expect(element().querySelector('[data-protected-note="true"]')?.textContent).toContain(
      'usuário ADMIN mantém todas as empresas autorizadas',
    );
    expect(element().querySelectorAll('[data-company-checkbox]').length).toBe(0);
    expect(
      Array.from(element().querySelectorAll('button')).some(
        (button) => button.textContent?.trim() === 'Salvar empresas',
      ),
    ).toBe(false);
  });
});
