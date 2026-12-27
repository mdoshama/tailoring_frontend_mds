import { Routes } from '@angular/router';

/**
 * Every staff page lives under /admin, as it did inside the shop, so links in old emails and bookmarks still
 * open the same page on the staff address. Anything else goes to the staff home page.
 */
export const adminAppRoutes: Routes = [
  { path: 'admin', loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES) },
  { path: '', pathMatch: 'full', redirectTo: 'admin' },
  { path: '**', redirectTo: 'admin' },
];
