import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DOCUMENT } from '@angular/common';
import { CheckoutOptions, Order, OrderItem, OrderService, STUDIO_PATH, goToPayment, isAccessory } from '../../core/api/order.service';
import { CustomerAuthService } from '../../core/auth/customer-auth.service';
import { usd } from '../../core/config/money';
import { ApiProblem } from '../../core/http/api';
import { GarmentSummary } from '../../shared/garment-summary/garment-summary';
import { MeasurementProfileService } from '../design/measure/measurement-profile';
import { fromCm } from '../design/measure/measurements';
import { MEASURE_VIDEO_URL } from '../../core/config/measure-guide';
import { ContactDraft, ContactForm, EMPTY_CONTACT, contactDraft, contactProblem, toContact } from './contact-form';
import { totalLines } from './order-lines';

type PayBy = 'cash' | 'card';

/**
 * Checkout: the garments as designed (picture, cloth and choices), the measurements to confirm (or to enter: no order
 * is placed while a garment has none), then who the order is for, where it goes,
 * a note for the tailor, how it is paid, and the total.
 * One page for the whole bag. With cash on delivery nothing is charged here: placing the order sends it to the
 * tailor, to be paid for when it arrives. The server works the total out again and refuses the order if it
 * differs from the one shown, so a customer is never held to a figure they did not see. A placed order is final,
 * so the customer is asked to read it back and confirm before it is sent.
 */
