import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProfileFormDialogComponent } from './profile-form-dialog.component';

describe('ProfileFormDialogComponent', () => {
  let fixture: ComponentFixture<ProfileFormDialogComponent>;
  let httpTesting: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProfileFormDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function create(mode: 'create' | 'rename', profileId: string | null, initial: string): void {
    fixture = TestBed.createComponent(ProfileFormDialogComponent);
    fixture.componentRef.setInput('mode', mode);
    fixture.componentRef.setInput('profileId', profileId);
    fixture.componentRef.setInput('initialDescription', initial);
    fixture.detectChanges();
  }

  function submitForm(): void {
    element()
      .querySelector<HTMLFormElement>('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
  }

  function setDescription(value: string): void {
    const input = element().querySelector<HTMLInputElement>('#profile-form-description')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  it('validates the description before calling the API', () => {
    create('create', null, '');
    expect(element().querySelector('h2')?.textContent).toContain('Novo perfil');

    submitForm();
    expect(element().querySelector('[data-field-error="description"]')?.textContent).toContain(
      'Informe o nome do perfil',
    );

    setDescription('a'.repeat(51));
    submitForm();
    expect(element().querySelector('[data-field-error="description"]')?.textContent).toContain(
      'no máximo 50 caracteres',
    );
    httpTesting.expectNone('/api/v1/profiles');
  });

  it('creates a profile with the trimmed description and emits saved', () => {
    create('create', null, '');
    let saved: { mode: string; id?: string; description: string } | undefined;
    fixture.componentInstance.saved.subscribe((value) => (saved = value));

    setDescription('  Auditor  ');
    submitForm();

    const request = httpTesting.expectOne('/api/v1/profiles');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ description: 'Auditor' });
    request.flush({ id: '3' });

    expect(saved).toEqual({ mode: 'create', id: '3', description: 'Auditor' });
  });

  it('renames the profile through PUT', () => {
    create('rename', '2', 'Operador');
    expect(element().querySelector('h2')?.textContent).toContain('Renomear perfil');
    expect(element().querySelector<HTMLInputElement>('#profile-form-description')!.value).toBe(
      'Operador',
    );

    setDescription('Operador de caixa');
    submitForm();

    const request = httpTesting.expectOne('/api/v1/profiles/2');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ description: 'Operador de caixa' });
    request.flush({ id: '2', description: 'Operador de caixa' });
  });

  it('maps duplicate, protected, forbidden and not-found errors', () => {
    create('create', null, 'Auditor');

    submitForm();
    httpTesting
      .expectOne('/api/v1/profiles')
      .flush({ error: 'PROFILE_DESCRIPTION_ALREADY_EXISTS' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(element().querySelector('[data-field-error="description"]')?.textContent).toContain(
      'Já existe um perfil com este nome',
    );

    submitForm();
    httpTesting
      .expectOne('/api/v1/profiles')
      .flush({ error: 'PROFILE_PROTECTED' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'perfil Administrador não pode ser alterado',
    );

    submitForm();
    httpTesting
      .expectOne('/api/v1/profiles')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Sem permissão para criar perfis',
    );

    submitForm();
    httpTesting
      .expectOne('/api/v1/profiles')
      .flush({}, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(element().querySelector('[data-form="error"]')?.textContent).toContain(
      'Verifique os dados informados',
    );
  });

  it('cancels through the button, backdrop and Escape', () => {
    create('rename', '2', 'Operador');
    let cancelled = 0;
    fixture.componentInstance.cancelled.subscribe(() => (cancelled += 1));

    element().querySelector<HTMLButtonElement>('.secondary-button')!.click();
    element()
      .querySelector<HTMLElement>('[data-modal="backdrop"]')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    expect(cancelled).toBe(3);
  });
});
