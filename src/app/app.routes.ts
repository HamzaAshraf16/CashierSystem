import { NotFound } from './Components/not-found/not-found';
import { Routes } from '@angular/router';
import { AuthDashboard } from './Components/auth-dashboard/auth-dashboard';
import { DashboardLayout } from './Components/dashboard-layout/dashboard-layout';
import { SaleOperationComponent } from './Components/sale-operation/sale-operation';
import { authGuard } from './Shared/Guards/auth-guard';

export const routes: Routes = [
  {
    path: 'login',
    component: AuthDashboard,
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./Components/login/login').then(m => m.Login),
        title: 'login | دخول'
      },
      {
        path: 'login',
        loadComponent: () =>
          import('./Components/login/login').then(m => m.Login),
        title: 'login | دخول'
      }
    ]
  },
  {
    path: '',
    component: DashboardLayout,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./Components/home/home').then(m => m.HomeComponent),title:'الصفحة الرئيسية'
      },
      {
        path: 'home',
        loadComponent: () =>
          import('./Components/home/home').then(m => m.HomeComponent),title:'الصفحة الرئيسية'
      },
      {
        path: 'saleList',
        loadComponent: () =>
          import('./Components/sales-invoices/sales-invoices')
            .then(m => m.SalesInvoices),title:'فواتير البيع'
      },
      {
        path: 'buyList',
        loadComponent: () =>
          import('./Components/buyoperation-list/buyoperation-list')
            .then(m => m.BuyoperationList),title:'فواتير الشراء'
      },
      {
        path: 'saleoperation',
        component: SaleOperationComponent,title:'عملية بيع'
      },

      {
        path: 'buyoperation',
        loadComponent: () =>
          import('./Components/buy-operation/buy-operation')
            .then(m => m.BuyOperation),title:'عملية شراء'
      },
      {
        path: 'product',
        loadComponent: () =>
          import('./Components/product/product')
            .then(m => m.Product),title:'المنتجات'
      },
      {
        path: 'account',
        loadComponent: () =>
          import('./Components/account/account')
            .then(m => m.Account),title:'الحسابات'
      },
      {
        path: 'expenses',
        loadComponent: () =>
          import('./Components/expenes/expenes')
            .then(m => m.Expenes),title:'المصروفات'
      },
      {
        path: 'supply',
        loadComponent: () =>
          import('./Components/supplies/supplies')
            .then(m => m.Supplies),title:'الموردين'
      },
      {
        path: 'customer',
        loadComponent: () =>
          import('./Components/customer/customer')
            .then(m => m.Customer),title:'العملاء'
      },
       {
        path: 'employee',
        loadComponent: () =>
          import('./Components/employee/employee')
            .then(m => m.Employee),title:'الموظفين'
      }
    ]
  },
  {path:'**',component:NotFound}
];