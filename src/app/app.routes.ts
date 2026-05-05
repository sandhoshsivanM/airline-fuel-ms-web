import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./pages/login/login').then(m => m.LoginPage) },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell').then(m => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard',    loadComponent: () => import('./pages/dashboard/dashboard').then(m => m.DashboardPage) },
      { path: 'airlines',     loadComponent: () => import('./pages/airlines/airlines').then(m => m.AirlinesPage) },
      { path: 'providers',    loadComponent: () => import('./pages/providers/providers').then(m => m.ProvidersPage) },
      { path: 'transactions', loadComponent: () => import('./pages/transactions/transactions').then(m => m.TransactionsPage) },
      { path: 'invoices',     loadComponent: () => import('./pages/invoices/invoices').then(m => m.InvoicesPage) },
      { path: 'sql',          loadComponent: () => import('./pages/sql-console/sql-console').then(m => m.SqlConsolePage) },
    ],
  },
  { path: '**', redirectTo: '' },
];
