import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { AuditErrorPage, AuditLogPage } from './audit-log.models';
import { AuditLogsPageComponent } from './audit-logs-page.component';

describe('AuditLogsPageComponent', () => {
  let fixture: ComponentFixture<AuditLogsPageComponent>;
  let httpTesting: HttpTestingController;
  const userSignal = signal<AuthenticatedUser | null>(null);

  const logPage: AuditLogPage = {
    page: 1,
    pageSize: 20,
    totalCount: 2,
    items: [
      {
        id: 1004,
        userName: 'Operador',
        description: 'Usuário inseriu dados do Cadastro de Produtos.',
        screen: 'produto',
        control: 'btnconfirma',
        machine: 'PDV-01',
        logDate: '2026-12-31',
        logTime: '09:30:00',
        hasSql: true,
      },
      {
        id: 1003,
        userName: 'Gerente',
        description: 'Usuário efetuou logoff no sistema.',
        screen: 'login',
        control: 'login',
        machine: 'PDV-02',
        logDate: '2026-12-30',
        logTime: '18:45:00',
        hasSql: false,
      },
    ],
  };

  const errorPage: AuditErrorPage = {
    page: 1,
    pageSize: 20,
    totalCount: 1,
    items: [
      {
        id: 2002,
        userName: 'Gerente',
        error: "Duplicate entry '1' for key 'PRIMARY'",
        kind: 'EMySQLException',
        screen: 'frmproduto',
        control: 'btnconfirma',
        machine: 'PDV-02',
        logDate: '2020-01-08',
        logTime: '12:00:00',
        hasSql: true,
      },
    ],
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

  function stubDownload(): { createObjectUrl: ReturnType<typeof vi.fn> } {
    const createObjectUrl = vi.fn(() => 'blob:audit');
    const revokeObjectUrl = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      value: createObjectUrl,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: revokeObjectUrl,
      configurable: true,
      writable: true,
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    return { createObjectUrl };
  }

  function createPage(): void {
    fixture.destroy();
    fixture = TestBed.createComponent(AuditLogsPageComponent);
    fixture.detectChanges();
  }

  function flushLogs(url = '/api/v1/audit-logs?page=1&pageSize=20'): void {
    httpTesting.expectOne(url).flush(logPage);
    fixture.detectChanges();
  }

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [AuditLogsPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AuditLogsPageComponent);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('shows forbidden without calling the API when the read tag is missing', () => {
    expect(element().querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar o log do sistema',
    );
    httpTesting.expectNone('/api/v1/audit-logs?page=1&pageSize=20');
  });

  it('renders the system log rows and hides export and clear without their tags', () => {
    authenticatedWith(['TAG:1011']);
    createPage();
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();
    flushLogs();

    expect(element().querySelector('[data-action="export"]')).toBeNull();
    expect(element().querySelector('[data-action="clear-log"]')).toBeNull();

    const rows = element().querySelectorAll('[data-audit-row]');
    expect(rows.length).toBe(2);
    expect(rows[0].textContent).toContain('31/12/2026 09:30:00');
    expect(rows[0].textContent).toContain('Operador');
    expect(rows[0].textContent).toContain('Cadastro de Produtos');
    expect(rows[1].textContent).toContain('30/12/2026 18:45:00');
    expect(element().textContent).toContain('Página 1 de 1 · 2 registro(s)');
  });

  it('applies search, user and period filters on the query string', () => {
    authenticatedWith(['TAG:1011']);
    createPage();
    flushLogs();

    const search = element().querySelector<HTMLInputElement>('#audit-search')!;
    const user = element().querySelector<HTMLInputElement>('#audit-user')!;
    const from = element().querySelector<HTMLInputElement>('#audit-from')!;
    const to = element().querySelector<HTMLInputElement>('#audit-to')!;
    search.value = ' produtos ';
    search.dispatchEvent(new Event('input'));
    user.value = 'Operador';
    user.dispatchEvent(new Event('input'));
    from.value = '2026-12-01';
    from.dispatchEvent(new Event('input'));
    to.value = '2026-12-31';
    to.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    element().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    httpTesting
      .expectOne(
        '/api/v1/audit-logs?search=produtos&user=Operador&from=2026-12-01&to=2026-12-31&page=1&pageSize=20',
      )
      .flush(logPage);
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-action="clear-filters"]')!.click();
    fixture.detectChanges();
    flushLogs();
  });

  it('opens the detail with sql and operating system', () => {
    authenticatedWith(['TAG:1011']);
    createPage();
    flushLogs();

    element().querySelector<HTMLButtonElement>('[data-action="detail-1004"]')!.click();
    fixture.detectChanges();

    httpTesting.expectOne('/api/v1/audit-logs/1004').flush({
      id: 1004,
      userName: 'Operador',
      description: 'Usuário inseriu dados do Cadastro de Produtos.',
      screen: 'produto',
      control: 'btnconfirma',
      machine: 'PDV-01',
      logDate: '2026-12-31',
      logTime: '09:30:00',
      sql: "INSERT INTO produto (NMPRODUTO) VALUES ('TESTE')",
      operatingSystem: '62|9200|Windows NT / XP ou Superior|',
    });
    fixture.detectChanges();

    const detail = element().querySelector('[data-audit-detail]')!;
    expect(detail.textContent).toContain('btnconfirma');
    expect(detail.querySelector('[data-audit-detail-sql]')?.textContent).toContain(
      'INSERT INTO produto',
    );
    expect(detail.textContent).toContain('Windows NT / XP ou Superior');

    element().querySelector<HTMLButtonElement>('[data-action="close-detail"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-audit-detail]')).toBeNull();
  });

  it('switches to the error log tab and loads it from the errors endpoint', () => {
    authenticatedWith(['TAG:1011']);
    createPage();
    flushLogs();

    element().querySelector<HTMLButtonElement>('[data-audit-tab="errors"]')!.click();
    fixture.detectChanges();

    httpTesting.expectOne('/api/v1/audit-logs/errors?page=1&pageSize=20').flush(errorPage);
    fixture.detectChanges();

    const rows = element().querySelectorAll('[data-audit-row]');
    expect(rows.length).toBe(1);
    expect(rows[0].textContent).toContain('EMySQLException');
    expect(rows[0].textContent).toContain("Duplicate entry '1'");
    expect(element().querySelector('[data-action="clear-log"]')).toBeNull();
  });

  it('paginates when there is more than one page', () => {
    authenticatedWith(['TAG:1011']);
    createPage();
    httpTesting
      .expectOne('/api/v1/audit-logs?page=1&pageSize=20')
      .flush({ ...logPage, totalCount: 45 });
    fixture.detectChanges();

    expect(element().querySelector('[data-action="previous-page"]')?.hasAttribute('disabled'))
      .toBe(true);
    element().querySelector<HTMLButtonElement>('[data-action="next-page"]')!.click();
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/audit-logs?page=2&pageSize=20')
      .flush({ ...logPage, page: 2, totalCount: 45 });
    fixture.detectChanges();

    expect(element().textContent).toContain('Página 2 de 3 · 45 registro(s)');
    element().querySelector<HTMLButtonElement>('[data-action="previous-page"]')!.click();
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/audit-logs?page=1&pageSize=20')
      .flush({ ...logPage, totalCount: 45 });
    fixture.detectChanges();
    expect(element().textContent).toContain('Página 1 de 3');
  });

  it('confirms and clears the log, downloading the exported file', () => {
    authenticatedWith(['TAG:1011', 'TAG:1013']);
    createPage();
    flushLogs();

    const { createObjectUrl } = stubDownload();

    element().querySelector<HTMLButtonElement>('[data-action="clear-log"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-clear-confirm]')).not.toBeNull();

    element().querySelector<HTMLButtonElement>('[data-action="confirm-clear"]')!.click();
    fixture.detectChanges();

    httpTesting.expectOne('/api/v1/audit-logs/clear').flush({
      cutoffDate: '2026-12-01',
      exported: 2,
      deleted: 2,
      fileName: 'log_sistema_20261201.txt',
      content: '10|log_sist|',
    });
    fixture.detectChanges();

    expect(createObjectUrl).toHaveBeenCalled();
    expect(element().querySelector('[data-clear-confirm]')).toBeNull();
    expect(element().querySelector('[data-audit-feedback]')?.textContent).toContain(
      '2 registro(s) anteriores a 01/12/2026',
    );

    flushLogs();
  });

  it('exports the filtered list when the export tag is present', () => {
    authenticatedWith(['TAG:1011', 'TAG:1017']);
    createPage();
    flushLogs();

    stubDownload();

    element().querySelector<HTMLButtonElement>('[data-action="export"]')!.click();
    fixture.detectChanges();

    const request = httpTesting.expectOne('/api/v1/audit-logs/export');
    request.flush(new Blob(['ID;USUARIO;'], { type: 'text/csv' }), {
      headers: { 'Content-Disposition': 'attachment; filename=log_sistema_test.csv' },
    });
    fixture.detectChanges();

    expect(element().querySelector('[data-audit-feedback]')?.textContent).toContain(
      'log_sistema_test.csv',
    );
  });
});
