import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { ProfilesPageComponent } from './profiles-page.component';

describe('ProfilesPageComponent', () => {
  let fixture: ComponentFixture<ProfilesPageComponent>;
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

  function findButton(label: string): HTMLButtonElement | undefined {
    return Array.from(element().querySelectorAll<HTMLButtonElement>('button')).find(
      (button) => button.textContent?.trim() === label,
    );
  }

  const profiles = [
    { profileId: '1', description: 'Administrador', userCount: 4 },
    { profileId: '2', description: 'Operador', userCount: 2 },
  ];

  const permissionsFor = (profileId: string, profileName: string) => ({
    profileId,
    profileName,
    areas: [
      {
        areaId: '10',
        title: 'Cadastros',
        hierarchy: 1,
        order: 1,
        subItem: 11,
        tag: 1000,
        selected: true,
      },
      {
        areaId: '11',
        title: 'Usuários',
        hierarchy: 11,
        order: 1,
        subItem: 0,
        tag: 1011,
        selected: false,
      },
    ],
  });

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [ProfilesPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProfilesPageComponent);
    httpTesting = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  function normalizedText(): string {
    return ((fixture.nativeElement as HTMLElement).textContent ?? '').replace(/\s+/g, ' ').trim();
  }

  it('shows loading and then the explicit empty state', () => {
    expect(fixture.nativeElement.querySelector('[data-state="loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/profiles').flush([]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-state="empty"]')?.textContent).toContain(
      'Nenhum perfil encontrado',
    );
  });

  it('loads the first profile permissions and renders the read-only tree', () => {
    httpTesting.expectOne('/api/v1/profiles').flush(profiles);
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('[data-permission-state="loading"]'),
    ).not.toBeNull();

    httpTesting
      .expectOne('/api/v1/profiles/1/permissions')
      .flush(permissionsFor('1', 'Administrador'));
    fixture.detectChanges();

    const text = normalizedText();
    expect(text).toContain('Administrador');
    expect(text).toContain('4 usuários');
    expect(text).toContain('Cadastros');
    expect(text).toContain('TAG 1011');
    expect(text).toContain('1 de 2 áreas liberadas');
    expect(fixture.nativeElement.querySelectorAll('.permission-row').length).toBe(2);
    expect(text).not.toContain('Salvar');
  });

  it('loads permissions when another profile is selected', () => {
    httpTesting.expectOne('/api/v1/profiles').flush(profiles);
    httpTesting
      .expectOne('/api/v1/profiles/1/permissions')
      .flush(permissionsFor('1', 'Administrador'));
    fixture.detectChanges();

    const options = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.profile-option'),
    );
    options[1].click();
    fixture.detectChanges();

    httpTesting
      .expectOne('/api/v1/profiles/2/permissions')
      .flush(permissionsFor('2', 'Operador'));
    fixture.detectChanges();

    expect(normalizedText()).toContain('Operador');
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('.profile-option.selected')?.textContent,
    ).toContain('Operador');
  });

  it('shows a forbidden state when the profile list is denied', () => {
    httpTesting
      .expectOne('/api/v1/profiles')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar perfis',
    );
  });

  it('shows a permissions error and retries', () => {
    httpTesting.expectOne('/api/v1/profiles').flush(profiles);
    httpTesting
      .expectOne('/api/v1/profiles/1/permissions')
      .flush({}, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('[data-permission-state="error"]')?.textContent,
    ).toContain('Não foi possível carregar as permissões');

    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.secondary-button',
    )!.click();
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/profiles/1/permissions')
      .flush(permissionsFor('1', 'Administrador'));
    fixture.detectChanges();

    expect(normalizedText()).toContain('Cadastros');
  });

  it('shows a forbidden permissions state', () => {
    httpTesting.expectOne('/api/v1/profiles').flush(profiles);
    httpTesting
      .expectOne('/api/v1/profiles/1/permissions')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('[data-permission-state="forbidden"]')?.textContent,
    ).toContain('Sem permissão para consultar as permissões');
  });

  it('hides every management action without write tags', () => {
    httpTesting.expectOne('/api/v1/profiles').flush(profiles);
    httpTesting
      .expectOne('/api/v1/profiles/1/permissions')
      .flush(permissionsFor('1', 'Administrador'));
    fixture.detectChanges();

    expect(findButton('Novo perfil')).toBeUndefined();
    expect(findButton('Renomear perfil')).toBeUndefined();
    expect(findButton('Excluir perfil')).toBeUndefined();
    expect(findButton('Salvar permissões')).toBeUndefined();
    expect(element().querySelectorAll('[data-area-checkbox]').length).toBe(0);
    expect(element().querySelector('.readonly-badge')?.textContent).toContain('Somente leitura');
  });

  it('creates a profile through the dialog and selects it', () => {
    authenticatedWith(['TAG:1005']);
    httpTesting.expectOne('/api/v1/profiles').flush(profiles);
    httpTesting
      .expectOne('/api/v1/profiles/1/permissions')
      .flush(permissionsFor('1', 'Administrador'));
    fixture.detectChanges();

    findButton('Novo perfil')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[role="dialog"]')).not.toBeNull();

    const input = element().querySelector<HTMLInputElement>('#profile-form-description')!;
    input.value = 'Auditor';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    input.closest('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    const create = httpTesting.expectOne('/api/v1/profiles');
    expect(create.request.method).toBe('POST');
    create.flush({ id: '3' });
    fixture.detectChanges();

    expect(element().querySelector('[role="dialog"]')).toBeNull();
    expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
      'Perfil criado com sucesso',
    );

    const reloaded = [...profiles, { profileId: '3', description: 'Auditor', userCount: 0 }];
    httpTesting.expectOne('/api/v1/profiles').flush(reloaded);
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/profiles/3/permissions')
      .flush(permissionsFor('3', 'Auditor'));
    fixture.detectChanges();

    expect(element().querySelector('.profile-option.selected')?.textContent).toContain('Auditor');
  });

  it('renames the selected non-administrator profile', () => {
    authenticatedWith(['TAG:1007']);
    httpTesting.expectOne('/api/v1/profiles').flush(profiles);
    httpTesting
      .expectOne('/api/v1/profiles/1/permissions')
      .flush(permissionsFor('1', 'Administrador'));
    fixture.detectChanges();

    expect(findButton('Renomear perfil')).toBeUndefined();

    element().querySelectorAll<HTMLButtonElement>('.profile-option')[1].click();
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/profiles/2/permissions')
      .flush(permissionsFor('2', 'Operador'));
    fixture.detectChanges();

    findButton('Renomear perfil')!.click();
    fixture.detectChanges();
    const input = element().querySelector<HTMLInputElement>('#profile-form-description')!;
    expect(input.value).toBe('Operador');
    input.value = 'Operador de caixa';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    input.closest('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    const rename = httpTesting.expectOne('/api/v1/profiles/2');
    expect(rename.request.method).toBe('PUT');
    rename.flush({ id: '2', description: 'Operador de caixa' });
    fixture.detectChanges();

    const updated = [
      profiles[0],
      { profileId: '2', description: 'Operador de caixa', userCount: 2 },
    ];
    httpTesting.expectOne('/api/v1/profiles').flush(updated);
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/profiles/2/permissions')
      .flush(permissionsFor('2', 'Operador de caixa'));
    fixture.detectChanges();

    expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
      'Perfil atualizado com sucesso',
    );
    expect(element().querySelector('.profile-option.selected')?.textContent).toContain(
      'Operador de caixa',
    );
  });

  it('deletes an unused profile after confirmation and surfaces server errors', () => {
    authenticatedWith(['TAG:1006']);
    const originalConfirm = window.confirm;
    window.confirm = () => true;

    try {
      const list = [
        { profileId: '1', description: 'Administrador', userCount: 4 },
        { profileId: '2', description: 'Operador', userCount: 2 },
        { profileId: '3', description: 'Auditor', userCount: 0 },
      ];
      httpTesting.expectOne('/api/v1/profiles').flush(list);
      httpTesting
        .expectOne('/api/v1/profiles/1/permissions')
        .flush(permissionsFor('1', 'Administrador'));
      fixture.detectChanges();

      expect(findButton('Excluir perfil')).toBeUndefined();

      element().querySelectorAll<HTMLButtonElement>('.profile-option')[1].click();
      fixture.detectChanges();
      httpTesting
        .expectOne('/api/v1/profiles/2/permissions')
        .flush(permissionsFor('2', 'Operador'));
      fixture.detectChanges();
      expect(findButton('Excluir perfil')!.disabled).toBe(true);

      element().querySelectorAll<HTMLButtonElement>('.profile-option')[2].click();
      fixture.detectChanges();
      httpTesting
        .expectOne('/api/v1/profiles/3/permissions')
        .flush(permissionsFor('3', 'Auditor'));
      fixture.detectChanges();
      const deleteButton = findButton('Excluir perfil')!;
      expect(deleteButton.disabled).toBe(false);

      deleteButton.click();
      fixture.detectChanges();
      httpTesting
        .expectOne('/api/v1/profiles/3')
        .flush({ error: 'PROFILE_IN_USE' }, { status: 409, statusText: 'Conflict' });
      fixture.detectChanges();
      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'possui usuários associados',
      );

      deleteButton.click();
      fixture.detectChanges();
      httpTesting.expectOne('/api/v1/profiles/3').flush(null);
      fixture.detectChanges();
      expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
        'Perfil excluído com sucesso',
      );

      httpTesting.expectOne('/api/v1/profiles').flush(list.slice(0, 2));
      fixture.detectChanges();
      httpTesting
        .expectOne('/api/v1/profiles/1/permissions')
        .flush(permissionsFor('1', 'Administrador'));
      fixture.detectChanges();
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('keeps the administrator profile fully protected and editable state read-only', () => {
    authenticatedWith(['TAG:1008']);
    const list = [
      { profileId: '9', description: 'Administrador', userCount: 1 },
      { profileId: '2', description: 'Operador', userCount: 0 },
    ];
    httpTesting.expectOne('/api/v1/profiles').flush(list);
    httpTesting
      .expectOne('/api/v1/profiles/9/permissions')
      .flush(permissionsFor('9', 'Administrador'));
    fixture.detectChanges();

    expect(element().querySelector('[data-protected-note="true"]')?.textContent).toContain(
      'perfil Administrador mantém todas as áreas liberadas',
    );
    expect(findButton('Salvar permissões')).toBeUndefined();
    expect(element().querySelectorAll('[data-area-checkbox]').length).toBe(0);
  });

  it('toggles permissions and saves the confirmed set', () => {
    authenticatedWith(['TAG:1008']);
    const originalConfirm = window.confirm;
    let confirmAnswer = false;
    window.confirm = () => confirmAnswer;

    try {
      httpTesting.expectOne('/api/v1/profiles').flush(profiles);
      httpTesting
        .expectOne('/api/v1/profiles/1/permissions')
        .flush(permissionsFor('1', 'Administrador'));
      fixture.detectChanges();

      element().querySelectorAll<HTMLButtonElement>('.profile-option')[1].click();
      fixture.detectChanges();
      httpTesting
        .expectOne('/api/v1/profiles/2/permissions')
        .flush(permissionsFor('2', 'Operador'));
      fixture.detectChanges();

      const checkboxes = () =>
        Array.from(element().querySelectorAll<HTMLInputElement>('[data-area-checkbox]'));
      expect(checkboxes().map((box) => box.checked)).toEqual([true, false]);

      checkboxes()[1].click();
      fixture.detectChanges();
      expect(checkboxes().map((box) => box.checked)).toEqual([true, true]);

      findButton('Salvar permissões')!.click();
      fixture.detectChanges();
      httpTesting.expectNone('/api/v1/profiles/2/permissions');

      confirmAnswer = true;
      findButton('Salvar permissões')!.click();
      fixture.detectChanges();
      const save = httpTesting.expectOne('/api/v1/profiles/2/permissions');
      expect(save.request.method).toBe('PUT');
      expect(save.request.body).toEqual({ areaIds: ['10', '11'] });
      save.flush({ profileId: '2', selectedCount: 2, allAreasSelected: false });
      fixture.detectChanges();

      expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
        'Permissões atualizadas (2 áreas)',
      );
      const updated = permissionsFor('2', 'Operador');
      updated.areas[1].selected = true;
      httpTesting.expectOne('/api/v1/profiles/2/permissions').flush(updated);
      fixture.detectChanges();

      findButton('Desmarcar todas')!.click();
      fixture.detectChanges();
      expect(checkboxes().map((box) => box.checked)).toEqual([false, false]);
      findButton('Marcar todas')!.click();
      fixture.detectChanges();
      expect(checkboxes().map((box) => box.checked)).toEqual([true, true]);
      checkboxes()[0].click();
      fixture.detectChanges();
      expect(checkboxes().map((box) => box.checked)).toEqual([false, true]);

      findButton('Salvar permissões')!.click();
      fixture.detectChanges();
      const rejected = httpTesting.expectOne('/api/v1/profiles/2/permissions');
      expect(rejected.request.body).toEqual({ areaIds: ['11'] });
      rejected.flush({}, { status: 403, statusText: 'Forbidden' });
      fixture.detectChanges();
      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'Sem permissão para esta operação',
      );
    } finally {
      window.confirm = originalConfirm;
    }
  });
});
