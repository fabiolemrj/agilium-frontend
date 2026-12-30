import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { UnitsPageComponent } from './units-page.component';

describe('UnitsPageComponent', () => {
  let fixture: ComponentFixture<UnitsPageComponent>;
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

  function unitsPage(items: unknown[], totalCount = items.length) {
    return { items, page: 1, pageSize: 20, totalCount };
  }

  const unit = { unitId: '301', sigla: 'CX', description: 'Caixa', status: 1 };

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [UnitsPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UnitsPageComponent);
    httpTesting = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('shows loading and then the explicit empty state', () => {
    expect(element().querySelector('[data-state="loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/units?page=1&pageSize=20').flush({
      items: [],
      page: 1,
      pageSize: 20,
      totalCount: 0,
    });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="empty"]')?.textContent).toContain(
      'Nenhuma unidade encontrada',
    );
  });

  it('renders units and paginates without mutation controls', () => {
    httpTesting.expectOne('/api/v1/units?page=1&pageSize=20').flush(unitsPage([unit], 21));
    fixture.detectChanges();

    const text = element().textContent ?? '';
    expect(text).toContain('CX');
    expect(text).toContain('Caixa');
    expect(text).toContain('Ativo');
    expect(text).not.toContain('Nova unidade');
    expect(element().querySelector('[data-edit-unit]')).toBeNull();
    expect(element().querySelector('[data-delete-unit]')).toBeNull();
    expect(element().querySelector('.readonly-badge')).not.toBeNull();

    element().querySelector<HTMLButtonElement>('[aria-label="Próxima página"]')!.click();
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/units?page=2&pageSize=20').flush({
      items: [],
      page: 2,
      pageSize: 20,
      totalCount: 21,
    });
    fixture.detectChanges();
    expect(element().querySelector('[data-state="empty"]')).not.toBeNull();
  });

  it('shows tags-gated actions and opens the create dialog only with the create tag', () => {
    authenticatedWith(['TAG:2007']);
    httpTesting.expectOne('/api/v1/units?page=1&pageSize=20').flush(unitsPage([unit]));
    fixture.detectChanges();

    const createButton = element().querySelector<HTMLButtonElement>('[data-action="new-unit"]');
    expect(createButton).not.toBeNull();
    expect(element().querySelector('[data-edit-unit]')).toBeNull();
    expect(element().querySelector('[data-delete-unit]')).toBeNull();

    createButton!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-modal="backdrop"]')).not.toBeNull();
    expect(element().textContent).toContain('Nova unidade');

    element().querySelector<HTMLButtonElement>('.modal-close')!.click();
    fixture.detectChanges();
    expect(element().querySelector('[data-modal="backdrop"]')).toBeNull();
  });

  it('opens the edit dialog and loads the unit detail', () => {
    authenticatedWith(['TAG:2010', 'TAG:2008']);
    httpTesting.expectOne('/api/v1/units?page=1&pageSize=20').flush(unitsPage([unit]));
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-edit-unit="301"]')!.click();
    fixture.detectChanges();

    expect(element().querySelector('[data-form="loading"]')).not.toBeNull();
    httpTesting.expectOne('/api/v1/units/301').flush({
      unitId: '301',
      sigla: 'CX',
      description: 'Caixa',
      status: 1,
    });
    fixture.detectChanges();

    expect(element().querySelector<HTMLInputElement>('#unit-form-sigla')?.value).toBe('CX');
    expect(element().querySelector<HTMLInputElement>('#unit-form-description')?.value).toBe(
      'Caixa',
    );
  });

  it('deletes a unit after confirmation and surfaces in-use conflicts', () => {
    authenticatedWith(['TAG:2008']);
    httpTesting.expectOne('/api/v1/units?page=1&pageSize=20').flush(unitsPage([unit]));
    fixture.detectChanges();

    const originalConfirm = window.confirm;
    let confirmAnswer = false;
    window.confirm = () => confirmAnswer;
    try {
      element().querySelector<HTMLButtonElement>('[data-delete-unit="301"]')!.click();
      httpTesting.expectNone('/api/v1/units/301');

      confirmAnswer = true;
      element().querySelector<HTMLButtonElement>('[data-delete-unit="301"]')!.click();
      fixture.detectChanges();
      const conflict = httpTesting.expectOne('/api/v1/units/301');
      expect(conflict.request.method).toBe('DELETE');
      conflict.flush({ error: 'UNIT_IN_USE' }, { status: 409, statusText: 'Conflict' });
      fixture.detectChanges();
      expect(element().querySelector('[data-action="error"]')?.textContent).toContain(
        'vinculada a produtos',
      );

      element().querySelector<HTMLButtonElement>('[data-delete-unit="301"]')!.click();
      fixture.detectChanges();
      const success = httpTesting.expectOne('/api/v1/units/301');
      expect(success.request.method).toBe('DELETE');
      success.flush(null);
      fixture.detectChanges();
      expect(element().querySelector('[data-action="success"]')?.textContent).toContain(
        'Unidade excluída com sucesso',
      );
      httpTesting.expectOne('/api/v1/units?page=1&pageSize=20').flush({
        items: [],
        page: 1,
        pageSize: 20,
        totalCount: 0,
      });
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('shows a forbidden state when the unit list is denied', () => {
    httpTesting
      .expectOne('/api/v1/units?page=1&pageSize=20')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(element().querySelector('[data-state="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar unidades',
    );
  });
});
