import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ORDER_STATUS_LABEL, OrderService, OrderSummary, paymentLabel } from '../../core/api/order.service';
import { CustomerAuthService } from '../../core/auth/customer-auth.service';
import { usd } from '../../core/config/money';
import { ApiProblem } from '../../core/http/api';

/** My account: the customer's orders and details. */
@Component({
  selector: 'app-account',
  imports: [RouterLink, DatePipe],
  template: `
    <section class="sheet sheet--wide">
      <p class="eyebrow">My account</p>
      <h1>{{ auth.profile()?.fullName ? 'Hello, ' + first() + '.' : 'Welcome.' }}</h1>
      <p class="lede">Signed in as <b>{{ auth.profile()?.email }}</b></p>

      <div class="cards">
        <div class="card">
          <h2>Your orders</h2>
          <p>Every order you place is kept here, with its design, measurements and progress.</p>
          @if (orders(); as list) {
            @if (list.length) {
              <ul class="orders">
                @for (o of list; track o.id) {
                  <li>
                    <a [routerLink]="['/account/orders', o.id]">
                      <span class="orders__title">{{ o.title }}</span>
                      <span class="orders__total">{{ money(o.total) }}</span>
                      <span class="orders__meta">{{ o.orderNumber }} · {{ o.placedAt | date: 'mediumDate' }}@if (o.status !== 'PENDING_PAYMENT') { · {{ pay(o) }} }</span>
                      <span class="orders__meta" [class.orders__due]="o.status === 'PENDING_PAYMENT'">{{ o.status === 'PENDING_PAYMENT' ? 'In your bag: check out ›' : statusLabel[o.status] }}</span>
                    </a>
                  </li>
                }
              </ul>
            } @else {
              <p>You have not ordered yet. Design a suit, a jacket, a shirt or any other garment and it will appear here.</p>
              <a class="btn btn--primary" routerLink="/design/jacket">Design a jacket</a>
            }
          } @else if (ordersFailed()) {
            <p>We could not load your orders just now. Please refresh the page.</p>
          } @else {
            <p>Loading your orders…</p>
          }
        </div>

        <div class="card">
          <h2>Your details</h2>
          <p>Your tailor uses these to reach you about fittings and orders.</p>
          <form (submit)="save($event, name.value, phone.value)" novalidate>
            <label>Full name
              <input #name type="text" name="name" autocomplete="name" maxlength="120" [value]="auth.profile()?.fullName ?? ''" />
            </label>
            <label>Phone
              <input #phone type="tel" name="phone" autocomplete="tel" inputmode="tel" maxlength="32" [value]="auth.profile()?.phone ?? ''" />
            </label>
            @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
            @if (saved()) { <p class="ok" role="status">Saved.</p> }
            <div class="row"><button class="btn btn--primary" type="submit" [disabled]="busy()">{{ busy() ? 'Saving…' : 'Save' }}</button></div>
          </form>
        </div>

        <div class="card">
          <h2>Design a garment</h2>
          <p>Choose your cloth and every detail, and see it as you go.</p>
          <a class="btn btn--secondary" routerLink="/design/suit">Open the suit studio</a>
          <a class="btn btn--secondary" routerLink="/design/three-piece">Open the three-piece studio</a>
          <a class="btn btn--secondary" routerLink="/design/jacket">Open the jacket studio</a>
          <a class="btn btn--secondary" routerLink="/design/shirt">Open the shirt studio</a>
          <a class="btn btn--secondary" routerLink="/design/trouser">Open the trouser studio</a>
          <a class="btn btn--secondary" routerLink="/design/waistcoat">Open the waistcoat studio</a>
        </div>
      </div>

      <p class="fine"><button class="link" type="button" (click)="signOut()">Sign out</button></p>
    </section>
  `,
  styleUrls: ['./account.scss', './orders.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Account {
  protected readonly auth = inject(CustomerAuthService);
  private readonly router = inject(Router);

  protected readonly busy = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal('');
  /** Null while loading. */
  protected readonly orders = signal<OrderSummary[] | null>(null);
  protected readonly ordersFailed = signal(false);
  protected readonly statusLabel = ORDER_STATUS_LABEL;

  constructor() {
    inject(OrderService).list().then((list) => this.orders.set(list)).catch(() => this.ordersFailed.set(true));
  }

  protected money(value: number): string {
    return usd(value);
  }

  protected pay(o: OrderSummary): string {
    return paymentLabel(o.paymentStatus, o.paymentMethod);
  }

  protected first(): string {
    return (this.auth.profile()?.fullName ?? '').trim().split(/\s+/)[0] ?? '';
  }

  protected async save(event: Event, fullName: string, phone: string): Promise<void> {
    event.preventDefault();
    this.busy.set(true);
    this.saved.set(false);
    this.error.set('');
    try {
      await this.auth.update(fullName.trim(), phone.trim());
      this.saved.set(true);
    } catch (e) {
      const p = e as Partial<ApiProblem> | null;
      if (p?.status === 401) {
        await this.router.navigate(['/sign-in'], { queryParams: { next: '/account' } });
        return;
      }
      this.error.set(p?.errors?.['phone'] ?? p?.errors?.['fullName'] ?? 'We could not save that. Please try again.');
    } finally {
      this.busy.set(false);
    }
  }

  protected async signOut(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl('/');
  }
}
