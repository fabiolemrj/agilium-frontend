import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UserDirectoryEntry } from './user-directory.models';
import { UserEditDialogComponent } from './user-edit-dialog.component';

describe('UserEditDialogComponent', () => {
  let fixture: ComponentFixture<UserEditDialogComponent>;
  let httpTesting: HttpTestingController;

  const entry: UserDirectoryEntry = {
    userId: '9223372036854775807',
    displayName: 'Gamma Person',
    userName: 'gamma',
    email: 'gamma@example.test',
    profileName: 'Manager',
    active: true,
    profileId: '1',
  };

  const profiles = [
    { profileId: '1', description: 'Manager', userCount: 1 },
    { profileId: '2', description: 'Operator', userCount: 2 },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UserEditDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(UserEditDialogComponent);
    fixture.componentRef.setInput('entry', entry);
    fixture.componentRef.setInput('profiles', profiles);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function submitForm(): void {
    element()
      .querySelector<HTMLFormElement>('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
  }

  function setInput(selector: string, value: string, eventName = 'input'): void {
    const input = element().querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event(eventName, { bubbles: true }));
    fixture.detectChanges();
  }

  it('prefills the form and preserves the current profile as a fallback option', () => {
    expect(element().querySelector<HTMLInputElement>('#user-form-display-name')!.value).toBe(
      'Gamma Person',
    );
    expect(element().querySelector<HTMLInputElement>('#user-form-user-name')!.value).toBe('gamma');
    expect(element().querySelector<HTMLInputElement>('#user-form-email')!.value).toBe(
      'gamma@example.test',
    );
    expect(element().querySelector<HTMLSelectElement>('#user-form-profile')!.value).toBe('1');
    expect(element().querySelector('[aria-invalid="true"]')).toBeNull();
    expect(element().textContent).not.toContain('password');
  });

  it('shows the current profile when the profile lookup is unavailable', () => {
    fixture.componentRef.setInput('profiles', []);
    fixture.detectChanges();

    const options = Array.from(
      element().querySelectorAll<HTMLOptionElement>('#user-form-profile option'),
    ).map((option) => option.textContent?.trim());
    expect(options).toContain('Manager');
  });

  it('validates fields locally, marks them and focuses the first invalid one', () => {
    setInput('#user-form-display-name', '   ');
    setInput('#user-form-user-name', 'ga mma');
    setInput('#user-form-email', 'sem-arroba');
    submitForm();

    expect(
      element().querySelector<HTMLInputElement>('#user-form-display-name')!.getAttribute(
        'aria-invalid',
      ),
    ).toBe('true');
    expect(element().querySelector('[data-field-error="displayName"]')?.textContent).toContain(
      'Informe o nome',
    );
    expect(element().querySelector('[data-field-error="userName"]')?.textContent).toContain(
      'espaços',
    );
    expect(element().querySelector('[data-field-error="email"]')?.textContent).toContain(
      'E-mail inválido',
    );
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Corrija os campos destacados',
    );
    expect(document.activeElement).toBe(
      element().querySelector<HTMLInputElement>('#user-form-display-name'),
    );
    httpTesting.expectNone('/api/v1/users/9223372036854775807');
  });

  it('sends the normalized payload and emits saved on success', () => {
    let savedCount = 0;
    fixture.componentInstance.saved.subscribe(() => (savedCount += 1));

    setInput('#user-form-display-name', '  Gamma Updated ');
    setInput('#user-form-user-name', 'gamma2');
    setInput('#user-form-email', '  gamma2@example.test ');
    setInput('#user-form-profile', '2', 'change');
    submitForm();

    const request = httpTesting.expectOne('/api/v1/users/9223372036854775807');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      displayName: 'Gamma Updated',
      userName: 'gamma2',
      email: 'gamma2@example.test',
      profileId: '2',
    });
    expect(element().querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(
      true,
    );
    request.flush({ id: '9223372036854775807' });
    fixture.detectChanges();

    expect(savedCount).toBe(1);
  });

  it('clears the optional email as null', () => {
    setInput('#user-form-email', '   ');
    submitForm();

    const request = httpTesting.expectOne('/api/v1/users/9223372036854775807');
    expect((request.request.body as { email: string | null }).email).toBeNull();
    request.flush({ id: '9223372036854775807' });
  });

  it('maps a duplicate user name conflict to the user name field', () => {
    setInput('#user-form-user-name', 'alpha');
    submitForm();

    httpTesting
      .expectOne('/api/v1/users/9223372036854775807')
      .flush({ error: 'USER_NAME_ALREADY_EXISTS' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();

    expect(element().querySelector('[data-field-error="userName"]')?.textContent).toContain(
      'Já existe um usuário com este nome de usuário',
    );
    expect(document.activeElement).toBe(
      element().querySelector<HTMLInputElement>('#user-form-user-name'),
    );
  });

  it('maps server validation errors to fields and clears them when the field changes', () => {
    setInput('#user-form-email', 'server@example.test');
    submitForm();

    httpTesting.expectOne('/api/v1/users/9223372036854775807').flush(
      {
        type: 'https://tools.ietf.org/html/rfc9110#section-15.5.1',
        title: 'One or more validation errors occurred.',
        status: 400,
        errors: { email: ['Email is invalid.'], profileId: ['Profile was not found.'] },
      },
      { status: 400, statusText: 'Bad Request' },
    );
    fixture.detectChanges();

    expect(element().querySelector('[data-field-error="email"]')?.textContent).toContain(
      'E-mail inválido',
    );
    expect(element().querySelector('[data-field-error="profileId"]')?.textContent).toContain(
      'Perfil inválido',
    );

    setInput('#user-form-email', 'valid@example.test');
    expect(element().querySelector('[data-field-error="email"]')).toBeNull();
    expect(element().querySelector('[data-field-error="profileId"]')).not.toBeNull();
  });

  it('shows explicit forbidden, not-found and reference errors', () => {
    submitForm();
    httpTesting
      .expectOne('/api/v1/users/9223372036854775807')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Sem permissão para editar usuários',
    );

    submitForm();
    httpTesting
      .expectOne('/api/v1/users/9223372036854775807')
      .flush({}, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Usuário não encontrado',
    );

    submitForm();
    httpTesting
      .expectOne('/api/v1/users/9223372036854775807')
      .flush({ error: 'USER_REFERENCE_MISSING' }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Perfil não encontrado',
    );
  });

  it('cancels through the cancel button, backdrop click and Escape key', () => {
    let cancelledCount = 0;
    fixture.componentInstance.cancelled.subscribe(() => (cancelledCount += 1));

    element().querySelector<HTMLButtonElement>('.secondary-button')!.click();
    element()
      .querySelector<HTMLElement>('[data-modal="backdrop"]')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    expect(cancelledCount).toBe(3);
  });
});
