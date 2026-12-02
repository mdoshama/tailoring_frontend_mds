import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OrderService, OrderSummary } from '../../core/api/order.service';
import { CustomerAuthService } from '../../core/auth/customer-auth.service';
import { usd } from '../../core/config/money';

/** Where the studio keeps a design that has not been ordered yet (see jacket-designer.ts). */
const DRAFT_KEY = 'mds.jacket-design.v3';

/**
 * The bag: what the customer has still to finish. Orders saved but not paid for, each with a way
 * to pay, and a design still in progress in this browser.
 */
@Component({
  selector: 'app-bag',
  imports: [RouterLink],
  template: `
    <section class="sheet sheet--wide">
      <p class="eyebrow">Your bag</p>
      <h1>{{ waiting().length ? 'Ready when you are.' : 'Your bag is empty.' }}</h1>

      @if (waiting().length) {
        <p class="lede">These designs are saved but not placed yet.</p>
        <ul class="orders">
          @for (o of waiting(); track o.id) {
            <li>
              <a [routerLink]="['/account/orders', o.id]">
                <span class="orders__title">{{ o.title }}</span>
                <span class="orders__total">{{ money(o.total) }}</span>
                <span class="orders__meta">{{ o.orderNumber }} · free delivery</span>
                <span class="orders__meta orders__due">Finish checkout ›</span>
              </a>
            </li>
          }
        </ul>
      } @else if (!auth.signedIn() && checked()) {
        <p class="lede">Sign in to see orders you have saved, or start a new design.</p>
      } @else {
        <p class="lede">Design a jacket and it will wait here until you place the order.</p>
      }

      <div class="row bag__actions">
        <a class="btn btn--primary" routerLink="/design/jacket">{{ draft ? 'Continue your design' : 'Design a jacket' }}</a>
        @if (!auth.signedIn() && checked()) { <a class="btn btn--secondary" routerLink="/sign-in" [queryParams]="{ next: '/bag' }">Sign in</a> }
        @else if (auth.signedIn()) { <a class="btn btn--secondary" routerLink="/account">All my orders</a> }
      </div>
      @if (draft) { <p class="fine">You have a design in progress on this device. It is kept until you order it or start again.</p> }
    </section>
  `,
  styles: `.bag__actions { margin-top: 28px; }`,
  styleUrls: ['../account/account.scss', '../account/orders.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Bag {
  protected readonly auth = inject(CustomerAuthService);
  private readonly orders = inject(OrderService);

  protected readonly waiting = signal<OrderSummary[]>([]);
  /** True once we know whether the visitor is signed in. */
  protected readonly checked = signal(false);
  protected readonly draft = hasDraft();

  constructor() {
    void this.load();
  }

  protected money(value: number): string {
    return usd(value);
  }

  private async load(): Promise<void> {
    if (await this.auth.restore()) {
      try {
        this.waiting.set((await this.orders.list()).filter((o) => o.status === 'PENDING_PAYMENT'));
      } catch {
        // The bag simply shows as empty; the account page reports loading problems.
      }
    }
    this.checked.set(true);
  }
}

function hasDraft(): boolean {
  try {
    return localStorage.getItem(DRAFT_KEY) !== null;
  } catch {
    return false;
  }
}
