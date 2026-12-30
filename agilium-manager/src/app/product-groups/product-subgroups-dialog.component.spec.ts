import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { ProductSubGroupsDialogComponent } from './product-subgroups-dialog.component';

describe('ProductSubGroupsDialogComponent', () => {
  let fixture: ComponentFixture<ProductSubGroupsDialogComponent>;
  let httpTesting: HttpTestingController;
  const userSignal = signal<AuthenticatedUser | null>(null);
  const listUrl = '/api/v1/products/groups/7001/subgroups';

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

  function submitForm(): void {
    element()
      .querySelector<HTMLFormElement>('form[aria-label="Subgrupo"]')!
      .dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  const subGroup = {
    subGroupId: '8001',
    groupId: '7001',
    name: 'Refrigerantes',
    status: 1,
    productCount: 2,
  };

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [ProductSubGroupsDialogComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  function createDialog(): void {
    fixture = TestBed.createComponent(ProductSubGroupsDialogComponent);
    fixture.componentRef.setInput('groupId', '7001');
    fixture.componentRef.setInput('groupLabel', '000001 — Bebidas');
    fixture.detectChanges();
  }

  it('loads the subgroups and shows the explicit empty state', () => {
    createDialog();
    expect(element().querySelector('[data-subgroups-state="loading"]')).not.toBeNull();

    httpTesting.expectOne(listUrl).flush([]);
    fixture.detectChanges();

    expect(element().querySelector('[data-subgroups-state="empty"]')?.textContent).toContain(
      'Este grupo não possui subgrupos.',
    );
  });

  it('renders the subgroups as read-only without the update permission', () => {
    authenticatedWith(['TAG:1011']);
    createDialog();
    httpTesting.expectOne(listUrl).flush([subGroup]);
    fixture.detectChanges();

    const row = element().querySelector('[data-subgroup-row="8001"]');
    expect(row?.textContent).toContain('Refrigerantes');
    expect(row?.textContent).toContain('Ativo');
    expect(element().querySelector('form[aria-label="Subgrupo"]')).toBeNull();
    expect(element().querySelector('[data-edit-subgroup="8001"]')).toBeNull();
    expect(element().querySelector('[data-delete-subgroup="8001"]')).toBeNull();
  });

  it('adds a subgroup and notifies the parent list', () => {
    authenticatedWith(['TAG:1011', 'TAG:2015']);
    createDialog();
    httpTesting.expectOne(listUrl).flush([]);
    fixture.detectChanges();

    let changes = 0;
    fixture.componentInstance.changed.subscribe(() => changes++);

    const nameInput = element().querySelector<HTMLInputElement>('#subgroup-form-name')!;
    nameInput.value = '  Refrigerantes  ';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    submitForm();

    const request = httpTesting.expectOne(listUrl);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ name: 'Refrigerantes', status: 1 });
    request.flush({ id: '8001' });
    fixture.detectChanges();

    expect(changes).toBe(1);
    expect(element().querySelector('[data-subgroups="success"]')?.textContent).toContain(
      'Subgrupo incluído com sucesso.',
    );
    httpTesting.expectOne(listUrl).flush([subGroup]);
    fixture.detectChanges();
    expect(element().querySelector('[data-subgroup-row="8001"]')).not.toBeNull();
  });

  it('validates the name before submitting', () => {
    authenticatedWith(['TAG:1011', 'TAG:2015']);
    createDialog();
    httpTesting.expectOne(listUrl).flush([]);
    fixture.detectChanges();

    submitForm();

    httpTesting.expectNone(listUrl);
    expect(element().querySelector('[data-subgroups="form-error"]')?.textContent).toContain(
      'Informe o nome do subgrupo.',
    );
  });

  it('edits a subgroup with PUT and notifies the parent list', () => {
    authenticatedWith(['TAG:1011', 'TAG:2015']);
    createDialog();
    httpTesting.expectOne(listUrl).flush([subGroup]);
    fixture.detectChanges();

    let changes = 0;
    fixture.componentInstance.changed.subscribe(() => changes++);

    element().querySelector<HTMLButtonElement>('[data-edit-subgroup="8001"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector<HTMLInputElement>('#subgroup-form-name')?.value).toBe(
      'Refrigerantes',
    );

    const nameInput = element().querySelector<HTMLInputElement>('#subgroup-form-name')!;
    nameInput.value = 'Refrigerantes e sucos';
    nameInput.dispatchEvent(new Event('input'));
    const statusSelect = element().querySelector<HTMLSelectElement>('#subgroup-form-status')!;
    statusSelect.value = '0';
    statusSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    submitForm();

    const request = httpTesting.expectOne(`${listUrl}/8001`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ name: 'Refrigerantes e sucos', status: 0 });
    request.flush({ id: '8001' });
    fixture.detectChanges();

    expect(changes).toBe(1);
    expect(element().querySelector('[data-subgroups="success"]')?.textContent).toContain(
      'Subgrupo atualizado com sucesso.',
    );
    httpTesting.expectOne(listUrl).flush([subGroup]);
  });

  it('maps the in-use conflict when deleting a subgroup', () => {
    authenticatedWith(['TAG:1011', 'TAG:2015']);
    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      createDialog();
      httpTesting.expectOne(listUrl).flush([subGroup]);
      fixture.detectChanges();

      element().querySelector<HTMLButtonElement>('[data-delete-subgroup="8001"]')!.click();
      fixture.detectChanges();

      const request = httpTesting.expectOne(`${listUrl}/8001`);
      expect(request.request.method).toBe('DELETE');
      request.flush(
        { error: 'PRODUCT_SUBGROUP_IN_USE' },
        { status: 409, statusText: 'Conflict' },
      );
      fixture.detectChanges();

      expect(element().querySelector('[data-subgroups="error"]')?.textContent).toContain(
        'Não é possível excluir: o subgrupo está associado a produtos.',
      );
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('deletes a subgroup after confirmation and reloads the list', () => {
    authenticatedWith(['TAG:1011', 'TAG:2015']);
    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      createDialog();
      httpTesting.expectOne(listUrl).flush([subGroup]);
      fixture.detectChanges();

      let changes = 0;
      fixture.componentInstance.changed.subscribe(() => changes++);

      element().querySelector<HTMLButtonElement>('[data-delete-subgroup="8001"]')!.click();
      fixture.detectChanges();
      httpTesting.expectOne(`${listUrl}/8001`).flush(null);
      fixture.detectChanges();

      expect(changes).toBe(1);
      expect(element().querySelector('[data-subgroups="success"]')?.textContent).toContain(
        'Subgrupo excluído com sucesso.',
      );
      httpTesting.expectOne(listUrl).flush([]);
      fixture.detectChanges();
      expect(element().querySelector('[data-subgroups-state="empty"]')).not.toBeNull();
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('emits cancelled when the dialog is closed', () => {
    createDialog();
    httpTesting.expectOne(listUrl).flush([]);
    fixture.detectChanges();

    let cancelled = false;
    fixture.componentInstance.cancelled.subscribe(() => (cancelled = true));
    element().querySelector<HTMLButtonElement>('.modal-close')!.click();

    expect(cancelled).toBe(true);
  });

  it('shows the error state with a retry when loading fails', () => {
    createDialog();
    httpTesting
      .expectOne(listUrl)
      .flush({ error: 'unavailable' }, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();

    expect(element().querySelector('[data-subgroups-state="error"]')?.textContent).toContain(
      'Não foi possível carregar os subgrupos.',
    );

    element()
      .querySelector<HTMLButtonElement>('[data-subgroups-state="error"] + .form-actions button')!
      .click();
    fixture.detectChanges();
    expect(element().querySelector('[data-subgroups-state="loading"]')).not.toBeNull();
    httpTesting.expectOne(listUrl).flush([subGroup]);
  });
});
