import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Order, OrderItem, OrderService, OrderSummary, STUDIO_PATH } from '../../core/api/order.service';
import { CustomerAuthService } from '../../core/auth/customer-auth.service';
import { usd } from '../../core/config/money';
import { ApiProblem } from '../../core/http/api';
import { GarmentSummary } from '../../shared/garment-summary/garment-summary';
import { totalLines } from '../checkout/order-lines';

/** Where each studio keeps a design that has not been added to the bag yet. */
const DRAFT_KEYS: readonly string[] = ['mds.jacket-design.v3', 'mds.suit-design.v1', 'mds.three-piece-design.v1'];

const GARMENTS: readonly { path: string; label: string }[] = [
  { path: '/design/suit', label: 'Suit' }, { path: '/design/three-piece', label: 'Three-piece suit' }, { path: '/design/jacket', label: 'Jacket' },
  { path: '/design/shirt', label: 'Shirt' }, { path: '/design/trouser', label: 'Trousers' }, { path: '/design/waistcoat', label: 'Waistcoat' },
];

/**
 * The bag: the garments the customer has designed and not yet ordered. Each can be changed or removed;
 * the total shows what the shop adds for sales tax and delivery; one button goes to checkout for all of them.
 * The bag is kept with the customer's account, so it is the same on every device.
 */
@Component({
  selector: 'app-bag',
  imports: [RouterLink, GarmentSummary],
  template: `
    <section class="co">
      <p class="eyebrow">Your bag</p>
      @if (bag(); as b) {
        <h1>{{ counted(b) }}, ready when you are.</h1>
        @if (added() === '1') { <p class="banner" role="status">Added to your bag. Add another garment or an accessory, or check out when you are ready.</p> }
        @else if (added() === 'changed') { <p class="banner" role="status">Your change is saved.</p> }
        @if (error()) { <p class="banner banner--warn" role="alert">{{ error() }}</p> }

        <div class="co__grid">
          <div class="co__main">
            @for (item of b.items; track item.id) {
              <article class="card">
                @defer {
                <app-garment-summary [item]="item" [price]="money(item.total)">
                <div class="item__actions">
                  @if (item.garment !== 'ACCESSORY') { <a class="link" [routerLink]="studio(item)" [queryParams]="{ order: b.id, item: item.id, step: 'review' }">Change</a> }
                  @if (removing() === item.id) {
                    <button type="button" class="link link--danger" [disabled]="busy()" (click)="remove(b, item)">{{ busy() ? 'Removing…' : 'Yes, remove it' }}</button>
                    <button type="button" class="link" (click)="removing.set(null)">Keep it</button>
                  } @else {
                    <button type="button" class="link" (click)="removing.set(item.id)">Remove</button>
                  }
                </div>
                </app-garment-summary>
                } @placeholder { <div class="co__wait" aria-hidden="true"></div> }
              </article>
            }
            <div class="card">
              <h2>Add to your order</h2>
              <ul class="more">
                @for (g of garments; track g.path) { <li><a [routerLink]="g.path">{{ g.label }}</a></li> }
                <li><a routerLink="/accessories">Accessories</a></li>
                <li><a routerLink="/cloths">Start from a cloth</a></li>
              </ul>
              <p class="fine">Everything in your bag is ordered together and delivered together.</p>
            </div>
          </div>

          <aside class="co__side">
            <div class="card">
              <h2>Summary</h2>
              <dl class="sum">
                @for (l of totals(); track l.label) { <div [class.sum__total]="l.total"><dt>{{ l.label }}</dt><dd>{{ l.value }}</dd></div> }
              </dl>
              <p class="fine">In US dollars. You pay in cash when your order is delivered; nothing is charged today.</p>
              <a class="btn btn--primary btn--wide" style="margin-top: 16px" [routerLink]="['/checkout', b.id]">Check out</a>
            </div>
          </aside>
        </div>
      } @else if (!checked()) {
        <h1>Your bag</h1>
        <p class="lede">Loading…</p>
      } @else {
        <h1>Your bag is empty.</h1>
        <p class="lede">
          @if (!auth.signedIn()) { Sign in to see the garments you have saved, or start a new design. }
          @else { Design a garment and it will wait here until you check out. }
        </p>
        <div class="card">
          <h2>Start a design</h2>
          <ul class="more">
            @for (g of garments; track g.path) { <li><a [routerLink]="g.path">{{ g.label }}</a></li> }
          </ul>
          @if (draft) { <p class="fine">You have a design in progress on this device. Open its studio to carry on; it is kept until you add it to your bag or start again.</p> }
        </div>
        <p class="fine">
          @if (!auth.signedIn()) { <a class="link" routerLink="/sign-in" [queryParams]="{ next: '/bag' }">Sign in</a> }
          @else { <a class="link" routerLink="/account">All my orders</a> }
        </p>
      }

      @if (older().length) {
        <div class="card" style="margin-top: 28px">
          <h2>Saved earlier <small>not placed yet</small></h2>
          <ul class="sum__items" style="border: 0; margin: 0; padding: 0">
            @for (o of older(); track o.id) {
              <li><a class="link" [routerLink]="['/checkout', o.id]">{{ o.title }} · {{ o.orderNumber }}</a><span>{{ money(o.total) }}</span></li>
            }
          </ul>
        </div>
      }
    </section>
  `,
  styleUrl: '../checkout/checkout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Bag {
  /** ?added=1|changed: a garment was just added to the bag, or changed in it. */
  readonly added = input<string>();

  protected readonly auth = inject(CustomerAuthService);
  private readonly orders = inject(OrderService);

  protected readonly bag = signal<Order | null>(null);
  /** Designs saved before the bag held several garments: each is still its own unplaced order. */
  protected readonly older = signal<OrderSummary[]>([]);
  /** True once we know whether the visitor is signed in and what is in their bag. */
  protected readonly checked = signal(false);
  protected readonly removing = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly garments = GARMENTS;
  protected readonly draft = hasDraft();
  protected readonly totals = computed(() => {
    const b = this.bag();
    return b ? totalLines(b) : [];
  });

  constructor() {
    void this.load();
  }

  protected money(value: number): string {
    return usd(value);
  }

  /** "One garment", "3 garments", or "4 items" when there are accessories among them. */
  protected counted(bag: Order): string {
    const n = bag.items.length;
    const word = bag.items.some((i) => i.garment === 'ACCESSORY') ? 'item' : 'garment';
    return n === 1 ? `One ${word}` : `${n} ${word}s`;
  }

  protected studio(item: OrderItem): string {
    return STUDIO_PATH[item.garment] ?? '/design/jacket';
  }

  protected async remove(bag: Order, item: OrderItem): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      this.bag.set(await this.orders.removeItem(bag.id, item.id));
    } catch (e) {
      this.error.set((e as Partial<ApiProblem> | null)?.detail ?? 'We could not remove that just now. Please try again.');
    } finally {
      this.busy.set(false);
      this.removing.set(null);
    }
  }

  private async load(): Promise<void> {
    if (await this.auth.restore()) {
      try {
        const bag = await this.orders.bag();
        this.bag.set(bag);
        this.older.set((await this.orders.list()).filter((o) => o.status === 'PENDING_PAYMENT' && o.id !== bag?.id));
      } catch {
        // The bag simply shows as empty; the account page reports loading problems.
      }
    }
    this.checked.set(true);
  }
}

function hasDraft(): boolean {
  try {
    return DRAFT_KEYS.some((key) => localStorage.getItem(key) !== null);
  } catch {
    return false;
  }
}
