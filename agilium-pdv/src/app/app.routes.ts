import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './auth.guard';
import { LoginPageComponent } from './pages/login-page.component';

export const routes: Routes = [
  {
    path: 'login',
    component: LoginPageComponent,
    canActivate: [guestGuard],
  },
  {
    path: '',
    canActivateChild: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'operations' },
      {
        path: 'operations',
        loadComponent: () =>
          import('./operations/operations-page.component').then(
            (m) => m.OperationsPageComponent,
          ),
      },
      {
        path: 'sale',
        loadComponent: () =>
          import('./sale/sale-page.component').then((m) => m.SalePageComponent),
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./settings/settings-page.component').then((m) => m.SettingsPageComponent),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
