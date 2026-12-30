import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { ProductGroupsPageComponent } from './product-groups-page.component';

describe('ProductGroupsPageComponent', () => {
  let fixture: ComponentFixture<ProductGroupsPageComponent>;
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

  function groupsPage(items: unknown[]) {
    return { items, page: 1, pageSize: 20, totalCount: items.length };
  }

  const group = {
    id: '7001',
    code: '000001',
    name: 'Bebidas',
    status: 1,
    productCount: 3,
  };
  const subGroup = {
    subGroupId: '8001',
    groupId: '7001',
    name: 'Refrigerantes',
    status: 1,
    productCount: 2,
  };
  const listUrl = '/api/v1/products/groups?page=1&pageSize=20';

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [ProductGroupsPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ProductGroupsPageComponent);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('shows loading and then the explicit empty state', () => {
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();

    httpTesting.expectOne(listUrl).flush(groupsPage([]));
    fixture.detectChanges();

    expect(element().querySelector('[data-state="empty"]')?.textContent).toContain(
      'Nenhum grupo encontrado',
    );
  });

  it('renders the groups and hides write actions without permissions', () => {
    authenticatedWith(['TAG:1011']);
    httpTesting.expectOne(listUrl).flush(groupsPage([group]));
    fixture.detectChanges();

    const row = element().querySelector('[data-group-row="7001"]');
    expect(row?.textContent).toContain('000001');
    expect(row?.textContent).toContain('Bebidas');
    expect(row?.textContent).toContain('Ativo');
    expect(element().querySelector('[data-action="new-group"]')).toBeNull();
    expect(element().querySelector('[data-edit-group="7001"]')).toBeNull();
    expect(element().querySelector('[data-delete-group="7001"]')).toBeNull();
    expect(element().querySelector('[data-group-subgroups="7001"]')).not.toBeNull();
    expect(element().querySelector('.readonly-badge')).not.toBeNull();
  });

  it('creates a group through the form dialog and reloads the list', () => {
    authenticatedWith(['TAG:1011', 'TAG:2012', 'TAG:2015', 'TAG:2013']);
    httpTesting.expectOne(listUrl).flush(groupsPage([group]));
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-action="new-group"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('#group-form-title')?.textContent).toContain('Novo grupo');

    const nameInput = element().querySelector<HTMLInputElement>('#group-form-name')!;
    nameInput.value = 'Limpeza';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    element()
      .querySelector<HTMLFormElement>('[data-modal="backdrop"] form')!
      .dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const postRequest = httpTesting.expectOne('/api/v1/products/groups');
    expect(postRequest.request.method).toBe('POST');
    expect(postRequest.request.body).toEqual({ name: 'Limpeza', status: 1 });
    postRequest.flush({ id: '7002' });
    fixture.detectChanges();

    expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
      'Grupo incluído com sucesso.',
    );
    httpTesting.expectOne(listUrl).flush(groupsPage([group]));
  });

  it('maps the in-use conflict when deleting a group', () => {
    authenticatedWith(['TAG:1011', 'TAG:2015', 'TAG:2013']);
    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      httpTesting.expectOne(listUrl).flush(groupsPage([group]));
      fixture.detectChanges();

      element().querySelector<HTMLButtonElement>('[data-delete-group="7001"]')!.click();
      fixture.detectChanges();

      const deleteRequest = httpTesting.expectOne('/api/v1/products/groups/7001');
      expect(deleteRequest.request.method).toBe('DELETE');
      deleteRequest.flush(
        { error: 'PRODUCT_GROUP_IN_USE' },
        { status: 409, statusText: 'Conflict' },
      );
      fixture.detectChanges();

      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'Não é possível excluir: o grupo está associado a produtos ou possui subgrupos.',
      );
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('opens the subgroups dialog and reloads the group list after a change', () => {
    authenticatedWith(['TAG:1011', 'TAG:2012', 'TAG:2015', 'TAG:2013']);
    httpTesting.expectOne(listUrl).flush(groupsPage([group]));
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-group-subgroups="7001"]')!.click();
    fixture.detectChanges();
    expect(element().querySelector('#subgroups-title')?.textContent).toContain(
      'Subgrupos do grupo',
    );
    expect(element().querySelector('.subgroup-subtitle')?.textContent).toContain('000001 — Bebidas');

    httpTesting.expectOne('/api/v1/products/groups/7001/subgroups').flush([]);
    fixture.detectChanges();
    expect(element().querySelector('[data-subgroups-state="empty"]')).not.toBeNull();

    const nameInput = element().querySelector<HTMLInputElement>('#subgroup-form-name')!;
    nameInput.value = 'Refrigerantes';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    element()
      .querySelector<HTMLFormElement>('form[aria-label="Subgrupo"]')!
      .dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const postRequest = httpTesting.expectOne('/api/v1/products/groups/7001/subgroups');
    expect(postRequest.request.method).toBe('POST');
    expect(postRequest.request.body).toEqual({ name: 'Refrigerantes', status: 1 });
    postRequest.flush({ id: '8001' });
    fixture.detectChanges();

    httpTesting.expectOne('/api/v1/products/groups/7001/subgroups').flush([subGroup]);
    httpTesting.expectOne(listUrl).flush(groupsPage([group]));
    fixture.detectChanges();

    expect(element().querySelector('[data-subgroups="success"]')?.textContent).toContain(
      'Subgrupo incluído com sucesso.',
    );
    expect(element().querySelector('[data-subgroup-row="8001"]')?.textContent).toContain(
      'Refrigerantes',
    );
  });

  it('shows the forbidden state when the list request is denied', () => {
    httpTesting
      .expectOne(listUrl)
      .flush({ error: 'forbidden' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar grupos de produtos.',
    );
  });
});
