import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { ManagerSettings } from './settings.models';
import { SettingsPageComponent } from './settings-page.component';

describe('SettingsPageComponent', () => {
  let fixture: ComponentFixture<SettingsPageComponent>;
  let httpTesting: HttpTestingController;
  const userSignal = signal<AuthenticatedUser | null>(null);

  const settings: ManagerSettings = {
    companyId: '170125212778496001',
    groups: [
      {
        id: 'estoque',
        title: 'Estoque',
        description: 'Configurações de estoque da empresa (aba Gerais das configurações do legado).',
        items: [
          {
            key: 'ESTOQUE_PERMITENEGATIVO',
            label: 'Permite estoque negativo',
            description: "Quando 'Sim', o sistema permite vender produtos sem saldo em estoque.",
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
        id: 'fiscal',
        title: 'NFC-e',
        description: 'Parâmetros de emissão e ambiente da NFC-e.',
        items: [
          {
            key: 'NFCE_AMBIENTE',
            label: 'Ambiente da NFC-e',
            description: '1 = Produção; 2 = Homologação.',
            kind: 'option',
            value: '1',
            displayValue: 'Produção',
            isSecret: false,
            isSet: true,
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
            description:
              'Indica apenas se o envio de e-mails está configurado; os dados do servidor não são exibidos.',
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
            description:
              'Indica apenas se o certificado digital está configurado; os dados do certificado não são exibidos.',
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
    httpTesting.expectOne('/api/v1/settings').flush(settings);
    fixture.detectChanges();
  }

  beforeEach(async () => {
    userSignal.set(null);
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

  afterEach(() => httpTesting.verify());

  it('shows forbidden without calling the API when the settings tag is missing', () => {
    expect(element().querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar as configurações',
    );
    httpTesting.expectNone('/api/v1/settings');
  });

  it('renders the summary, values, missing values and status values', () => {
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
    expect(element().querySelector('[data-filled-count]')?.textContent).toContain('3 de 5');
    expect(element().querySelector('[data-missing-count]')?.textContent?.trim()).toBe('2');
    expect(element().querySelector('[data-group-count]')?.textContent?.trim()).toBe('4');
    expect(element().textContent).not.toContain('170125212778496001');
    expect(element().querySelector('[data-company-id]')).toBeNull();

    const flagItem = element().querySelector('[data-setting-key="ESTOQUE_PERMITENEGATIVO"]')!;
    expect(flagItem.textContent).toContain('Permite estoque negativo');
    expect(flagItem.querySelector('[data-setting-value]')?.textContent?.trim()).toBe('Sim');
    expect(flagItem.textContent).toContain('Sim/Não');

    const missingItem = element().querySelector('[data-setting-key="PDV_IMPRESSORA_COZINHA"]')!;
    const missingValue = missingItem.querySelector('[data-setting-value]')!;
    expect(missingValue.textContent?.trim()).toBe('—');
    expect(missingValue.classList).toContain('value-empty');

    const optionItem = element().querySelector('[data-setting-key="NFCE_AMBIENTE"]')!;
    expect(optionItem.querySelector('[data-setting-value]')?.textContent?.trim()).toBe('Produção');
    expect(optionItem.textContent).toContain('Opção');

    const emailItem = element().querySelector('[data-setting-key="MAIL_STATUS"]')!;
    const emailValue = emailItem.querySelector('[data-setting-value]')!;
    expect(emailValue.textContent?.trim()).toBe('Não configurado');
    expect(emailValue.classList).toContain('value-empty');
    expect(emailItem.textContent).toContain('Status');

    const certificateItem = element().querySelector('[data-setting-key="CERTIFICADO_STATUS"]')!;
    const certificateValue = certificateItem.querySelector('[data-setting-value]')!;
    expect(certificateValue.textContent?.trim()).toBe('Configurado');
    expect(certificateValue.classList).not.toContain('value-empty');
  });

  it('shows one tab per configuration area and switches the visible panel', () => {
    authenticatedWith(['TAG:1015']);
    createPage();
    flushSettings();

    const tabs = element().querySelectorAll<HTMLButtonElement>('[data-settings-tab]');
    expect(Array.from(tabs).map((tab) => tab.getAttribute('data-settings-tab'))).toEqual([
      'estoque',
      'fiscal',
      'email',
      'certificado',
    ]);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    expect(tabs[1].getAttribute('aria-selected')).toBe('false');

    const estoquePanel = element().querySelector<HTMLElement>('[data-settings-group="estoque"]')!;
    const fiscalPanel = element().querySelector<HTMLElement>('[data-settings-group="fiscal"]')!;
    expect(estoquePanel.hidden).toBe(false);
    expect(fiscalPanel.hidden).toBe(true);
    expect(tabs[0].getAttribute('aria-controls')).toBe(estoquePanel.id);

    tabs[1].click();
    fixture.detectChanges();
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(estoquePanel.hidden).toBe(true);
    expect(fiscalPanel.hidden).toBe(false);
  });

  it('keeps the selected tab when reloading and accepts only the exact tag', () => {
    authenticatedWith(['TAG:1011']);
    createPage();
    expect(element().querySelector('[data-state="forbidden"]')).not.toBeNull();
    httpTesting.expectNone('/api/v1/settings');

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
    expect(
      element().querySelector<HTMLElement>('[data-settings-group="certificado"]')!.hidden,
    ).toBe(false);
  });

  it('shows the error state and retries loading the settings', () => {
    authenticatedWith(['TAG:1015']);
    createPage();
    httpTesting
      .expectOne('/api/v1/settings')
      .flush(
        { error: 'MANAGER_SETTINGS_UNAVAILABLE' },
        { status: 503, statusText: 'Service Unavailable' },
      );
    fixture.detectChanges();

    expect(element().querySelector('[data-state="error"]')?.textContent).toContain(
      'A API do Manager está temporariamente indisponível.',
    );

    element().querySelector<HTMLButtonElement>('[data-state="error"] button')!.click();
    fixture.detectChanges();
    flushSettings();
    expect(element().querySelectorAll('[data-settings-group]').length).toBe(4);
  });

  it('maps API 403 to the forbidden state', () => {
    authenticatedWith(['TAG:1015']);
    createPage();
    httpTesting
      .expectOne('/api/v1/settings')
      .flush({ error: 'ACTOR_NOT_IDENTIFIED' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="forbidden"]')).not.toBeNull();
  });
});
