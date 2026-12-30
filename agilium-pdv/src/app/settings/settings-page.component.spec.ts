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
        id: 'certificado',
        title: 'Certificado digital',
        description: 'Certificado usado na emissão fiscal.',
        items: [
          {
            key: 'CERTIFICADO_SENHA',
            label: 'Senha do certificado (empresa)',
            description: 'Senha do certificado digital (não exibida).',
            kind: 'secret',
            value: null,
            displayValue: '••••••',
            isSecret: true,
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

  it('renders the groups, values, missing values and protected values', () => {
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
    expect(element().querySelector('[data-company-id]')?.textContent).toContain('170125212778496001');
    expect(element().querySelector('[data-machine-name]')?.textContent).toContain('Não informada');
    expect(element().querySelector('[data-filled-count]')?.textContent).toContain('3 de 4');
    expect(element().querySelector('[data-secret-count]')?.textContent?.trim()).toBe('1');

    const groups = element().querySelectorAll('[data-settings-group]');
    expect(groups.length).toBe(2);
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

    const secretItem = element().querySelector('[data-setting-key="CERTIFICADO_SENHA"]')!;
    const secretValue = secretItem.querySelector('[data-setting-value]')!;
    expect(secretValue.textContent?.trim()).toBe('••••••');
    expect(secretValue.classList).toContain('secret-value');
    expect(secretItem.textContent).toContain('Protegido');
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
    expect(element().querySelectorAll('[data-settings-group]').length).toBe(2);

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
