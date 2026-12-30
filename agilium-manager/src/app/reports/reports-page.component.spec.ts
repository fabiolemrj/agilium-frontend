import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser } from '../auth.models';
import { AuthService } from '../auth.service';
import { ReportsPageComponent } from './reports-page.component';

describe('ReportsPageComponent', () => {
  let fixture: ComponentFixture<ReportsPageComponent>;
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

  beforeEach(async () => {
    userSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [ReportsPageComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: userSignal } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ReportsPageComponent);
    fixture.detectChanges();
  });

  it('lists the reports with links when the tags are present', () => {
    authenticatedWith(['TAG:2188', 'TAG:2189', 'TAG:2195', 'TAG:2190']);
    fixture.detectChanges();

    const text = element().textContent ?? '';
    expect(text).toContain('Lista de Vendas Detalhada');
    expect(text).toContain('Lista de Vendas Simplificada');
    expect(text).toContain('Posição de Estoque Geral');
    expect(text).toContain('Diferença de Caixa');

    const links = element().querySelectorAll<HTMLAnchorElement>('.report-link');
    expect(links.length).toBe(4);
    expect(links[0].getAttribute('href')).toBe('/reports/sales-detailed');
    expect(links[1].getAttribute('href')).toBe('/reports/sales-simplified');
    expect(links[2].getAttribute('href')).toBe('/reports/stock-position');
    expect(links[3].getAttribute('href')).toBe('/reports/cash-difference');
    expect(text).not.toContain('Sem permissão para este relatório');
  });

  it('shows links only for reports whose tags are present', () => {
    authenticatedWith(['TAG:2195']);
    fixture.detectChanges();

    const links = element().querySelectorAll<HTMLAnchorElement>('.report-link');
    expect(links.length).toBe(1);
    expect(links[0].getAttribute('href')).toBe('/reports/stock-position');
    expect(element().textContent).toContain('Sem permissão para este relatório');
  });

  it('shows a permission badge for reports without the required tag', () => {
    authenticatedWith(['TAG:1011']);
    fixture.detectChanges();

    expect(element().querySelectorAll('.report-link').length).toBe(0);
    expect(element().textContent).toContain('Sem permissão para este relatório');
  });
});
