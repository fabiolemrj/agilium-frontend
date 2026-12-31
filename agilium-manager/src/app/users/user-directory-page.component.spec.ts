import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { UserDirectoryPageComponent } from './user-directory-page.component';

describe('UserDirectoryPageComponent', () => {
  let fixture: ComponentFixture<UserDirectoryPageComponent>;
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

  function usersPage(items: unknown[], totalCount = items.length) {
    return { items, page: 1, pageSize: 20, totalCount };
  }

  const gamma = {
    userId: '9',
    displayName: 'Gamma Person',
    userName: 'gamma',
    email: 'gamma@example.test',
    profileName: 'Manager',
    active: true,
    profileId: '1',
  };

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [UserDirectoryPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UserDirectoryPageComponent);
    httpTesting = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  function flushProfiles(
    profiles: { profileId: string; description: string; userCount: number }[] = [],
  ): void {
    httpTesting.expectOne('/api/v1/profiles').flush(profiles);
  }

  it('shows loading and then the explicit empty state', () => {
    flushProfiles();
    expect(fixture.nativeElement.querySelector('[data-state="loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/users?page=1&pageSize=20').flush({
      items: [],
      page: 1,
      pageSize: 20,
      totalCount: 0,
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-state="empty"]')?.textContent).toContain(
      'Nenhum usuário encontrado',
    );
  });

  it('renders only the approved fields and paginates without mutation controls', () => {
    flushProfiles();
    httpTesting.expectOne('/api/v1/users?page=1&pageSize=20').flush({
      items: [
        {
          userId: '9223372036854775807',
          displayName: 'Synthetic Active User',
          userName: 'synthetic-active',
          email: null,
          profileName: null,
          active: true,
        },
        {
          userId: '8',
          displayName: 'Synthetic Inactive User',
          userName: 'synthetic-inactive',
          email: 'inactive@example.test',
          profileName: 'Operator',
          active: false,
        },
      ],
      page: 1,
      pageSize: 20,
      totalCount: 21,
    });
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).not.toContain('9223372036854775807');
    expect(text).toContain('Synthetic Active User');
    expect(text).toContain('synthetic-active');
    expect(text).toContain('inactive@example.test');
    expect(text).toContain('Operator');
    expect(text).toContain('Ativo');
    expect(text).toContain('Inativo');
    expect((fixture.nativeElement as HTMLElement).querySelector('.user-id')).toBeNull();
    const headers = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('table thead th'),
    ).map((th) => th.textContent?.trim());
    expect(headers).toEqual(['Nome', 'Usuário', 'E-mail', 'Perfil', 'Status']);
    const firstRowLink = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
      'table tbody tr td a',
    )!;
    expect(firstRowLink.getAttribute('href')).toBe('/users/9223372036854775807');
    expect(firstRowLink.textContent?.trim()).toBe('synthetic-active');
    expect(firstRowLink.getAttribute('aria-label')).toBe('Abrir usuário synthetic-active');
    expect(text).not.toContain('password');
    expect(text).not.toContain('CPF');

    const nextButton = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '[aria-label="Próxima página"]',
    )!;
    nextButton.click();
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/users?page=2&pageSize=20').flush({
      items: [],
      page: 2,
      pageSize: 20,
      totalCount: 21,
    });
    fixture.detectChanges();

    const buttonLabels = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).map((button) => button.textContent?.trim() ?? '');
    expect(buttonLabels).toEqual(['Buscar', '‹', '›']);
  });

  it('sends search terms and resets pagination', () => {
    flushProfiles();
    httpTesting.expectOne('/api/v1/users?page=1&pageSize=20').flush({
      items: [],
      page: 1,
      pageSize: 20,
      totalCount: 0,
    });
    fixture.detectChanges();

    const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      '#user-search',
    )!;
    input.value = 'needle';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const form = (fixture.nativeElement as HTMLElement).querySelector<HTMLFormElement>('form')!;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    const request = httpTesting.expectOne(
      (candidate) =>
        candidate.url === '/api/v1/users'
        && candidate.params.get('search') === 'needle'
        && candidate.params.get('page') === '1',
    );
    expect(request.request.method).toBe('GET');
    request.flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
  });

  it('shows a dedicated forbidden state for HTTP 403', () => {
    flushProfiles();
    httpTesting
      .expectOne('/api/v1/users?page=1&pageSize=20')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar usuários',
    );
  });

  it('shows a distinct failure state for other request errors', () => {
    flushProfiles();
    httpTesting
      .expectOne('/api/v1/users?page=1&pageSize=20')
      .flush({}, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-state="error"]')?.textContent).toContain(
      'Não foi possível carregar os usuários',
    );
  });

  it('sends status and profile filters and resets pagination', () => {
    flushProfiles([{ profileId: '2', description: 'Operator', userCount: 3 }]);
    httpTesting.expectOne('/api/v1/users?page=1&pageSize=20').flush({
      items: [],
      page: 1,
      pageSize: 20,
      totalCount: 0,
    });
    fixture.detectChanges();

    const statusSelect = (
      fixture.nativeElement as HTMLElement
    ).querySelector<HTMLSelectElement>('#user-status-filter')!;
    expect(Array.from(statusSelect.options).map((option) => option.textContent?.trim())).toEqual([
      'Todos',
      'Ativos',
      'Inativos',
    ]);

    statusSelect.value = 'active';
    statusSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const statusRequest = httpTesting.expectOne(
      (candidate) =>
        candidate.url === '/api/v1/users'
        && candidate.params.get('active') === 'true'
        && candidate.params.get('page') === '1',
    );
    expect(statusRequest.request.params.has('profileId')).toBe(false);
    statusRequest.flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
    fixture.detectChanges();

    const profileSelect = (
      fixture.nativeElement as HTMLElement
    ).querySelector<HTMLSelectElement>('#user-profile-filter')!;
    expect(Array.from(profileSelect.options).map((option) => option.textContent?.trim())).toEqual([
      'Todos',
      'Operator',
    ]);
    profileSelect.value = '2';
    profileSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const profileRequest = httpTesting.expectOne(
      (candidate) =>
        candidate.url === '/api/v1/users'
        && candidate.params.get('profileId') === '2'
        && candidate.params.get('active') === 'true',
    );
    profileRequest.flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
  });

  it('keeps the directory usable when the profile lookup fails', () => {
    httpTesting
      .expectOne('/api/v1/profiles')
      .flush({}, { status: 503, statusText: 'Service Unavailable' });
    httpTesting.expectOne('/api/v1/users?page=1&pageSize=20').flush({
      items: [
        {
          userId: '9',
          displayName: 'Gamma Person',
          userName: 'gamma',
          email: null,
          profileName: 'Manager',
          active: true,
        },
      ],
      page: 1,
      pageSize: 20,
      totalCount: 1,
    });
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Gamma Person');
    const profileSelect = (
      fixture.nativeElement as HTMLElement
    ).querySelector<HTMLSelectElement>('#user-profile-filter')!;
    expect(Array.from(profileSelect.options).map((option) => option.textContent?.trim())).toEqual([
      'Todos',
    ]);
  });

  it('hides the actions column and keeps the read-only badge without write tags', () => {
    flushProfiles();
    httpTesting.expectOne('/api/v1/users?page=1&pageSize=20').flush(usersPage([gamma]));
    fixture.detectChanges();

    const headers = Array.from(element().querySelectorAll('table thead th')).map((th) =>
      th.textContent?.trim(),
    );
    expect(headers).not.toContain('Ações');
    expect(element().querySelectorAll('.row-button').length).toBe(0);
    expect(element().querySelector('.readonly-badge')?.textContent).toContain('Somente leitura');
  });

  it('shows the actions allowed by each tag and updates a user through the dialog', () => {
    authenticatedWith(['TAG:1004']);
    flushProfiles([{ profileId: '1', description: 'Manager', userCount: 1 }]);
    httpTesting.expectOne('/api/v1/users?page=1&pageSize=20').flush(usersPage([gamma]));
    fixture.detectChanges();

    expect(element().querySelector('.readonly-badge')).toBeNull();
    expect(element().querySelector(`[data-action-user="9"]`)).not.toBeNull();
    expect(element().querySelector(`[data-active-user="9"]`)).toBeNull();

    element().querySelector<HTMLButtonElement>(`[data-action-user="9"]`)!.click();
    fixture.detectChanges();
    expect(element().querySelector('[role="dialog"]')).not.toBeNull();

    const nameInput = element().querySelector<HTMLInputElement>('#user-form-display-name')!;
    nameInput.value = 'Gamma Updated';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    element()
      .querySelector<HTMLFormElement>('#user-form-display-name')!
      .closest('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    const update = httpTesting.expectOne('/api/v1/users/9');
    expect(update.request.method).toBe('PUT');
    expect((update.request.body as { displayName: string }).displayName).toBe('Gamma Updated');
    update.flush({ id: '9' });
    fixture.detectChanges();

    expect(element().querySelector('[role="dialog"]')).toBeNull();
    expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
      'Usuário atualizado com sucesso',
    );
    httpTesting
      .expectOne('/api/v1/users?page=1&pageSize=20')
      .flush(usersPage([{ ...gamma, displayName: 'Gamma Updated' }]));
    fixture.detectChanges();
    expect(element().textContent).toContain('Gamma Updated');
  });

  it('deactivates and reactivates a user only after confirmation', () => {
    authenticatedWith(['TAG:1003']);
    const originalConfirm = window.confirm;
    let confirmAnswer = false;
    window.confirm = () => confirmAnswer;

    try {
      flushProfiles();
      httpTesting.expectOne('/api/v1/users?page=1&pageSize=20').flush(usersPage([gamma]));
      fixture.detectChanges();

      expect(element().querySelector(`[data-action-user="9"]`)).toBeNull();
      const activeButton = element().querySelector<HTMLButtonElement>(`[data-active-user="9"]`)!;
      expect(activeButton.textContent?.trim()).toBe('Desativar');

      activeButton.click();
      fixture.detectChanges();
      httpTesting.expectNone('/api/v1/users/9/deactivate');

      confirmAnswer = true;
      activeButton.click();
      fixture.detectChanges();
      const deactivate = httpTesting.expectOne('/api/v1/users/9/deactivate');
      expect(deactivate.request.method).toBe('POST');
      deactivate.flush({ id: '9', active: false });
      fixture.detectChanges();

      httpTesting
        .expectOne('/api/v1/users?page=1&pageSize=20')
        .flush(usersPage([{ ...gamma, active: false }]));
      fixture.detectChanges();
      expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
        'Usuário desativado com sucesso',
      );
      const reactivateButton = element().querySelector<HTMLButtonElement>(
        `[data-active-user="9"]`,
      )!;
      expect(reactivateButton.textContent?.trim()).toBe('Reativar');

      reactivateButton.click();
      fixture.detectChanges();
      httpTesting.expectOne('/api/v1/users/9/activate').flush({ id: '9', active: true });
      fixture.detectChanges();
      httpTesting.expectOne('/api/v1/users?page=1&pageSize=20').flush(usersPage([gamma]));
      fixture.detectChanges();
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('shows an explicit error when the status change is forbidden or fails', () => {
    authenticatedWith(['TAG:1003']);
    const originalConfirm = window.confirm;
    window.confirm = () => true;

    try {
      flushProfiles();
      httpTesting.expectOne('/api/v1/users?page=1&pageSize=20').flush(usersPage([gamma]));
      fixture.detectChanges();

      element().querySelector<HTMLButtonElement>(`[data-active-user="9"]`)!.click();
      fixture.detectChanges();
      httpTesting
        .expectOne('/api/v1/users/9/deactivate')
        .flush({}, { status: 403, statusText: 'Forbidden' });
      fixture.detectChanges();
      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'Sem permissão para alterar a situação do usuário',
      );
    } finally {
      window.confirm = originalConfirm;
    }
  });
});
