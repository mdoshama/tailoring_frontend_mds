import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AdminAuthService, STAFF_ROLE_LABEL } from '../admin-auth.service';

type Icon = 'home' | 'orders' | 'cloth' | 'brand' | 'lining' | 'button' | 'thread' | 'price' | 'ruler' | 'team' | 'user' | 'page';
interface NavLink { path: string; label: string; icon: Icon; exact?: boolean }
interface NavGroup { title: string; adminOnly?: boolean; links: readonly NavLink[] }

/** Every section of the staff area. Groups marked adminOnly are hidden from tailors (and refused by the server). */
const NAV: readonly NavGroup[] = [
  { title: 'Workshop', links: [
    { path: '/admin', label: 'Home', icon: 'home', exact: true },
    { path: '/admin/orders', label: 'Orders', icon: 'orders' },
  ] },
  { title: 'Catalogue', adminOnly: true, links: [
    { path: '/admin/fabrics', label: 'Cloths', icon: 'cloth' },
    { path: '/admin/brands', label: 'Brands', icon: 'brand' },
    { path: '/admin/linings', label: 'Linings', icon: 'lining' },
    { path: '/admin/buttons', label: 'Buttons', icon: 'button' },
    { path: '/admin/accessories', label: 'Accessories', icon: 'thread' },
  ] },
  { title: 'Pricing and fit', adminOnly: true, links: [
    { path: '/admin/prices', label: 'Prices', icon: 'price' },
    { path: '/admin/checkout', label: 'Checkout', icon: 'orders' },
    { path: '/admin/measurements', label: 'Measurements', icon: 'ruler' },
  ] },
  { title: 'Website', adminOnly: true, links: [{ path: '/admin/home', label: 'Home page', icon: 'page' }] },
  { title: 'People', adminOnly: true, links: [
    { path: '/admin/customers', label: 'Customers', icon: 'user' },
    { path: '/admin/workers', label: 'Workers', icon: 'team' },
    { path: '/admin/team', label: 'Staff sign-ins', icon: 'user' },
  ] },
];

/** The staff area's frame: a side menu that shows each person only what their role may use. */
@Component({
  selector: 'app-admin-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './admin-shell.html',
  styleUrl: './admin-shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'menuOpen.set(false)' },
})
export class AdminShell {
  protected readonly auth = inject(AdminAuthService);
  private readonly router = inject(Router);

  /** The menu is always open on wide screens; on narrow ones it slides in. */
  protected readonly menuOpen = signal(false);
  protected readonly groups = computed(() => NAV.filter((g) => !g.adminOnly || this.auth.isAdmin()));
  protected readonly roleLabel = computed(() => {
    const role = this.auth.profile()?.role;
    return role ? STAFF_ROLE_LABEL[role] : '';
  });
  protected readonly initials = computed(() =>
    (this.auth.profile()?.displayName ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '·',
  );

  constructor() {
    // Keep the staff area out of search results.
    inject(Meta).updateTag({ name: 'robots', content: 'noindex, nofollow' });
  }

  protected async signOut(): Promise<void> {
    await this.auth.logout();
    await this.router.navigate(['/admin/login']);
  }
}
