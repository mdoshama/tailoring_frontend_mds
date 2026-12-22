import { ChangeDetectionStrategy, Component, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OrderService } from '../../api/order.service';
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
  private readonly orders = inject(OrderService);
  protected readonly bagCount = this.orders.bagCount;

  constructor() {
    // Shows the signed-in badge after a page refresh.
    void this.customer.restore();
    // The bag belongs to the account: count it whenever someone is signed in, and empty it when they sign out.
    effect(() => {
      const signedIn = this.customer.signedIn();
      untracked(() => (signedIn ? void this.orders.refreshBagCount() : this.orders.bagCount.set(0)));
    });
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
