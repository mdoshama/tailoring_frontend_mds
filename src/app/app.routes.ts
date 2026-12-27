import { ACCESSORY_KINDS } from './core/config/accessory-kinds';
import { Routes } from '@angular/router';
import { customerGuard } from './core/auth/customer.guard';

const brand = 'MDs Bespoke Tailor';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/home/home').then((m) => m.Home),
    title: `${brand} — Bespoke tailoring, made for one`,
  },
  {
    path: 'contact',
    loadComponent: () => import('./features/contact/contact').then((m) => m.Contact),
    title: `Contact — ${brand}`,
  },
  {
    path: 'faq',
    loadComponent: () => import('./features/faq/faq').then((m) => m.Faq),
    title: `FAQ — ${brand}`,
  },
  {
    path: 'privacy',
    loadComponent: () => import('./features/legal/privacy/privacy').then((m) => m.Privacy),
    title: `Privacy Policy — ${brand}`,
  },
  {
    path: 'terms',
    loadComponent: () => import('./features/legal/terms/terms').then((m) => m.Terms),
    title: `Terms of Sale — ${brand}`,
  },
  {
    path: 'cookies',
    loadComponent: () => import('./features/legal/cookies/cookies').then((m) => m.Cookies),
    title: `Cookie Policy — ${brand}`,
  },
  {
    path: 'design/jacket',
    loadComponent: () => import('./features/design/jacket-designer/jacket-designer').then((m) => m.JacketDesigner),
    title: `Design your jacket — ${brand}`,
  },
  {
    path: 'design/shirt',
    loadComponent: () => import('./features/design/shirt-designer/shirt-designer').then((m) => m.ShirtDesigner),
    title: `Design your shirt — ${brand}`,
  },
  {
    path: 'design/trouser',
    loadComponent: () => import('./features/design/trouser-designer/trouser-designer').then((m) => m.TrouserDesigner),
    title: `Design your trousers — ${brand}`,
  },
  {
    path: 'design/waistcoat',
    loadComponent: () => import('./features/design/waistcoat-designer/waistcoat-designer').then((m) => m.WaistcoatDesigner),
    title: `Design your waistcoat — ${brand}`,
  },
  {
    path: 'design/suit',
    loadComponent: () => import('./features/design/suit-designer/suit-designer').then((m) => m.SuitDesigner),
    title: `Design your suit — ${brand}`,
  },
  {
    path: 'design/three-piece',
    loadComponent: () => import('./features/design/suit-designer/suit-designer').then((m) => m.ThreePieceDesigner),
    title: `Design your three-piece suit — ${brand}`,
  },
  {
    path: 'design/:garment',
    loadComponent: () => import('./features/design/coming-soon/coming-soon').then((m) => m.ComingSoon),
    title: `Design — ${brand}`,
  },
  {
    path: 'cloths',
    loadComponent: () => import('./features/shop/cloths').then((m) => m.Cloths),
    title: `Cloths — ${brand}`,
  },
  {
    path: 'cloths/:id',
    loadComponent: () => import('./features/shop/cloths').then((m) => m.ClothPage),
    title: `Cloth — ${brand}`,
  },
  {
    path: 'accessories',
    loadComponent: () => import('./features/shop/accessories').then((m) => m.Accessories),
    title: `Accessories — ${brand}`,
  },
  // Each kind has its own page: /accessories/ties, /accessories/cufflinks, /accessories/scarves ...
  ...ACCESSORY_KINDS.map((kind) => ({
    path: `accessories/${kind.slug}`,
    loadComponent: () => import('./features/shop/accessories').then((m) => m.AccessoryKindPage),
    data: { slug: kind.slug },
    title: `${kind.label === 'More' ? 'More accessories' : kind.label} — ${brand}`,
  })),
  {
    path: 'accessories/:id',
    loadComponent: () => import('./features/shop/accessories').then((m) => m.AccessoryPage),
    title: `Accessory — ${brand}`,
  },
  // Old links to a search page open the cloth collection, which is where searching happens.
  { path: 'search', redirectTo: 'cloths' },
  {
    path: 'sign-in',
    loadComponent: () => import('./features/account/sign-in').then((m) => m.SignIn),
    title: `Sign in — ${brand}`,
  },
  {
    path: 'account',
    canActivate: [customerGuard],
    loadComponent: () => import('./features/account/account').then((m) => m.Account),
    title: `My account — ${brand}`,
  },
  {
    path: 'bag',
    loadComponent: () => import('./features/bag/bag').then((m) => m.Bag),
    title: `Your bag — ${brand}`,
  },
  {
    path: 'checkout/:id',
    canActivate: [customerGuard],
    loadComponent: () => import('./features/checkout/checkout').then((m) => m.Checkout),
    title: `Checkout — ${brand}`,
  },
  {
    path: 'account/orders/:id',
    canActivate: [customerGuard],
    loadComponent: () => import('./features/account/order-detail').then((m) => m.OrderDetail),
    title: `Your order — ${brand}`,
  },
  // The staff area is its own app at its own address (see admin-app.ts); the shop does not carry it.
  // Pages not built yet fall back to the home page.
  // Online booking is not built yet: send people to the atelier contact page.
  { path: 'book', redirectTo: 'contact' },
  { path: '**', redirectTo: '' },
];
