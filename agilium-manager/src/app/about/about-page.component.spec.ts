import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { AboutInfo } from './about.models';
import { AboutPageComponent } from './about-page.component';

describe('AboutPageComponent', () => {
  let fixture: ComponentFixture<AboutPageComponent>;
  let httpTesting: HttpTestingController;
  const userSignal = signal<AuthenticatedUser | null>(null);

  const info: AboutInfo = {
    applicationName: 'Agilium Manager',
    productName: 'Agilium Manager',
    apiVersion: '1.2.3',
    framework: '.NET 9.0.0',
    buildDateUtc: '2026-12-31T12:00:00Z',
    supportEmail: 'suporte@agilium.com.br',
    website: 'http://www.agilium.com.br',
    developers: ['Fábio Leite', 'Thiago Hesketh'],
    license: { registered: true, registeredPdvCount: 5 },
    companyName: 'EMPRESA TESTE',
  };

  function authenticatedWith(permissions: string[]): void {
    userSignal.set({
      id: 9,
      userName: 'operador',
      displayName: 'Operador',
      companyId: 1,
      roles: [],
      permissions,
    });
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function createPage(): void {
    fixture.destroy();
    fixture = TestBed.createComponent(AboutPageComponent);
    fixture.detectChanges();
  }

  function flushInfo(data: AboutInfo = info): void {
    httpTesting.expectOne('/api/v1/about').flush(data);
    fixture.detectChanges();
  }

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [AboutPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AboutPageComponent);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('shows forbidden without calling the API when the read tag is missing', () => {
    expect(element().querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar as informações do sistema',
    );
    httpTesting.expectNone('/api/v1/about');
  });

  it('renders version, company, license and support data', () => {
    authenticatedWith(['TAG:1011']);
    createPage();
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();
    flushInfo();

    expect(element().querySelector('[data-about-application]')?.textContent).toContain(
      'Agilium Manager',
    );
    expect(element().querySelector('[data-about-company]')?.textContent).toContain(
      'EMPRESA TESTE',
    );
    expect(element().querySelector('[data-about-version]')?.textContent?.trim()).toBe('1.2.3');
    expect(element().querySelector('[data-about-framework]')?.textContent).toContain('.NET 9.0.0');
    expect(element().querySelector('[data-about-developers]')?.textContent).toContain(
      'Fábio Leite · Thiago Hesketh',
    );
    expect(element().querySelector('[data-about-build]')?.textContent).not.toBe('—');
    expect(element().querySelector('[data-about-license-status]')?.textContent?.trim()).toBe(
      'Licença registrada',
    );
    expect(element().querySelector('[data-about-pdv-count]')?.textContent?.trim()).toBe('5');
    expect(element().querySelector('[data-about-support-email]')?.textContent).toContain(
      'suporte@agilium.com.br',
    );
    expect(element().querySelector('[data-about-website]')?.textContent).toContain(
      'www.agilium.com.br',
    );
    expect(element().textContent).toContain('a renovação não está disponível');
  });

  it('highlights the missing license and the unknown company', () => {
    authenticatedWith(['TAG:1011']);
    createPage();
    flushInfo({
      ...info,
      companyName: null,
      license: { registered: false, registeredPdvCount: 0 },
    });

    expect(element().querySelector('[data-about-company]')?.textContent).toContain(
      'Empresa não identificada',
    );
    const status = element().querySelector('[data-about-license-status]')!;
    expect(status.textContent?.trim()).toBe('Sem licença registrada');
    expect(status.classList).toContain('about-warning');
    expect(element().querySelector('[data-about-pdv-count]')?.textContent?.trim()).toBe('0');
  });

  it('shows an error message when the API is unavailable and reloads on retry', () => {
    authenticatedWith(['TAG:1011']);
    createPage();
    httpTesting
      .expectOne('/api/v1/about')
      .flush({ error: 'ABOUT_UNAVAILABLE' }, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="error"]')?.textContent).toContain(
      'A API do Manager está temporariamente indisponível.',
    );

    element().querySelector<HTMLButtonElement>('[data-state="error"] button')!.click();
    fixture.detectChanges();
    flushInfo();
    expect(element().querySelector('[data-about-card]')).not.toBeNull();
  });
});
