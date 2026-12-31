import { HttpClient } from '@angular/common/http';
import { Injectable, Signal, signal } from '@angular/core';
import { Observable, tap, throwError } from 'rxjs';
import { environment } from '../environments/environment';
import { AuthenticatedUser, CompanyOption, LoginRequest, LoginResponse } from './auth.models';

const maxInt64 = BigInt('9223372036854775807');

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly accessTokenState = signal<string | null>(null);
  private readonly currentUserState = signal<AuthenticatedUser | null>(null);
  private readonly currentCompanyState = signal<CompanyOption | null>(null);

  readonly currentUser: Signal<AuthenticatedUser | null> = this.currentUserState.asReadonly();
  readonly currentCompany: Signal<CompanyOption | null> = this.currentCompanyState.asReadonly();

  constructor(private readonly http: HttpClient) {}

  getCompanies(): Observable<CompanyOption[]> {
    return this.http.get<CompanyOption[]>(`${environment.apiBaseUrl}/auth/companies`);
  }

  login(request: LoginRequest, company?: CompanyOption): Observable<LoginResponse> {
    if (!/^[1-9]\d{0,18}$/.test(request.companyId) || BigInt(request.companyId) > maxInt64) {
      return throwError(() => new Error('COMPANY_ID_INVALID'));
    }

    const body = `{"application":${JSON.stringify(request.application)},"userName":${JSON.stringify(request.userName)},"password":${JSON.stringify(request.password)},"companyId":${request.companyId}}`;

    return this.http
      .post<LoginResponse>(`${environment.apiBaseUrl}/auth/login`, body, {
        headers: { 'Content-Type': 'application/json' },
      })
      .pipe(
        tap((response) => {
          if (!response.succeeded || !response.accessToken || !response.user) {
            throw new Error('LOGIN_RESPONSE_INVALID');
          }

          this.accessTokenState.set(response.accessToken);
          this.currentUserState.set(response.user);
          this.currentCompanyState.set(
            company && company.companyId === request.companyId
              ? company
              : { companyId: request.companyId, displayName: '' },
          );
        }),
      );
  }

  accessToken(): string | null {
    return this.accessTokenState();
  }

  isAuthenticated(): boolean {
    return this.accessTokenState() !== null;
  }

  logout(): void {
    if (this.accessTokenState() !== null) {
      this.http.post(`${environment.apiBaseUrl}/auth/logout`, null).subscribe({
        error: () => undefined,
      });
    }

    this.clearSession();
  }

  clearSession(): void {
    this.accessTokenState.set(null);
    this.currentUserState.set(null);
    this.currentCompanyState.set(null);
  }
}
