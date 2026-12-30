import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { LoginRequest } from '../auth.models';
import { AuthService } from '../auth.service';
import { LoginPageComponent } from './login-page.component';

describe('LoginPageComponent', () => {
  let navigateByUrl: ReturnType<typeof vi.fn>;
  let login: ReturnType<typeof vi.fn>;
  let getCompanies: ReturnType<typeof vi.fn>;

  function element(fixture: ComponentFixture<LoginPageComponent>): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function configure(): Promise<ComponentFixture<LoginPageComponent>> {
    await TestBed.configureTestingModule({
      imports: [LoginPageComponent],
      providers: [
        { provide: AuthService, useValue: { login, getCompanies } },
        { provide: Router, useValue: { navigateByUrl } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: { get: () => null } } },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(LoginPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  function fillAndSubmit(fixture: ComponentFixture<LoginPageComponent>): void {
    const root = element(fixture);
    const company = root.querySelector<HTMLSelectElement>('#companyId')!;
    company.value = '7';
    company.dispatchEvent(new Event('change'));
    const userName = root.querySelector<HTMLInputElement>('#userName')!;
    userName.value = 'operador';
    userName.dispatchEvent(new Event('input'));
    const password = root.querySelector<HTMLInputElement>('#password')!;
    password.value = 'segredo';
    password.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  beforeEach(() => {
    navigateByUrl = vi.fn(() => Promise.resolve(true));
    login = vi.fn(() => of({}));
    getCompanies = vi.fn(() => of([{ companyId: '7', displayName: 'Empresa Teste' }]));
  });

  it('loads the company options on init', async () => {
    const fixture = await configure();

    expect(getCompanies).toHaveBeenCalled();
    const options = element(fixture).querySelectorAll<HTMLOptionElement>('#companyId option');
    expect(options.length).toBe(2);
    expect(options[1].value).toBe('7');
  });

  it('submits the PDV login and navigates to the operations page', async () => {
    const fixture = await configure();
    fillAndSubmit(fixture);

    const request = login.mock.calls[0][0] as LoginRequest;
    expect(request).toEqual({
      application: 'PDV',
      companyId: '7',
      userName: 'operador',
      password: 'segredo',
    });
    expect(navigateByUrl).toHaveBeenCalledWith('/operations');
  });

  it('shows a friendly message when the credentials are rejected', async () => {
    login = vi.fn(() =>
      throwError(
        () => new HttpErrorResponse({ status: 401, statusText: 'Unauthorized', error: null }),
      ),
    );
    const fixture = await configure();

    fillAndSubmit(fixture);

    expect(element(fixture).querySelector('.login-error')?.textContent).toContain(
      'Credenciais, empresa ou licença inválidas.',
    );
    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it('shows the company authorization message returned by the API', async () => {
    login = vi.fn(() =>
      throwError(
        () =>
          new HttpErrorResponse({
            status: 401,
            statusText: 'Unauthorized',
            error: { error: 'USER_NOT_AUTHORIZED_FOR_COMPANY' },
          }),
      ),
    );
    const fixture = await configure();

    fillAndSubmit(fixture);

    expect(element(fixture).querySelector('.login-error')?.textContent).toContain(
      'não está autorizado para a empresa selecionada',
    );
  });

  it('shows the license validation message returned by the API', async () => {
    login = vi.fn(() =>
      throwError(
        () =>
          new HttpErrorResponse({
            status: 401,
            statusText: 'Unauthorized',
            error: { error: 'LICENSE_VALIDATION_PENDING' },
          }),
      ),
    );
    const fixture = await configure();

    fillAndSubmit(fixture);

    expect(element(fixture).querySelector('.login-error')?.textContent).toContain(
      'validação da licença está pendente',
    );
  });

  it('shows an error when the companies cannot be loaded', async () => {
    getCompanies = vi.fn(() => throwError(() => ({ status: 503, error: null })));
    const fixture = await configure();

    expect(element(fixture).querySelector('.field-error')?.textContent).toContain(
      'Não foi possível carregar as empresas',
    );
  });
});
