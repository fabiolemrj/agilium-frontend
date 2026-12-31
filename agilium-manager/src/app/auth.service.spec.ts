import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { authInterceptor } from './auth.interceptor';
import { AuthenticatedUser, LoginRequest, LoginResponse } from './auth.models';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let auth: AuthService;
  let http: HttpClient;
  let httpTesting: HttpTestingController;
  const router = { navigateByUrl: () => Promise.resolve(true) };

  const loginRequest: LoginRequest = {
    application: 'MANAGER',
    userName: 'operador',
    password: 'CaseSensitive',
    companyId: '7',
  };

  const loginResponse: LoginResponse = {
    succeeded: true,
    user: {
      id: 21,
      userName: 'operador',
      displayName: 'Operador',
      companyId: 7,
      roles: ['PROFILE:1'],
      permissions: ['sales.read'],
    },
    accessToken: 'signed-token',
    errorCode: null,
    requiresPasswordChange: false,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: Router, useValue: router },
      ],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpClient);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('loads company options with exact Int64 ids', () => {
    let companies: { companyId: string; displayName: string }[] = [];
    auth.getCompanies().subscribe((result) => (companies = result));

    const request = httpTesting.expectOne('/api/v1/auth/companies');
    expect(request.request.method).toBe('GET');
    request.flush([{ companyId: '9007199254740993', displayName: 'Example company' }]);

    expect(companies).toEqual([{ companyId: '9007199254740993', displayName: 'Example company' }]);
  });

  it('posts the Manager login contract and keeps the returned session in memory', () => {
    auth.login(loginRequest).subscribe();
    const request = httpTesting.expectOne('/api/v1/auth/login');

    expect(request.request.method).toBe('POST');
    expect(request.request.headers.get('Content-Type')).toBe('application/json');
    expect(JSON.parse(request.request.body as string)).toEqual({
      ...loginRequest,
      companyId: 7,
    });
    request.flush(loginResponse);

    expect(auth.isAuthenticated()).toBe(true);
    expect(auth.accessToken()).toBe('signed-token');
    expect(auth.currentUser()?.displayName).toBe('Operador');
  });

  it('preserves an Int64 company id exactly in the JSON request', () => {
    auth.login({ ...loginRequest, companyId: '9007199254740993' }).subscribe();
    const request = httpTesting.expectOne('/api/v1/auth/login');

    expect(request.request.body).toContain('"companyId":9007199254740993');
    expect(request.request.headers.get('Content-Type')).toBe('application/json');
    request.flush(loginResponse);
  });

  it('keeps the company selected at login and clears it when ending the session', () => {
    auth
      .login(loginRequest, { companyId: '7', displayName: 'Example company' })
      .subscribe();
    httpTesting.expectOne('/api/v1/auth/login').flush(loginResponse);

    expect(auth.currentCompany()).toEqual({ companyId: '7', displayName: 'Example company' });

    auth.clearSession();
    expect(auth.currentCompany()).toBeNull();
  });

  it('adds the bearer token only to same-origin requests', () => {
    auth.login(loginRequest).subscribe();
    httpTesting.expectOne('/api/v1/auth/login').flush(loginResponse);

    http.get('/api/v1/profile').subscribe();
    const sameOriginRequest = httpTesting.expectOne('/api/v1/profile');
    expect(sameOriginRequest.request.headers.get('Authorization')).toBe('Bearer signed-token');
    sameOriginRequest.flush({});

    http.get('https://external.example/profile').subscribe();
    const externalRequest = httpTesting.expectOne('https://external.example/profile');
    expect(externalRequest.request.headers.has('Authorization')).toBe(false);
    externalRequest.flush({});
  });

  it('clears user and token when ending the session', () => {
    auth.login(loginRequest).subscribe();
    httpTesting.expectOne('/api/v1/auth/login').flush(loginResponse);

    auth.clearSession();

    expect(auth.isAuthenticated()).toBe(false);
    expect(auth.accessToken()).toBeNull();
    expect(auth.currentUser()).toBeNull();
  });

  it('logs out through the API before clearing the session', () => {
    auth.login(loginRequest).subscribe();
    httpTesting.expectOne('/api/v1/auth/login').flush(loginResponse);

    auth.logout();

    const request = httpTesting.expectOne('/api/v1/auth/logout');
    expect(request.request.method).toBe('POST');
    expect(request.request.headers.get('Authorization')).toBe('Bearer signed-token');
    request.flush(null);

    expect(auth.isAuthenticated()).toBe(false);
    expect(auth.currentUser()).toBeNull();
  });

  it('does not call the logout endpoint when there is no session', () => {
    auth.logout();

    httpTesting.expectNone('/api/v1/auth/logout');
    expect(auth.isAuthenticated()).toBe(false);
  });

  it('clears the session when an authenticated request receives 401', () => {
    auth.login(loginRequest).subscribe();
    httpTesting.expectOne('/api/v1/auth/login').flush(loginResponse);

    http.get('/api/v1/profile').subscribe({ error: () => undefined });
    httpTesting.expectOne('/api/v1/profile').flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(auth.isAuthenticated()).toBe(false);
    expect(auth.currentUser()).toBeNull();
  });
});
