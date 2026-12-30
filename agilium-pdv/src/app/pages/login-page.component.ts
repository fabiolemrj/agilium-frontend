import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../auth.service';
import { CompanyOption, LoginRequest } from '../auth.models';

const maxInt64 = BigInt('9223372036854775807');

function companyIdValidator(control: AbstractControl): ValidationErrors | null {
  const value: unknown = control.value;
  if (typeof value !== 'string' || !/^[1-9]\d{0,18}$/.test(value)) {
    return null;
  }

  return BigInt(value) <= maxInt64 ? null : { maxInt64: true };
}

@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule],
  styleUrl: './login-page.component.scss',
  templateUrl: './login-page.component.html',
})
export class LoginPageComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly submitting = signal(false);
  protected readonly companiesLoading = signal(true);
  protected readonly companies = signal<CompanyOption[]>([]);
  protected readonly companiesError = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly form = new FormGroup({
    companyId: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/^[1-9]\d{0,18}$/), companyIdValidator],
    }),
    userName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  ngOnInit(): void {
    this.auth
      .getCompanies()
      .pipe(finalize(() => this.companiesLoading.set(false)))
      .subscribe({
        next: (companies) => {
          this.companies.set(companies);
          if (companies.length === 0) {
            this.companiesError.set('Nenhuma empresa cadastrada foi encontrada.');
          }
        },
        error: () => {
          this.companiesError.set('Não foi possível carregar as empresas. Verifique a API.');
        },
      });
  }

  protected submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    const values = this.form.getRawValue();
    const request: LoginRequest = {
      application: 'PDV',
      companyId: values.companyId,
      userName: values.userName,
      password: values.password,
    };

    this.errorMessage.set(null);
    this.submitting.set(true);
    const company = this.companies().find((item) => item.companyId === request.companyId);
    this.auth
      .login(request, company)
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => {
          const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
          const destination =
            returnUrl?.startsWith('/') && !returnUrl.startsWith('//')
              ? returnUrl
              : '/operations';
          void this.router.navigateByUrl(destination);
        },
        error: (error: unknown) => this.errorMessage.set(this.describeError(error)),
      });
  }

  private describeError(error: unknown): string {
    if (error instanceof Error && error.message === 'COMPANY_ID_INVALID') {
      return 'Informe um código de empresa válido.';
    }
    if (error instanceof Error && error.message === 'LOGIN_RESPONSE_INVALID') {
      return 'A API retornou uma resposta de login inválida.';
    }
    if (!(error instanceof HttpErrorResponse)) {
      return 'Não foi possível concluir o login. Tente novamente.';
    }
    if (error.status === 0) {
      return 'Não foi possível conectar à API do PDV. Verifique se ela está disponível.';
    }
    if (error.status === 401) {
      switch (this.getErrorCode(error)) {
        case 'USER_NOT_AUTHORIZED_FOR_COMPANY':
          return 'Este usuário não está autorizado para a empresa selecionada.';
        case 'USER_INACTIVE':
          return 'Usuário inativo. Procure o administrador para reativá-lo.';
        case 'LICENSE_NOT_FOUND':
          return 'Não foi encontrada licença para a empresa selecionada.';
        case 'LICENSE_VALIDATION_PENDING':
        case 'LICENSE_ONLINE_VALIDATION_REQUIRED':
          return 'A validação da licença está pendente. Verifique a validação periódica no Agilium Manager.';
        case 'LICENSE_INVALID': {
          const diagnostic = this.getErrorText(error, 'licenseValidationResult');
          return diagnostic
            ? `Licença inválida para esta empresa (${diagnostic}).`
            : 'Licença inválida para esta empresa.';
        }
        default:
          return 'Credenciais, empresa ou licença inválidas.';
      }
    }
    if (error.status === 403 && this.getErrorCode(error) === 'PASSWORD_CHANGE_REQUIRED') {
      return 'É necessário trocar a senha temporária. O fluxo de troca ainda não está integrado.';
    }
    if (error.status === 503) {
      switch (this.getErrorCode(error)) {
        case 'AUTHENTICATION_DATABASE_UNAVAILABLE':
          return 'A API não conseguiu acessar o banco de autenticação.';
        case 'JWT_SIGNING_KEY_NOT_CONFIGURED':
          return 'A API ainda não está configurada para emitir sessões.';
        case 'AUTHENTICATION_NOT_CONFIGURED':
        case 'DATABASE_CONNECTION_STRING_INVALID':
          return 'A autenticação da API ainda não está configurada.';
        default:
          return 'A API do PDV está temporariamente indisponível.';
      }
    }
    return 'Não foi possível concluir o login. Tente novamente.';
  }

  private getErrorCode(error: HttpErrorResponse): string | null {
    return this.getErrorText(error, 'error');
  }

  private getErrorText(error: HttpErrorResponse, key: string): string | null {
    const body: unknown = error.error;
    if (
      typeof body === 'object' &&
      body !== null &&
      key in body &&
      typeof (body as Record<string, unknown>)[key] === 'string'
    ) {
      return (body as Record<string, unknown>)[key] as string;
    }
    return null;
  }
}
