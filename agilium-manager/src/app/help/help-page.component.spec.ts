import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { HelpArticleSummary } from './help.models';
import { HelpPageComponent } from './help-page.component';

describe('HelpPageComponent', () => {
  let fixture: ComponentFixture<HelpPageComponent>;
  let httpTesting: HttpTestingController;
  const userSignal = signal<AuthenticatedUser | null>(null);

  const articles: HelpArticleSummary[] = [
    { id: 1, title: 'Listagem - Filtros', keywords: 'listagem;filtrar;filtro;lista;base;' },
    { id: 3, title: 'Usuários - Alterar Senha', keywords: 'senha;usuário;alterar;base;' },
  ];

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
    fixture = TestBed.createComponent(HelpPageComponent);
    fixture.detectChanges();
  }

  function flushList(url = '/api/v1/help', data: HelpArticleSummary[] = articles): void {
    httpTesting.expectOne(url).flush(data);
    fixture.detectChanges();
  }

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [HelpPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(HelpPageComponent);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('shows forbidden without calling the API when the read tag is missing', () => {
    expect(element().querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar a ajuda',
    );
    httpTesting.expectNone('/api/v1/help');
  });

  it('lists the topics and opens the first article content', () => {
    authenticatedWith(['TAG:1011']);
    createPage();
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();
    flushList();

    const items = element().querySelectorAll('[data-help-item]');
    expect(items.length).toBe(2);
    expect(items[1].textContent).toContain('Usuários - Alterar Senha');
    expect(items[0].textContent).toContain('listagem · filtrar');

    httpTesting.expectOne('/api/v1/help/1').flush({
      id: 1,
      title: 'Listagem - Filtros',
      keywords: 'listagem;filtrar;filtro;lista;base;',
      content: 'Como filtrar as listagens do sistema.',
    });
    fixture.detectChanges();

    expect(element().querySelector('[data-help-title]')?.textContent).toContain(
      'Listagem - Filtros',
    );
    expect(element().querySelector('[data-help-body]')?.textContent).toContain(
      'Como filtrar as listagens do sistema.',
    );
  });

  it('searches using the typed terms and shows the empty state when nothing matches', () => {
    authenticatedWith(['TAG:1011']);
    createPage();
    flushList();
    httpTesting.expectOne('/api/v1/help/1').flush({
      id: 1,
      title: 'Listagem - Filtros',
      keywords: 'listagem;filtrar;',
      content: 'Conteúdo.',
    });

    const search = element().querySelector<HTMLInputElement>('#help-search')!;
    search.value = ' senha ';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    element().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    flushList('/api/v1/help?search=senha', []);
    expect(element().querySelector('[data-state="empty"]')?.textContent).toContain(
      'Nenhum tópico de ajuda encontrado',
    );

    element().querySelector<HTMLButtonElement>('[data-action="clear-search"]')!.click();
    fixture.detectChanges();
    flushList();
    httpTesting.expectOne('/api/v1/help/1').flush({
      id: 1,
      title: 'Listagem - Filtros',
      keywords: 'listagem;filtrar;',
      content: 'Conteúdo.',
    });
  });

  it('shows an error when the article detail fails', () => {
    authenticatedWith(['TAG:1011']);
    createPage();
    flushList();

    httpTesting
      .expectOne('/api/v1/help/1')
      .flush({ error: 'HELP_UNAVAILABLE' }, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();

    expect(element().querySelector('[data-help-content]')?.textContent).toContain(
      'A API do Manager está temporariamente indisponível.',
    );
  });
});
