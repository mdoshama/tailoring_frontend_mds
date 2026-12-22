import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CheckoutOptions, Order, OrderService, goToPayment } from '../../core/api/order.service';
import { CustomerAuthService } from '../../core/auth/customer-auth.service';
import { usd } from '../../core/config/money';
import { ApiProblem } from '../../core/http/api';
import { ContactDraft, ContactForm, EMPTY_CONTACT, contactDraft, contactProblem, toContact } from './contact-form';
import { totalLines } from './order-lines';

type PayBy = 'cash' | 'card';

/**
 * Checkout: who the order is for, where it goes, a note for the tailor, how it is paid, and the total.
 * One page for the whole bag. With cash on delivery nothing is charged here: placing the order sends it to the
 * tailor, to be paid for when it arrives. The server works the total out again and refuses the order if it
 * differs from the one shown, so a customer is never held to a figure they did not see.
 */
@Component({
  selector: 'app-checkout',
  imports: [RouterLink, ContactForm],
  template: `
    <section class="co">
      <p class="eyebrow"><a routerLink="/bag">Your bag</a></p>
      @if (order(); as o) {
        <h1>Checkout</h1>
        <p class="lede">{{ o.items.length === 1 ? 'One garment' : o.items.length + ' garments' }} · order {{ o.orderNumber }}</p>

        <form class="co__grid" (submit)="$event.preventDefault(); place()" novalidate>
          <div class="co__main">
            <div class="card">
              <h2>1. Your details and delivery</h2>
              <p class="who">Signed in as <b>{{ customer.profile()?.email }}</b>. Your confirmation is sent there.</p>
              <app-contact-form [value]="contact()" (changed)="contact.set($event); error.set('')" />
            </div>

            <div class="card">
              <h2>2. Note for your tailor <small>optional</small></h2>
              <textarea #n name="note" rows="3" maxlength="1000" aria-label="Note for your tailor" placeholder="For example: I prefer my sleeves a little short."
                [value]="note()" (input)="note.set(n.value)"></textarea>
            </div>

            <div class="card">
              <h2>3. Payment</h2>
              <div class="pay" role="radiogroup" aria-label="How to pay">
                @if (options().cash) {
                  <button type="button" role="radio" class="pay__opt" [class.is-on]="payBy() === 'cash'" [attr.aria-checked]="payBy() === 'cash'" (click)="payBy.set('cash')">
                    <span class="pay__name">Cash on delivery</span>
                    <span class="pay__say">Nothing to pay today. You pay {{ money(o.payment.total) }} in cash when your order is delivered.</span>
                  </button>
                }
                @if (options().card) {
                  <button type="button" role="radio" class="pay__opt" [class.is-on]="payBy() === 'card'" [attr.aria-checked]="payBy() === 'card'" (click)="payBy.set('card')">
                    <span class="pay__name">Card or wallet</span>
                    <span class="pay__say">Pay now on Stripe's secure page. You give your delivery address there, and sales tax is worked out for it.</span>
                  </button>
                }
                @if (!options().cash && !options().card) {
                  <p class="fine" style="margin: 0">Ordering online is paused at the moment. Your bag is kept; please <a routerLink="/contact">contact us</a> to place this order.</p>
                }
              </div>
            </div>
          </div>

          <aside class="co__side">
            <div class="card">
              <h2>Your order</h2>
              <ul class="sum__items">
                @for (item of o.items; track item.id) { <li><span>{{ item.title }}</span><span>{{ money(item.total) }}</span></li> }
              </ul>
              <dl class="sum">
                @for (l of totals(); track l.label) { <div [class.sum__total]="l.total"><dt>{{ l.label }}</dt><dd>{{ l.value }}</dd></div> }
              </dl>
              @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
              <button type="submit" class="btn btn--primary btn--wide" style="margin-top: 16px" [disabled]="placing() || (!options().cash && !options().card)">
                @if (placing()) { Placing your order… }
                @else if (payBy() === 'cash') { Place order · {{ money(o.payment.total) }} }
                @else { Continue to secure payment }
              </button>
              <p class="fine">Your tailor checks every detail and contacts you before any cloth is cut. You can change or cancel the order from your account until then.</p>
              <p class="fine"><a class="link" routerLink="/bag">Back to your bag</a></p>
            </div>
          </aside>
        </form>
      } @else if (missing()) {
        <h1>Nothing to check out.</h1>
        <p class="lede">That bag could not be found in your account. It may already have been placed.</p>
        <p><a class="btn btn--primary" routerLink="/bag">Open your bag</a></p>
      } @else {
        <h1>Checkout</h1>
        <p class="lede">Loading your bag…</p>
      }
    </section>
  `,
  styleUrl: './checkout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Checkout {
  /** Route parameter: the bag (an order not yet placed). */
  readonly id = input.required<string>();

  protected readonly customer = inject(CustomerAuthService);
  private readonly orders = inject(OrderService);
  private readonly router = inject(Router);

  protected readonly order = signal<Order | null>(null);
  protected readonly missing = signal(false);
  protected readonly options = signal<CheckoutOptions>({ card: false, cash: true });
  protected readonly payBy = signal<PayBy>('cash');
  protected readonly contact = signal<ContactDraft>({ ...EMPTY_CONTACT });
  protected readonly note = signal('');
  protected readonly placing = signal(false);
  protected readonly error = signal('');
  protected readonly totals = computed(() => {
    const o = this.order();
    return o ? totalLines(o) : [];
  });

  constructor() {
    effect(() => void this.load(this.id()));
    this.orders.checkoutOptions().then((o) => {
      this.options.set(o);
      this.payBy.set(o.cash ? 'cash' : 'card');
    }).catch(() => undefined);
  }

  protected money(value: number): string {
    return usd(value);
  }

  protected async place(): Promise<void> {
    const order = this.order();
    if (!order || this.placing()) {
      return;
    }
    this.error.set('');
    if (this.payBy() === 'card') {
      return this.payByCard(order);
    }
    const problem = contactProblem(this.contact());
    if (problem) {
      this.error.set(problem);
      return;
    }
    this.placing.set(true);
    try {
      await this.orders.placeWithCash(order.id, toContact(this.contact()), this.note(), order.payment.total);
      // A first order fills in the account's name and phone.
      void this.customer.restore();
      await this.router.navigate(['/account/orders', order.id], { queryParams: { placed: 'cash' } });
    } catch (e) {
      const p = e as Partial<ApiProblem> | null;
      if (p?.status === 401) {
        this.customer.expire();
        await this.router.navigate(['/sign-in'], { queryParams: { next: `/checkout/${order.id}` } });
      } else if (p?.status === 409) {
        // The total, the stock or the order itself changed: show how things stand now before they decide again.
        this.error.set(p.detail ?? 'Something changed since you opened this page. Please review your order and try again.');
        await this.load(order.id, true);
      } else if (p?.errors) {
        this.error.set(Object.values(p.errors)[0] ?? 'Please check your details and try again.');
      } else {
        this.error.set(p?.detail ?? 'We could not place your order just now. Nothing has been lost. Please try again.');
      }
    } finally {
      this.placing.set(false);
    }
  }

  private async payByCard(order: Order): Promise<void> {
    this.placing.set(true);
    try {
      const { url } = await this.orders.checkout(order.id);
      if (!goToPayment(url)) {
        this.error.set('We could not open the payment page. Please try again, or choose cash on delivery.');
      }
    } catch (e) {
      this.error.set((e as Partial<ApiProblem> | null)?.detail ?? 'We could not open the payment page just now. Your bag is kept. Please try again.');
    } finally {
      this.placing.set(false);
    }
  }

  /** Loads the bag, and starts the delivery details from the customer's last order, or else from their account. */
  private async load(id: string, keepTyped = false): Promise<void> {
    try {
      const order = await this.orders.get(id);
      if (order.status !== 'PENDING_PAYMENT') {
        // Already placed: there is nothing left to check out.
        await this.router.navigate(['/account/orders', id], { replaceUrl: true });
        return;
      }
      this.order.set(order);
      if (keepTyped) {
        return;
      }
      await this.customer.restore();
      const profile = this.customer.profile();
      const account: ContactDraft = { ...EMPTY_CONTACT, name: profile?.fullName ?? '', phone: profile?.phone ?? '' };
      this.contact.set(account);
      const last = (await this.orders.list()).find((o) => o.status !== 'PENDING_PAYMENT');
      if (last) {
        this.contact.set(contactDraft((await this.orders.get(last.id)).contact, account));
      }
    } catch (e) {
      if ((e as Partial<ApiProblem> | null)?.status === 401) {
        await this.router.navigate(['/sign-in'], { queryParams: { next: `/checkout/${id}` } });
      } else if (!this.order()) {
        this.missing.set(true);
      }
    }
  }
}
