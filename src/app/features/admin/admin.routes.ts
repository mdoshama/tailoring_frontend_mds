import { Routes } from '@angular/router';
import { adminGuard, roleGuard } from './admin.guard';

const ADMIN_ONLY = { roles: ['ADMIN'] } as const;

export const ADMIN_ROUTES: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./login/admin-login').then((m) => m.AdminLogin),
    title: 'Staff sign in — MDs Bespoke Tailor',
  },
  {
    path: '',
    canActivate: [adminGuard],
    loadComponent: () => import('./shell/admin-shell').then((m) => m.AdminShell),
    children: [
      // Everyone on the team: the home page, the order desk and their own account.
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./dashboard/admin-dashboard').then((m) => m.AdminDashboard),
        title: 'Home — MDs Bespoke Tailor',
      },
      {
        path: 'orders',
        loadComponent: () => import('./orders/admin-orders').then((m) => m.AdminOrders),
        title: 'Orders — MDs Bespoke Tailor',
      },
      {
        path: 'orders/:id',
        loadComponent: () => import('./orders/admin-order').then((m) => m.AdminOrder),
        title: 'Order — MDs Bespoke Tailor',
      },
      {
        path: 'account',
        loadComponent: () => import('./account/admin-account').then((m) => m.AdminAccount),
        title: 'My account — MDs Bespoke Tailor',
      },
      // Admins only: stock, prices, measurement guide, the customer home page, the customers and the team.
      {
        path: 'prices',
        canActivate: [roleGuard],
        data: ADMIN_ONLY,
        loadComponent: () => import('./prices/admin-prices').then((m) => m.AdminPrices),
        title: 'Prices — MDs Bespoke Tailor',
      },
      {
        path: 'checkout',
        canActivate: [roleGuard],
        data: ADMIN_ONLY,
        loadComponent: () => import('./checkout/admin-checkout').then((m) => m.AdminCheckout),
        title: 'Checkout — MDs Bespoke Tailor',
      },
      // The old address of the price list.
      { path: 'making', redirectTo: 'prices', pathMatch: 'full' },
      ...(['fabrics', 'brands', 'linings', 'buttons', 'accessories', 'measurements', 'home'] as const).map((resource) => ({
        path: resource,
        canActivate: [roleGuard],
        loadComponent: () => import('./resource-manager/resource-manager').then((m) => m.ResourceManager),
        data: { resource, ...ADMIN_ONLY },
        title: `Catalogue — MDs Bespoke Tailor`,
      })),
      {
        path: 'workers',
        canActivate: [roleGuard],
        data: ADMIN_ONLY,
        loadComponent: () => import('./workers/admin-workers').then((m) => m.AdminWorkers),
        title: 'Workers — MDs Bespoke Tailor',
      },
      {
        path: 'customers',
        canActivate: [roleGuard],
        data: ADMIN_ONLY,
        loadComponent: () => import('./customers/admin-customers').then((m) => m.AdminCustomers),
        title: 'Customers — MDs Bespoke Tailor',
      },
      {
        path: 'customers/:id',
        canActivate: [roleGuard],
        data: ADMIN_ONLY,
        loadComponent: () => import('./customers/admin-customer').then((m) => m.AdminCustomer),
        title: 'Customer — MDs Bespoke Tailor',
      },
      {
        path: 'team',
        canActivate: [roleGuard],
        data: ADMIN_ONLY,
        loadComponent: () => import('./team/admin-team').then((m) => m.AdminTeam),
        title: 'Team — MDs Bespoke Tailor',
      },
    ],
  },
];
