import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)],
    }).compileComponents();
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('exposes the units cadastro in the sidebar navigation', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const link = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
      '.sidebar-nav a[href="/units"]',
    );
    expect(link?.textContent).toContain('Unidades');
  });

  it('exposes the losses module in the sidebar navigation', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const link = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
      '.sidebar-nav a[href="/losses"]',
    );
    expect(link?.textContent).toContain('Perdas e sobras');
  });

  it('exposes the vouchers module in the sidebar navigation', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const link = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
      '.sidebar-nav a[href="/vouchers"]',
    );
    expect(link?.textContent).toContain('Controle de vales');
  });

  it('exposes the settings screen in the sidebar navigation', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const link = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
      '.sidebar-nav a[href="/settings"]',
    );
    expect(link?.textContent).toContain('Configurações');
  });

  it('exposes the maintenance screens in the sidebar navigation', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    for (const [route, label] of [
      ['/audit-logs', 'Log do sistema'],
      ['/help', 'Ajuda'],
      ['/about', 'Sobre'],
    ]) {
      const link = element.querySelector<HTMLAnchorElement>(`.sidebar-nav a[href="${route}"]`);
      expect(link?.textContent).toContain(label);
    }
  });

  it('should redirect unauthenticated users to login', async () => {
    const fixture = TestBed.createComponent(App);
    const httpTesting = TestBed.inject(HttpTestingController);
    await TestBed.inject(Router).navigateByUrl('/dashboard');
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/auth/companies')
      .flush([{ companyId: '7', displayName: 'Example company' }]);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(TestBed.inject(Router).url).toBe('/login?returnUrl=%2Fdashboard');
    expect(compiled.querySelector('h1')?.textContent).toContain('Acesse o Agilium Manager');
  });

  it('should authenticate through the API and navigate to the dashboard', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    const httpTesting = TestBed.inject(HttpTestingController);

    await router.navigateByUrl('/login');
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/auth/companies')
      .flush([{ companyId: '9007199254740993', displayName: 'Example company' }]);
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const companyId = compiled.querySelector<HTMLSelectElement>('#companyId')!;
    const userName = compiled.querySelector<HTMLInputElement>('#userName')!;
    const password = compiled.querySelector<HTMLInputElement>('#password')!;
    companyId.value = '9007199254740993';
    userName.value = 'operador';
    password.value = 'CaseSensitive';
    companyId.dispatchEvent(new Event('change'));
    userName.dispatchEvent(new Event('input'));
    password.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    compiled.querySelector<HTMLButtonElement>('.submit-button')!.click();

    const request = httpTesting.expectOne('/api/v1/auth/login');
    expect(request.request.body).toBe(
      '{"application":"MANAGER","userName":"operador","password":"CaseSensitive","companyId":9007199254740993}',
    );
    request.flush({
      succeeded: true,
      user: {
        id: 21,
        userName: 'operador',
        displayName: 'Operador',
        companyId: 7,
        roles: ['PROFILE:1'],
        permissions: [],
      },
      accessToken: 'signed-token',
      errorCode: null,
      requiresPasswordChange: false,
    });

    await fixture.whenStable();
    fixture.detectChanges();

    expect(router.url).toBe('/dashboard');
    expect(compiled.querySelector('h1')?.textContent).toContain('Painel');
    expect(compiled.querySelector('.profile-copy strong')?.textContent).toBe('Operador');
    expect(compiled.querySelector('[data-topbar-company]')?.textContent).toContain(
      'Example company',
    );
  });

  it('should display an authentication error from the API', async () => {
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/login');
    fixture.detectChanges();
    TestBed.inject(HttpTestingController)
      .expectOne('/api/v1/auth/companies')
      .flush([{ companyId: '7', displayName: 'Example company' }]);
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const companyId = compiled.querySelector<HTMLSelectElement>('#companyId')!;
    const userName = compiled.querySelector<HTMLInputElement>('#userName')!;
    const password = compiled.querySelector<HTMLInputElement>('#password')!;
    companyId.value = '7';
    userName.value = 'operador';
    password.value = 'wrong-password';
    companyId.dispatchEvent(new Event('change'));
    userName.dispatchEvent(new Event('input'));
    password.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    compiled.querySelector<HTMLButtonElement>('.submit-button')!.click();

    TestBed.inject(HttpTestingController)
      .expectOne('/api/v1/auth/login')
      .flush({}, { status: 401, statusText: 'Unauthorized' });

    await fixture.whenStable();
    fixture.detectChanges();

    expect(compiled.querySelector('[role="alert"]')?.textContent).toContain(
      'Credenciais, empresa ou licença inválidas.',
    );
    expect(TestBed.inject(Router).url).toBe('/login');
  });
});
