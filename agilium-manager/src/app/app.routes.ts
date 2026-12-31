import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './auth.guard';
import { DashboardPageComponent } from './pages/dashboard-page.component';
import { LoginPageComponent } from './pages/login-page.component';
import { NotFoundPageComponent } from './pages/not-found-page.component';
import { CompaniesPageComponent } from './companies/companies-page.component';
import { ProfilesPageComponent } from './profiles/profiles-page.component';
import { UserDetailPageComponent } from './users/user-detail-page.component';
import { UserDirectoryPageComponent } from './users/user-directory-page.component';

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
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', component: DashboardPageComponent },
      {
        path: 'products',
        loadComponent: () =>
          import('./products/products-page.component').then((m) => m.ProductsPageComponent),
      },
      {
        path: 'product-groups',
        loadComponent: () =>
          import('./product-groups/product-groups-page.component').then(
            (m) => m.ProductGroupsPageComponent,
          ),
      },
      {
        path: 'product-departments',
        loadComponent: () =>
          import('./product-classifications/product-classification-page.component').then(
            (m) => m.ProductClassificationPageComponent,
          ),
        data: { kind: 'departments' },
      },
      {
        path: 'product-brands',
        loadComponent: () =>
          import('./product-classifications/product-classification-page.component').then(
            (m) => m.ProductClassificationPageComponent,
          ),
        data: { kind: 'brands' },
      },
      {
        path: 'customers',
        loadComponent: () =>
          import('./customers/customers-page.component').then((m) => m.CustomersPageComponent),
      },
      {
        path: 'suppliers',
        loadComponent: () =>
          import('./suppliers/suppliers-page.component').then((m) => m.SuppliersPageComponent),
      },
      {
        path: 'units',
        loadComponent: () =>
          import('./units/units-page.component').then((m) => m.UnitsPageComponent),
      },
      { path: 'users', component: UserDirectoryPageComponent },
      { path: 'users/:userId', component: UserDetailPageComponent },
      { path: 'profiles', component: ProfilesPageComponent },
      { path: 'companies', component: CompaniesPageComponent },
      {
        path: 'inventory',
        loadComponent: () =>
          import('./inventory/inventory-page.component').then((m) => m.InventoryPageComponent),
      },
      {
        path: 'inventory-counts',
        loadComponent: () =>
          import('./inventory-counts/inventory-counts-page.component').then(
            (m) => m.InventoryCountsPageComponent,
          ),
      },
      {
        path: 'losses',
        loadComponent: () =>
          import('./losses/losses-page.component').then((m) => m.LossesPageComponent),
      },
      {
        path: 'vouchers',
        loadComponent: () =>
          import('./vouchers/vouchers-page.component').then((m) => m.VouchersPageComponent),
      },
      {
        path: 'sales',
        loadComponent: () =>
          import('./sales/sales-page.component').then((m) => m.SalesPageComponent),
      },
      {
        path: 'purchases',
        loadComponent: () =>
          import('./purchases/purchases-page.component').then((m) => m.PurchasesPageComponent),
      },
      {
        path: 'returns',
        loadComponent: () =>
          import('./returns/returns-page.component').then((m) => m.ReturnsPageComponent),
      },
      {
        path: 'return-reasons',
        loadComponent: () =>
          import('./return-reasons/return-reasons-page.component').then(
            (m) => m.ReturnReasonsPageComponent,
          ),
      },
      {
        path: 'pdvs',
        loadComponent: () => import('./pdvs/pdvs-page.component').then((m) => m.PdvsPageComponent),
      },
      {
        path: 'currencies',
        loadComponent: () =>
          import('./currencies/currencies-page.component').then((m) => m.CurrenciesPageComponent),
      },
      {
        path: 'employees',
        loadComponent: () =>
          import('./employees/employees-page.component').then((m) => m.EmployeesPageComponent),
      },
      {
        path: 'cash-registers',
        loadComponent: () =>
          import('./cash-registers/cash-registers-page.component').then(
            (m) => m.CashRegistersPageComponent,
          ),
      },
      {
        path: 'shifts',
        loadComponent: () =>
          import('./shifts/shifts-page.component').then((m) => m.ShiftsPageComponent),
      },
      {
        path: 'plan-accounts',
        loadComponent: () =>
          import('./plan-accounts/plan-accounts-page.component').then(
            (m) => m.PlanAccountsPageComponent,
          ),
      },
      {
        path: 'accounts-payable',
        loadComponent: () =>
          import('./finance/finance-list-page.component').then(
            (m) => m.FinanceListPageComponent,
          ),
        data: { kind: 'payable' },
      },
      {
        path: 'accounts-receivable',
        loadComponent: () =>
          import('./finance/finance-list-page.component').then(
            (m) => m.FinanceListPageComponent,
          ),
        data: { kind: 'receivable' },
      },
      {
        path: 'financial-categories',
        loadComponent: () =>
          import('./financial-categories/financial-categories-page.component').then(
            (m) => m.FinancialCategoriesPageComponent,
          ),
      },
      {
        path: 'reports',
        loadComponent: () =>
          import('./reports/reports-page.component').then((m) => m.ReportsPageComponent),
      },
      {
        path: 'reports/sales-detailed',
        loadComponent: () =>
          import('./reports/sales-report-page.component').then(
            (m) => m.SalesReportPageComponent,
          ),
        data: { detailed: true },
      },
      {
        path: 'reports/sales-simplified',
        loadComponent: () =>
          import('./reports/sales-report-page.component').then(
            (m) => m.SalesReportPageComponent,
          ),
        data: { detailed: false },
      },
      {
        path: 'reports/stock-position',
        loadComponent: () =>
          import('./reports/stock-position-page.component').then(
            (m) => m.StockPositionPageComponent,
          ),
      },
      {
        path: 'reports/cash-difference',
        loadComponent: () =>
          import('./reports/cash-difference-page.component').then(
            (m) => m.CashDifferencePageComponent,
          ),
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./settings/settings-page.component').then((m) => m.SettingsPageComponent),
      },
      {
        path: 'audit-logs',
        loadComponent: () =>
          import('./audit-logs/audit-logs-page.component').then(
            (m) => m.AuditLogsPageComponent,
          ),
      },
      {
        path: 'help',
        loadComponent: () => import('./help/help-page.component').then((m) => m.HelpPageComponent),
      },
      {
        path: 'about',
        loadComponent: () =>
          import('./about/about-page.component').then((m) => m.AboutPageComponent),
      },
      { path: '**', component: NotFoundPageComponent },
    ],
  },
];
