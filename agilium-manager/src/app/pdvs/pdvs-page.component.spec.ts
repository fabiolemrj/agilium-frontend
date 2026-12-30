import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { PdvsPageComponent } from './pdvs-page.component';

describe('PdvsPageComponent', () => {
  let fixture: ComponentFixture<PdvsPageComponent>;
  let httpTesting: HttpTestingController;
  const userSignal = signal<AuthenticatedUser | null>(null);

  function authenticatedWith(permissions: string[]): void {
    userSignal.set({
      id: 9,
      userName: 'tester',
      displayName: 'Tester',
      companyId: 1,
      roles: [],
      permissions,
    });
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function pdvsPage(items: unknown[]) {
    return { items, page: 1, pageSize: 20, totalCount: items.length };
  }

  const pdv = {
    pdvId: '6001',
    code: '000001',
    name: 'PDV001',
    status: 1,
    machineName: 'MAQ-A',
    stockId: '501',
    stockName: 'Principal',
    certificatePath: 'C:\\cert\\pdv001.pfx',
  };
  const detachedPdv = {
    ...pdv,
    pdvId: '6002',
    code: '000002',
    name: 'PDV002',
    machineName: null,
  };
  const listUrl = '/api/v1/pdvs?page=1&pageSize=20';

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [PdvsPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PdvsPageComponent);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('shows loading and then the explicit empty state', () => {
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();

    httpTesting.expectOne(listUrl).flush(pdvsPage([]));
    fixture.detectChanges();

    expect(element().querySelector('[data-state="empty"]')?.textContent).toContain(
      'Nenhum PDV encontrado',
    );
  });

  it('renders the pdvs and hides write actions without permissions', () => {
    authenticatedWith(['TAG:1011']);
    httpTesting.expectOne(listUrl).flush(pdvsPage([pdv, detachedPdv]));
    fixture.detectChanges();

    const row = element().querySelector('[data-pdv-row="6001"]');
    expect(row?.textContent).toContain('000001');
    expect(row?.textContent).toContain('PDV001');
    expect(row?.textContent).toContain('Ativo');
    expect(row?.textContent).toContain('MAQ-A');
    expect(row?.textContent).toContain('Principal');
    expect(element().querySelector('[data-action="new-pdv"]')).toBeNull();
    expect(element().querySelector('[data-edit-pdv="6001"]')).toBeNull();
    expect(element().querySelector('[data-delete-pdv="6001"]')).toBeNull();
    expect(element().querySelector('[data-detach-pdv="6001"]')).toBeNull();
    expect(element().querySelector('.readonly-badge')).not.toBeNull();
  });

  it('offers the detach action only for pdvs with an associated machine', () => {
    authenticatedWith(['TAG:1011', 'TAG:2124', 'TAG:2122', 'TAG:2126']);
    httpTesting.expectOne(listUrl).flush(pdvsPage([pdv, detachedPdv]));
    fixture.detectChanges();

    expect(element().querySelector('[data-detach-pdv="6001"]')).not.toBeNull();
    expect(element().querySelector('[data-detach-pdv="6002"]')).toBeNull();
    expect(element().querySelector('[data-pdv-row="6002"]')?.textContent).toContain('—');
  });

  it('creates a pdv through the form dialog and reloads the list', () => {
    authenticatedWith(['TAG:1011', 'TAG:2121', 'TAG:2124', 'TAG:2122', 'TAG:2126']);
    httpTesting.expectOne(listUrl).flush(pdvsPage([pdv]));
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-action="new-pdv"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('#pdv-form-title')?.textContent).toContain('Novo PDV');

    httpTesting.expectOne('/api/v1/pdvs/lookups').flush({
      stocks: [{ id: '501', name: 'Principal' }],
    });
    fixture.detectChanges();

    const nameInput = element().querySelector<HTMLInputElement>('#pdv-form-name')!;
    nameInput.value = '  PDV900  ';
    nameInput.dispatchEvent(new Event('input'));
    const stockSelect = element().querySelector<HTMLSelectElement>('#pdv-form-stock')!;
    stockSelect.value = '501';
    stockSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    element()
      .querySelector<HTMLFormElement>('[data-modal="backdrop"] form')!
      .dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const postRequest = httpTesting.expectOne('/api/v1/pdvs');
    expect(postRequest.request.method).toBe('POST');
    expect(postRequest.request.body).toEqual({
      code: null,
      name: 'PDV900',
      status: 1,
      stockId: '501',
      certificatePath: null,
      certificatePassword: null,
      printerName: null,
      printerPort: null,
      usesDrawer: 0,
      scaleModel: -1,
      scaleHandshake: -1,
      scaleParity: -1,
      scaleStopBits: -1,
      scaleDataBits: 0,
      scaleBaudRate: 0,
      scalePort: null,
    });
    postRequest.flush({ id: '6100' });
    fixture.detectChanges();

    expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
      'PDV incluído com sucesso.',
    );
    httpTesting.expectOne(listUrl).flush(pdvsPage([pdv]));
  });

  it('maps the in-use conflict when deleting a pdv', () => {
    authenticatedWith(['TAG:1011', 'TAG:2124', 'TAG:2122']);
    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      httpTesting.expectOne(listUrl).flush(pdvsPage([pdv]));
      fixture.detectChanges();

      element().querySelector<HTMLButtonElement>('[data-delete-pdv="6001"]')!.click();
      fixture.detectChanges();

      const deleteRequest = httpTesting.expectOne('/api/v1/pdvs/6001');
      expect(deleteRequest.request.method).toBe('DELETE');
      deleteRequest.flush({ error: 'PDV_IN_USE' }, { status: 409, statusText: 'Conflict' });
      fixture.detectChanges();

      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'Não é possível excluir: o PDV está vinculado a caixas ou pedidos.',
      );
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('detaches the machine after confirmation and reloads the list', () => {
    authenticatedWith(['TAG:1011', 'TAG:2124', 'TAG:2122', 'TAG:2126']);
    const originalConfirm = window.confirm;
    let question = '';
    window.confirm = (message?: string) => {
      question = message ?? '';
      return true;
    };
    try {
      httpTesting.expectOne(listUrl).flush(pdvsPage([pdv]));
      fixture.detectChanges();

      element().querySelector<HTMLButtonElement>('[data-detach-pdv="6001"]')!.click();
      fixture.detectChanges();

      expect(question).toContain('Confirma a desassociação da máquina do PDV selecionado?');
      const detachRequest = httpTesting.expectOne('/api/v1/pdvs/6001/detach-machine');
      expect(detachRequest.request.method).toBe('POST');
      detachRequest.flush({ id: '6001' });
      fixture.detectChanges();

      expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
        'Máquina desassociada com sucesso.',
      );
      httpTesting.expectOne(listUrl).flush(pdvsPage([detachedPdv]));
      fixture.detectChanges();
      expect(element().querySelector('[data-detach-pdv="6001"]')).toBeNull();
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('maps the already-detached conflict when detaching a machine', () => {
    authenticatedWith(['TAG:1011', 'TAG:2124', 'TAG:2122', 'TAG:2126']);
    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      httpTesting.expectOne(listUrl).flush(pdvsPage([pdv]));
      fixture.detectChanges();

      element().querySelector<HTMLButtonElement>('[data-detach-pdv="6001"]')!.click();
      fixture.detectChanges();
      httpTesting
        .expectOne('/api/v1/pdvs/6001/detach-machine')
        .flush({ error: 'PDV_MACHINE_NOT_ASSOCIATED' }, { status: 409, statusText: 'Conflict' });
      fixture.detectChanges();

      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'O PDV selecionado já está desassociado.',
      );
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('shows the forbidden state when the list request is denied', () => {
    httpTesting
      .expectOne(listUrl)
      .flush({ error: 'forbidden' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar PDVs.',
    );
  });
});
