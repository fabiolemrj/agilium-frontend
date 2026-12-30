import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { MACHINE_NAME_STORAGE_KEY } from '../operations/operator.models';
import { PdvSettings } from './settings.models';
import { SettingsPageComponent } from './settings-page.component';

describe('SettingsPageComponent', () => {
  let fixture: ComponentFixture<SettingsPageComponent>;
  let httpTesting: HttpTestingController;
  const userSignal = signal<AuthenticatedUser | null>(null);

  const settings: PdvSettings = {
    companyId: '170125212778496001',
    groups: [
      {
        id: 'pdv',
        title: 'PDV',
        description: 'Configurações gerais da frente de loja e do espelho da venda.',
        items: [
          {
            key: 'PDV_TAMANHO_FONTE',
            label: 'Tamanho da fonte do espelho da venda',
            description: 'Tamanho (em pontos) da fonte usada no espelho da venda no PDV.',
            kind: 'number',
            value: '12',
            displayValue: '12',
            isSecret: false,
            isSet: true,
          },
          {
            key: 'PDV_PREVENDA',
            label: 'Sou MEI e não sou obrigado a emitir nota fiscal',
            description: null,
            kind: 'flag',
            value: 'S',
            displayValue: 'Sim',
            isSecret: false,
            isSet: true,
          },
          {
            key: 'PDV_IMPRESSORA_COZINHA',
            label: 'Impressora de cupom da cozinha',
            description: null,
            kind: 'text',
            value: null,
            displayValue: '—',
            isSecret: false,
            isSet: false,
          },
        ],
      },
      {
        id: 'email',
        title: 'E-mail',
        description: 'Envio de e-mails da empresa.',
        items: [
          {
            key: 'MAIL_STATUS',
            label: 'Envio de e-mails',
            description: 'Indica apenas se o envio de e-mails está configurado; os dados do servidor não são exibidos.',
            kind: 'status',
            value: null,
            displayValue: 'Não configurado',
            isSecret: false,
            isSet: false,
          },
        ],
      },
      {
        id: 'certificado',
        title: 'Certificado digital',
        description: 'Uso do certificado digital na emissão fiscal.',
        items: [
          {
            key: 'CERTIFICADO_STATUS',
            label: 'Certificado digital',
            description: 'Indica apenas se o certificado digital está configurado; os dados do certificado não são exibidos.',
            kind: 'status',
            value: null,
            displayValue: 'Configurado',
            isSecret: false,
            isSet: true,
          },
        ],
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

  function createPage(): void {
    fixture.destroy();
    fixture = TestBed.createComponent(SettingsPageComponent);
    fixture.detectChanges();
  }

  function flushSettings(): void {
    httpTesting.expectOne('/api/v1/pdv/configuracoes').flush(settings);
    fixture.detectChanges();
  }

  beforeEach(async () => {
    userSignal.set(null);
    globalThis.localStorage?.removeItem(MACHINE_NAME_STORAGE_KEY);
    await TestBed.configureTestingModule({
      imports: [SettingsPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SettingsPageComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpTesting.verify();
    globalThis.localStorage?.removeItem(MACHINE_NAME_STORAGE_KEY);
  });

  it('shows forbidden without calling the API when the settings tag is missing', () => {
    expect(element().querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar as configurações',
    );
    httpTesting.expectNone('/api/v1/pdv/configuracoes');
  });

  it('renders the groups, values, missing values and status values', () => {
    authenticatedWith(['TAG:1015']);
    createPage();
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();
    flushSettings();

    expect(element().querySelector('[data-readonly-badge]')?.textContent).toContain(
      'Somente leitura',
    );
    expect(element().querySelector('[data-readonly-note]')?.textContent).toContain(
      'a alteração das configurações não está disponível',
    );
    expect(element().querySelector('[data-readonly-note]')?.textContent).toContain(
      'configurado ou não configurado',
    );
    expect(element().querySelector('[data-company-id]')).toBeNull();
    expect(element().querySelector('[data-settings-summary]')?.textContent).not.toContain(
      '170125212778496001',
    );
    expect(element().textContent).not.toContain('170125212778496001');
    expect(element().querySelector('[data-machine-name]')?.textContent).toContain('Não informada');
    expect(element().querySelector('[data-filled-count]')?.textContent).toContain('3 de 5');
    expect(element().querySelector('[data-missing-count]')?.textContent?.trim()).toBe('2');

    const groups = element().querySelectorAll('[data-settings-group]');
    expect(groups.length).toBe(3);
    expect(groups[0].getAttribute('data-settings-group')).toBe('pdv');
    expect(groups[0].querySelector('h2')?.textContent).toContain('PDV');

    const fontItem = element().querySelector('[data-setting-key="PDV_TAMANHO_FONTE"]')!;
    expect(fontItem.textContent).toContain('Tamanho da fonte do espelho da venda');
    expect(fontItem.querySelector('[data-setting-value]')?.textContent?.trim()).toBe('12');
    expect(fontItem.textContent).toContain('Número');

    const flagItem = element().querySelector('[data-setting-key="PDV_PREVENDA"]')!;
    expect(flagItem.querySelector('[data-setting-value]')?.textContent?.trim()).toBe('Sim');
    expect(flagItem.textContent).toContain('Sim/Não');

    const missingItem = element().querySelector('[data-setting-key="PDV_IMPRESSORA_COZINHA"]')!;
    const missingValue = missingItem.querySelector('[data-setting-value]')!;
    expect(missingValue.textContent?.trim()).toBe('—');
    expect(missingValue.classList).toContain('value-empty');

    const emailItem = element().querySelector('[data-setting-key="MAIL_STATUS"]')!;
    const emailValue = emailItem.querySelector('[data-setting-value]')!;
    expect(emailValue.textContent?.trim()).toBe('Não configurado');
    expect(emailValue.classList).toContain('value-empty');
    expect(emailItem.textContent).toContain('Status');

    const certificateItem = element().querySelector('[data-setting-key="CERTIFICADO_STATUS"]')!;
    const certificateValue = certificateItem.querySelector('[data-setting-value]')!;
    expect(certificateValue.textContent?.trim()).toBe('Configurado');
    expect(certificateValue.classList).not.toContain('value-empty');
    expect(certificateItem.textContent).toContain('Status');
  });

  it('shows one tab per configuration area and switches the visible panel', () => {
    authenticatedWith(['TAG:1015']);
    createPage();
    flushSettings();

    const tabs = element().querySelectorAll<HTMLButtonElement>('[data-settings-tab]');
    expect(tabs.length).toBe(3);
    expect(Array.from(tabs).map((tab) => tab.getAttribute('data-settings-tab'))).toEqual([
      'pdv',
      'email',
      'certificado',
    ]);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    expect(tabs[1].getAttribute('aria-selected')).toBe('false');

    const pdvPanel = element().querySelector<HTMLElement>('[data-settings-group="pdv"]')!;
    const emailPanel = element().querySelector<HTMLElement>('[data-settings-group="email"]')!;
    const certificatePanel = element().querySelector<HTMLElement>(
      '[data-settings-group="certificado"]',
    )!;
    expect(pdvPanel.hidden).toBe(false);
    expect(emailPanel.hidden).toBe(true);
    expect(certificatePanel.hidden).toBe(true);
    expect(tabs[0].getAttribute('aria-controls')).toBe(pdvPanel.id);

    tabs[2].click();
    fixture.detectChanges();
    expect(tabs[0].getAttribute('aria-selected')).toBe('false');
    expect(tabs[2].getAttribute('aria-selected')).toBe('true');
    expect(pdvPanel.hidden).toBe(true);
    expect(certificatePanel.hidden).toBe(false);

    tabs[1].click();
    fixture.detectChanges();
    expect(emailPanel.hidden).toBe(false);
    expect(certificatePanel.hidden).toBe(true);
  });

  it('keeps the selected tab when reloading the settings', () => {
    authenticatedWith(['TAG:1015']);
    createPage();
    flushSettings();

    element().querySelector<HTMLButtonElement>('[data-settings-tab="certificado"]')!.click();
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-action="refresh"]')!.click();
    fixture.detectChanges();
    flushSettings();

    const tab = element().querySelector<HTMLButtonElement>('[data-settings-tab="certificado"]')!;
    expect(tab.getAttribute('aria-selected')).toBe('true');
    expect(element().querySelector<HTMLElement>('[data-settings-group="certificado"]')!.hidden).toBe(
      false,
    );
  });

  it('sends the machine name stored by the open cash', () => {
    globalThis.localStorage?.setItem(MACHINE_NAME_STORAGE_KEY, 'DESKTOP-75MMA79');
    authenticatedWith(['TAG:1015']);
    createPage();

    const request = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/pdv/configuracoes',
    );
    expect(request.request.params.get('machine')).toBe('DESKTOP-75MMA79');
    request.flush(settings);
    fixture.detectChanges();

    expect(element().querySelector('[data-machine-name]')?.textContent).toContain(
      'DESKTOP-75MMA79',
    );
  });

  it('shows the error state and retries loading the settings', () => {
    authenticatedWith(['TAG:1015']);
    createPage();
    httpTesting
      .expectOne('/api/v1/pdv/configuracoes')
      .flush({ error: 'PDV_SETTINGS_UNAVAILABLE' }, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="error"]')?.textContent).toContain(
      'A API do PDV está temporariamente indisponível.',
    );

    element().querySelector<HTMLButtonElement>('[data-state="error"] button')!.click();
    fixture.detectChanges();
    flushSettings();
    expect(element().querySelectorAll('[data-settings-group]').length).toBe(3);

    element().querySelector<HTMLButtonElement>('[data-action="refresh"]')!.click();
    fixture.detectChanges();
    flushSettings();
    expect(element().querySelector('[data-readonly-badge]')).not.toBeNull();
  });

  it('maps API 403 to the forbidden state', () => {
    authenticatedWith(['TAG:1015']);
    createPage();
    httpTesting
      .expectOne('/api/v1/pdv/configuracoes')
      .flush({ error: 'ACTOR_NOT_IDENTIFIED' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="forbidden"]')).not.toBeNull();
  });
});