@Component({
  selector: 'app-checkout',
  imports: [RouterLink, ContactForm, GarmentSummary],
  template: `
    <section class="co">
      <p class="eyebrow"><a routerLink="/bag">Your bag</a></p>
      @if (order(); as o) {
        <h1>Checkout</h1>
        <p class="lede">{{ o.items.length === 1 ? 'One item' : o.items.length + ' items' }} · order {{ o.orderNumber }}</p>

        <!-- What is being ordered, shown first and in full: the garment, its cloth and its choices. -->
        <div class="co__designs">
          @for (item of o.items; track item.id) {
            <div class="card">
              @defer {
                <app-garment-summary [item]="item" [price]="money(item.total)">
                  @if (item.garment !== 'ACCESSORY') {
                    <p class="co__change"><a class="link" [routerLink]="studio(item)" [queryParams]="{ order: o.id, item: item.id, step: 'review' }">Change this design</a></p>
                  }
                </app-garment-summary>
              } @placeholder { <div class="co__wait" aria-hidden="true"></div> }
            </div>
          }
        </div>

        <form class="co__grid" (submit)="$event.preventDefault(); place()" novalidate>
          <div class="co__main">
            <!-- Nothing is placed until every garment has the customer's measurements, and they have read and confirmed them. -->
            @if (garments().length) {
              <div class="card" id="measure-check" [class.card--ask]="measureProblem() && asked()">
                <h2>1. Your measurements</h2>
                @if (unmeasured(); as none) {
                  <div class="please" role="status">
                    <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 30a12 12 0 1 1 24 0v6H6zM18 26a4 4 0 1 0 0 8a4 4 0 1 0 0-8M30 36h12V26H30M34 36v-4M38 36v-4" /></svg>
                    <div>
                      <h3>Please enter your measurements to complete your order</h3>
                      <p>Every garment is cut to you, so we need your height, weight and measurements before we can begin. It takes about five minutes with a soft tape and our picture guide. They are saved to your account, so you only do it once.</p>
                      <p class="please__go">
                        <a class="btn btn--primary" [routerLink]="studio(none)" [queryParams]="{ order: o.id, item: none.id, step: 'measurements' }">{{ hasSaved() ? 'Use my saved measurements' : 'Enter my measurements' }}</a>
                        @if (videoUrl) { <a [href]="videoUrl" target="_blank" rel="noopener">Watch the video guide</a> }
                      </p>
                    </div>
                  </div>
                } @else {
                  <p class="who">Each garment is cut from these. Please read them through before you place the order.</p>
                }
                <ul class="mc">
                  @for (item of garments(); track item.id) {
                    <li class="mc__row" [class.is-none]="!own(item)">
                      <div class="mc__head">
                        <b>{{ item.title }}</b>
                        <span>{{ own(item) ? item.measurements.length + ' measurements, in ' + (item.measurementUnit === 'IN' ? 'inches' : 'centimetres') : 'No measurements yet' }}</span>
                      </div>
                      @if (own(item)) {
                        <dl class="mc__list">
                          @for (m of item.measurements; track m.code) { <div><dt>{{ m.name }}</dt><dd>{{ length(m.valueCm, item.measurementUnit) }}</dd></div> }
                        </dl>
                        <a class="link" [routerLink]="studio(item)" [queryParams]="{ order: o.id, item: item.id, step: 'measurements' }">Change these measurements</a>
                      } @else {
                        <p class="mc__say">
                          @if (hasSaved()) { You have measurements saved in your account. Add them to this garment and check them. }
                          @else { Enter them with our step-by-step picture guide. They are saved to your account, so you only do it once. }
                        </p>
                        <a class="btn btn--secondary btn--small" [routerLink]="studio(item)" [queryParams]="{ order: o.id, item: item.id, step: 'measurements' }">{{ hasSaved() ? 'Use my saved measurements' : 'Enter my measurements' }}</a>
                      }
                    </li>
                  }
                </ul>
                @if (anyOwn()) {
                  <label class="mc__tick">
                    <input type="checkbox" [checked]="ownChecked()" (change)="ownChecked.set(!ownChecked()); error.set('')" />
                    <span>I have checked {{ garments().length > 1 ? 'these measurements' : 'my measurements' }} and they are correct.</span>
                  </label>
                }
              </div>
            }

            <div class="card">
              <h2>{{ step(1) }}. Your details and delivery</h2>
              <p class="who">Signed in as <b>{{ customer.profile()?.email }}</b>. Your confirmation is sent there.</p>
              <app-contact-form [value]="contact()" (changed)="contact.set($event); error.set('')" />
            </div>

            <div class="card">
              <h2>{{ step(2) }}. Note for your tailor <small>optional</small></h2>
              <textarea #n name="note" rows="3" maxlength="1000" aria-label="Note for your tailor" placeholder="For example: I prefer my sleeves a little short."
                [value]="note()" (input)="note.set(n.value)"></textarea>
            </div>

            <div class="card">
              <h2>{{ step(3) }}. Payment</h2>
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
              <p class="fine">You confirm everything once more before the order is placed. A placed order is final, so please check your design, measurements and delivery details.</p>
              <p class="fine"><a class="link" routerLink="/bag">Back to your bag</a></p>
            </div>
          </aside>
        </form>

        <!-- Placing an order is final, so the customer reads it back and says yes before it is sent. -->
        @if (confirming()) {
          <div class="ask" role="dialog" aria-modal="true" aria-labelledby="ask-title" (click)="$event.target === $event.currentTarget && !placing() && confirming.set(false)">
            <div class="ask__box">
              <h2 id="ask-title">Place this order?</h2>
              <p class="ask__lede">Please check it once more. <b>Once placed, your order is final</b>: it goes straight to the workshop and cannot be changed or cancelled online.</p>
              <ul class="ask__items">
                @for (item of o.items; track item.id) { <li><span>{{ item.title }}</span><span>{{ money(item.total) }}</span></li> }
              </ul>
              <dl class="ask__facts">
                @if (payBy() === 'cash') {
                  <div><dt>Deliver to</dt><dd>{{ contact().name }}<br />{{ contact().line1 }}@if (contact().line2.trim()) {, {{ contact().line2 }}}<br />{{ contact().city }}, {{ contact().region }} {{ contact().postalCode }}<br />{{ contact().phone }}</dd></div>
                  <div><dt>Payment</dt><dd>Cash on delivery</dd></div>
                } @else {
                  <div><dt>Payment</dt><dd>Card or wallet, on Stripe's secure page</dd></div>
                }
                @if (garments().length) {
                  <div><dt>Measurements</dt><dd>Entered and checked by you</dd></div>
                }
                <div class="ask__total"><dt>Total</dt><dd>{{ money(o.payment.total) }}</dd></div>
              </dl>
              @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
              <div class="ask__go">
                <button type="button" class="btn btn--secondary" [disabled]="placing()" (click)="confirming.set(false)">Go back and check</button>
                <button type="button" class="btn btn--primary" [disabled]="placing()" (click)="confirmed()">
                  @if (placing()) { Placing your order… } @else if (payBy() === 'cash') { Yes, place my order } @else { Yes, continue to payment }
                </button>
              </div>
            </div>
          </div>
        }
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
  host: { '(document:keydown.escape)': '!placing() && confirming.set(false)' },
})
export class Checkout {
  /** Route parameter: the bag (an order not yet placed). */
  readonly id = input.required<string>();

  protected readonly customer = inject(CustomerAuthService);
  private readonly orders = inject(OrderService);
  private readonly router = inject(Router);
  private readonly profiles = inject(MeasurementProfileService);
  private readonly document = inject(DOCUMENT);

  protected readonly order = signal<Order | null>(null);
  protected readonly missing = signal(false);
  protected readonly options = signal<CheckoutOptions>({ card: false, cash: true });
  protected readonly payBy = signal<PayBy>('cash');
  protected readonly contact = signal<ContactDraft>({ ...EMPTY_CONTACT });
  protected readonly note = signal('');
  protected readonly placing = signal(false);
  /** True while the "Place this order?" question is open. */
  protected readonly confirming = signal(false);
  protected readonly error = signal('');
  /** The made-to-order garments in the bag: the things that are measured. Accessories are not. */
  protected readonly garments = computed(() => (this.order()?.items ?? []).filter((i) => !isAccessory(i)));
  protected readonly anyOwn = computed(() => this.garments().some((i) => this.own(i)));
  /** The first garment still without the customer's measurements, height or weight; null when every garment has them. */
  protected readonly unmeasured = computed(() => this.garments().find((i) => !this.own(i)) ?? null);
  protected readonly videoUrl = MEASURE_VIDEO_URL;
  /** The customer has read their measurements and says they are right. */
  protected readonly ownChecked = signal(false);
  /** True once "Place order" has been pressed, so what is still to confirm is pointed out. */
  protected readonly asked = signal(false);
  protected readonly hasSaved = computed(() => (this.profiles.profile()?.values.length ?? 0) > 0);
  /** What still stands between the measurements and the order; null when they are settled. */
  protected readonly measureProblem = computed(() => {
    // Measuring yourself is the only way to be measured, so an order waits until every garment has its measurements.
    if (this.unmeasured()) {
      return 'Please enter your measurements to complete your order.';
    }
    if (!this.ownChecked()) {
      return 'Please read your measurements in step 1 and tick the box to confirm they are correct.';
    }
    return null;
  });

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

  /** A garment carries all it is cut from: the customer's own measurements, and their height and weight. */
  protected own(item: OrderItem): boolean {
    const has = (key: string) => item.options.some((o) => o.key === key);
    return item.measurementMode === 'OWN' && item.measurements.length > 0 && has('height') && has('weight');
  }

  protected length(cm: number, unit: 'IN' | 'CM'): string {
    return unit === 'IN' ? `${fromCm(cm, 'in')} in` : `${fromCm(cm, 'cm')} cm`;
  }

  /** The steps are numbered from 1 whether or not there is anything to measure. */
  protected step(n: number): number {
    return this.garments().length ? n + 1 : n;
  }

  /** The studio that reopens a garment: each kind has its own. */
  protected studio(item: OrderItem): string {
    return STUDIO_PATH[item.garment] ?? '/design/jacket';
  }

  /** Checks the form, then asks the customer to confirm: placing an order is final. Nothing is sent yet. */
  protected place(): void {
    if (!this.order() || this.placing()) {
      return;
    }
    this.error.set('');
    this.asked.set(true);
    const problem = this.measureProblem() ?? (this.payBy() === 'cash' ? contactProblem(this.contact()) : null);
    if (problem) {
      this.error.set(problem);
      if (this.measureProblem()) {
        this.document.getElementById('measure-check')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }
    this.confirming.set(true);
  }

  /** The customer has read the order back and said yes. */
  protected async confirmed(): Promise<void> {
    const order = this.order();
    if (!order || this.placing()) {
      return;
    }
    this.error.set('');
    if (this.payBy() === 'card') {
      return this.payByCard(order);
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
        this.confirming.set(false);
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
      // The measurements may have changed with the order, so they are confirmed afresh.
      this.ownChecked.set(false);
      this.asked.set(false);
      void this.profiles.load();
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
