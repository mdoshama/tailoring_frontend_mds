import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CustomerAuthService } from '../../auth/customer-auth.service';

interface NavLink {
  label: string;
  path: string;
}

@Component({
  selector: 'app-site-header',
  imports: [RouterLink],
  templateUrl: './site-header.html',
  styleUrl: './site-header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteHeader {
  protected readonly menuOpen = signal(false);
  protected readonly customer = inject(CustomerAuthService);

  constructor() {
    // Shows the signed-in badge after a page refresh.
    void this.customer.restore();
  }

  protected readonly links: readonly NavLink[] = [
    { label: 'Suits', path: '/design/suit' },
    { label: 'Jackets', path: '/design/jacket' },
    { label: 'Shirts', path: '/design/shirt' },
    { label: 'Trousers', path: '/design/trouser' },
    { label: 'Waistcoats', path: '/design/waistcoat' },
    { label: 'Three-piece', path: '/design/three-piece' },
    { label: 'Book a fitting', path: '/contact' },
  ];

  protected toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }
}
