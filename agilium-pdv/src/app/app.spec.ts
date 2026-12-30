import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { App } from './app';
import { AuthenticatedUser, CompanyOption } from './auth.models';
import { AuthService } from './auth.service';

describe('App', () => {
  const userSignal = signal<AuthenticatedUser | null>(null);
  const companySignal = signal<CompanyOption | null>(null);

  beforeEach(async () => {
    userSignal.set(null);
    companySignal.set(null);
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            currentUser: userSignal,
            currentCompany: companySignal,
            clearSession: () => undefined,
          },
        },
      ],
    }).compileComponents();
  });

  it('creates the shell', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    expect(fixture.componentInstance).toBeTruthy();
    expect((fixture.nativeElement as HTMLElement).querySelector('.topbar')).not.toBeNull();
  });

  it('shows the operator name and logout when authenticated', () => {
    userSignal.set({
      id: 9,
      userName: 'operador',
      displayName: 'Operador',
      companyId: 1,
      roles: [],
      permissions: [],
    });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).toContain('Operador');
    expect(root.querySelector('[data-action="logout"]')).not.toBeNull();
  });

  it('shows the company selected at login in the topbar', () => {
    userSignal.set({
      id: 9,
      userName: 'operador',
      displayName: 'Operador',
      companyId: 7,
      roles: [],
      permissions: [],
    });
    companySignal.set({ companyId: '7', displayName: 'Example company' });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('[data-topbar-company]')?.textContent).toContain('Example company');
  });
});
