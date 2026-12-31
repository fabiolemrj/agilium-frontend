import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { CompaniesPageComponent } from './companies-page.component';

describe('CompaniesPageComponent', () => {
  let fixture: ComponentFixture<CompaniesPageComponent>;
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

  const companies = [
    { companyId: '1', displayName: 'Main Company', authorizedUserCount: 2 },
    { companyId: '2', displayName: 'Other Company', authorizedUserCount: 0 },
  ];

  const usersFor = (companyId: string, displayName: string, count: number) => ({
    companyId,
    displayName,
    users: Array.from({ length: count }, (_, index) => ({
      userId: String(index + 10),
      displayName: `Person ${index + 1}`,
      userName: `person${index + 1}`,
      active: index % 2 === 0,
    })),
  });

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [CompaniesPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CompaniesPageComponent);
    httpTesting = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  function normalizedText(): string {
    return ((fixture.nativeElement as HTMLElement).textContent ?? '').replace(/\s+/g, ' ').trim();
  }

  it('shows loading and then the explicit empty state', () => {
    expect(fixture.nativeElement.querySelector('[data-state="loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/companies').flush([]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-state="empty"]')?.textContent).toContain(
      'Nenhuma empresa cadastrada',
    );
  });

  it('loads the first company users and renders them read-only', () => {
    httpTesting.expectOne('/api/v1/companies').flush(companies);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-users-state="loading"]')).not.toBeNull();

    httpTesting
      .expectOne('/api/v1/companies/1/users')
      .flush(usersFor('1', 'Main Company', 2));
    fixture.detectChanges();

    const text = normalizedText();
    expect(text).toContain('Main Company');
    expect(text).not.toContain('ID 1');
    expect(normalizedText()).not.toContain('companyId');
    expect(text).toContain('Person 1');
    expect(text).toContain('person2');
    expect(text).toContain('Ativo');
    expect(text).toContain('Inativo');
    expect(text).not.toContain('Salvar');
    expect(fixture.nativeElement.querySelectorAll('table tbody tr').length).toBe(2);

    const headers = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('table thead th'),
    ).map((header) => header.textContent?.trim());
    expect(headers).toEqual(['Nome', 'Usuário', 'Status']);
    expect(headers).not.toContain('ID');

    const link = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
      'table tbody tr td a',
    )!;
    expect(link.getAttribute('href')).toBe('/users/10');
    expect(link.textContent?.trim()).toBe('person1');
    expect(link.getAttribute('aria-label')).toBe('Abrir usuário person1');
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('table tbody tr td.user-id'),
    ).toBeNull();
    const cells = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('table tbody tr:first-child td'),
    ).map((cell) => cell.textContent?.trim());
    expect(cells).toEqual(['Person 1', 'person1', 'Ativo']);
    expect(fixture.nativeElement.querySelector('[data-action="new-company"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-action="edit-company"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-action="delete-company"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('.readonly-badge')).not.toBeNull();
  });

  it('loads users when another company is selected', () => {
    httpTesting.expectOne('/api/v1/companies').flush(companies);
    httpTesting
      .expectOne('/api/v1/companies/1/users')
      .flush(usersFor('1', 'Main Company', 2));
    fixture.detectChanges();

    const options = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.company-option'),
    );
    options[1].click();
    fixture.detectChanges();

    httpTesting
      .expectOne('/api/v1/companies/2/users')
      .flush(usersFor('2', 'Other Company', 0));
    fixture.detectChanges();

    expect(normalizedText()).toContain('Nenhum usuário autorizado para esta empresa');
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('.company-option.selected')?.textContent,
    ).toContain('Other Company');
  });

  it('shows a forbidden state when the company list is denied', () => {
    httpTesting
      .expectOne('/api/v1/companies')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar empresas',
    );
  });

  it('shows a users error and retries', () => {
    httpTesting.expectOne('/api/v1/companies').flush(companies);
    httpTesting
      .expectOne('/api/v1/companies/1/users')
      .flush({}, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('[data-users-state="error"]')?.textContent,
    ).toContain('Não foi possível carregar os usuários autorizados');

    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.secondary-button',
    )!.click();
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/companies/1/users')
      .flush(usersFor('1', 'Main Company', 1));
    fixture.detectChanges();

    expect(normalizedText()).toContain('Person 1');
  });

  it('shows a forbidden users state', () => {
    httpTesting.expectOne('/api/v1/companies').flush(companies);
    httpTesting
      .expectOne('/api/v1/companies/1/users')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('[data-users-state="forbidden"]')?.textContent,
    ).toContain('Sem permissão para consultar os usuários desta empresa');
  });

  it('opens the company form for a new company without exposing the company id', () => {
    authenticatedWith(['TAG:1011', 'TAG:2002', 'TAG:2005']);
    httpTesting.expectOne('/api/v1/companies').flush(companies);
    httpTesting
      .expectOne('/api/v1/companies/1/users')
      .flush(usersFor('1', 'Main Company', 2));
    fixture.detectChanges();

    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('[data-action="new-company"]')!
      .click();
    fixture.detectChanges();

    expect(normalizedText()).toContain('Nova empresa');
    expect(fixture.nativeElement.querySelector('#company-form-company-id')).toBeNull();
    expect(fixture.nativeElement.querySelector('#company-form-company-id-readonly')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-company-id-note]')).toBeNull();
    expect(normalizedText()).not.toContain('ID da empresa');
  });

  it('deletes the selected company after confirmation and reloads the list', () => {
    authenticatedWith(['TAG:1011', 'TAG:2003']);
    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      httpTesting.expectOne('/api/v1/companies').flush(companies);
      httpTesting
        .expectOne('/api/v1/companies/1/users')
        .flush(usersFor('1', 'Main Company', 2));
      fixture.detectChanges();

      (fixture.nativeElement as HTMLElement)
        .querySelector<HTMLButtonElement>('[data-action="delete-company"]')!
        .click();
      fixture.detectChanges();

      const remove = httpTesting.expectOne('/api/v1/companies/1');
      expect(remove.request.method).toBe('DELETE');
      remove.flush(null);
      fixture.detectChanges();

      expect(normalizedText()).toContain('Empresa excluída com sucesso.');
      httpTesting.expectOne('/api/v1/companies').flush([companies[1]]);
      httpTesting
        .expectOne('/api/v1/companies/2/users')
        .flush(usersFor('2', 'Other Company', 0));
      fixture.detectChanges();

      expect(
        (fixture.nativeElement as HTMLElement).querySelector('.company-option.selected')
          ?.textContent,
      ).toContain('Other Company');
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('maps the in-use conflict when deleting a company', () => {
    authenticatedWith(['TAG:1011', 'TAG:2003']);
    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      httpTesting.expectOne('/api/v1/companies').flush(companies);
      httpTesting
        .expectOne('/api/v1/companies/1/users')
        .flush(usersFor('1', 'Main Company', 2));
      fixture.detectChanges();

      (fixture.nativeElement as HTMLElement)
        .querySelector<HTMLButtonElement>('[data-action="delete-company"]')!
        .click();
      fixture.detectChanges();

      const remove = httpTesting.expectOne('/api/v1/companies/1');
      remove.flush(
        { error: 'COMPANY_IN_USE' },
        { status: 409, statusText: 'Conflict' },
      );
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('[data-action="error"]')?.textContent).toContain(
        'a empresa possui cadastros ou movimentos vinculados',
      );
    } finally {
      window.confirm = originalConfirm;
    }
  });
});
