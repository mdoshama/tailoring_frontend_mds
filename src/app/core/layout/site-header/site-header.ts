import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, signal, untracked } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { OrderService } from '../../api/order.service';
import { ACCESSORY_KINDS } from '../../config/accessory-kinds';
import { CustomerAuthService } from '../../auth/customer-auth.service';

interface NavLink {
  label: string;
  path: string;
  /** One line under the name in the "Design" panel. */
  blurb?: string;
}

/** The six studios, as the "Design" panel lists them. */
const STUDIOS: readonly NavLink[] = [
  { label: 'Suit', path: '/design/suit', blurb: 'Jacket and trousers, cut as one.' },
  { label: 'Three-piece suit', path: '/design/three-piece', blurb: 'With a matching waistcoat.' },
  { label: 'Jacket', path: '/design/jacket', blurb: 'A blazer or sports jacket.' },
  { label: 'Shirt', path: '/design/shirt', blurb: 'Collar, cuff and cloth to choose.' },
  { label: 'Trousers', path: '/design/trouser', blurb: 'Cut to sit and fall as you like.' },
  { label: 'Waistcoat', path: '/design/waistcoat', blurb: 'On its own, or with a suit.' },
];
/** The plain links on either side of "Accessories". */
const BEFORE: readonly NavLink[] = [{ label: 'Cloths', path: '/cloths' }];
const AFTER: readonly NavLink[] = [{ label: 'Book a fitting', path: '/contact' }];

/**
 * The site's header. It stays at the top of the window on every page. "Design" opens a panel of the six studios
 * and "Accessories" a panel of its kinds (ties, cufflinks, scarves ...); beside them are the cloth collection and
 * fittings; on the right, search, the account and the bag.
 * On a phone everything folds into one menu.
 */
@Component({
  selector: 'app-site-header',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './site-header.html',
  styleUrl: './site-header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'closeAll()',
    '(document:click)': 'clickedOutside($event)',
  },
})
export class SiteHeader {
  protected readonly menuOpen = signal(false);
  /** The panel that is open on a wide screen, if any. */
  protected readonly open = signal<'' | 'design' | 'accessories'>('');
  /** Somewhere inside the accessories section. */
  protected readonly inAccessories = signal(false);
  protected readonly customer = inject(CustomerAuthService);
  private readonly orders = inject(OrderService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly bagCount = this.orders.bagCount;
  protected readonly studios = STUDIOS;
  protected readonly before = BEFORE;
  protected readonly after = AFTER;
  protected readonly kinds = ACCESSORY_KINDS;

  constructor() {
    // Shows the signed-in badge after a page refresh.
    void this.customer.restore();
    // The bag belongs to the account: count it whenever someone is signed in, and empty it when they sign out.
    effect(() => {
      const signedIn = this.customer.signedIn();
      untracked(() => (signedIn ? void this.orders.refreshBagCount() : this.orders.bagCount.set(0)));
    });
    // Arriving on a page closes whatever was open.
    inject(Router).events.subscribe((e) => {
      if (e instanceof NavigationEnd) {
        this.closeAll();
        this.inAccessories.set(e.urlAfterRedirects.split('?')[0].startsWith('/accessories'));
      }
    });
  }

  protected toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  protected closeMenu(): void {
    this.closeAll();
  }

  protected closeAll(): void {
    this.menuOpen.set(false);
    this.open.set('');
  }

  /**
   * A press on "Design" or "Accessories". With a mouse the panel is already open from pointing at it, so a click
   * keeps it open; from the keyboard (detail is 0), or by touch on a closed panel, the press opens and closes it.
   */
  protected toggle(panel: 'design' | 'accessories', event: MouseEvent): void {
    const byKeyboard = event.detail === 0;
    this.open.update((now) => (now === panel && byKeyboard ? '' : panel));
  }

  protected clickedOutside(event: Event): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.open.set('');
    }
  }
}
