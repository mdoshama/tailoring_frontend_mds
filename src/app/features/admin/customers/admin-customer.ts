import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CustomerRecord, initials } from '../../../core/api/customer-record';
import { ORDER_STATUS_LABEL, OrderSummary, paymentLabel } from '../../../core/api/order.service';
import { usd } from '../../../core/config/money';
import { AddressList, MeasurementProfileView, MeasurementSets } from '../../../shared/customer-record/record-panels';
import { AdminDesk } from '../admin-desk.service';

/**
 * One customer's record, for admins: who they are and how to reach them, what they have ordered and how much,
 * every order (each opens on the order desk), their measurement profile and what they gave with each order, and where
 * their orders were delivered. It is read from the account and the orders, so there is nothing to keep up to date.
 */
@Component({
  selector: 'app-admin-customer',
  imports: [RouterLink, DatePipe, MeasurementSets, MeasurementProfileView, AddressList],
  template: `
    <p class="pg__crumb"><a routerLink="/admin/customers">‹ Customers</a></p>
    @if (record(); as r) {
      <header class="rec__head">
        <span class="rec__av" aria-hidden="true">{{ short() }}</span>
        <div class="rec__who">
          <h1>{{ r.fullName || 'No name yet' }} @if (!r.enabled) { <span class="badge rounded-pill pill" data-off>Account off</span> }</h1>
          <p>
            Customer since {{ r.joinedAt | date: 'd MMMM y' }} ·
            {{ r.lastLoginAt ? 'last signed in ' + (r.lastLoginAt | date: 'd MMM y') : 'has not signed in since' }}
          </p>
        </div>
        <div class="rec__do">
          <a class="btn btn-light border" [href]="'mailto:' + r.email">Email</a>
          @if (r.phone) { <a class="btn btn-light border" [href]="'tel:' + r.phone">Call</a> }
        </div>
      </header>

      <div class="tiles">
        <div class="tile"><span class="tile__n">{{ r.figures.orders }}</span><span class="tile__l">{{ r.figures.orders === 1 ? 'Order placed' : 'Orders placed' }}</span></div>
        <div class="tile"><span class="tile__n">{{ r.figures.openOrders }}</span><span class="tile__l">In progress</span></div>
        <div class="tile"><span class="tile__n">{{ money(r.figures.orderedValue) }}</span><span class="tile__l">Ordered in all</span></div>
        <div class="tile"><span class="tile__n">{{ r.figures.orders ? money(average()) : '—' }}</span><span class="tile__l">Average order</span></div>
      </div>

      <div class="rec__grid">
        <div class="rec__main">
          <section class="card card-body">
            <h2 class="card-title">Orders</h2>
            @if (r.orders.length) {
              <div class="card table-responsive">
                <table class="table table-hover align-middle mb-0">
                  <thead><tr><th>Order</th><th>Garment</th><th>Step</th><th>Payment</th><th>Date</th><th class="num">Total</th></tr></thead>
                  <tbody>
                    @for (o of r.orders; track o.id) {
                      <tr>
                        <td><a class="no" [routerLink]="['/admin/orders', o.id]">{{ o.orderNumber }}</a></td>
                        <td>{{ o.title }}</td>
                        <td><span class="badge rounded-pill pill" [attr.data-status]="o.status">{{ label[o.status] }}</span></td>
                        <td>@if (o.status === 'PENDING_PAYMENT') { <span class="text-body-secondary">—</span> } @else { <span class="badge rounded-pill pill" [attr.data-pay]="o.paymentStatus">{{ pay(o) }}</span> }</td>
                        <td class="text-body-secondary">{{ o.placedAt | date: 'd MMM y' }}</td>
                        <td class="num">{{ money(o.total) }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            } @else {
              <p class="text-body-secondary">This customer has an account but has not designed or ordered anything yet.</p>
            }
          </section>

          <section class="rec__panel">
            <h2 class="rec__sec">Measurement profile</h2>
            <app-measurement-profile-view [profile]="r.profile">
              This customer has not saved a measurement profile yet. It fills in as they give measurements with a garment, or when they save one in their account.
            </app-measurement-profile-view>
          </section>

          @if (r.measurements.length) {
            <section class="rec__panel">
              <h2 class="rec__sec">Given with orders</h2>
              <app-measurement-sets [sets]="r.measurements" orderBase="/admin/orders" />
            </section>
          }
        </div>

        <aside class="rec__side">
          <section class="card card-body">
            <h2 class="card-title">Contact</h2>
            <dl class="dl">
              <div><dt>Email</dt><dd>{{ r.email }}</dd></div>
              <div><dt>Phone</dt><dd>{{ r.phone || 'Not given' }}</dd></div>
              <div><dt>First order</dt><dd>{{ r.figures.firstOrderAt ? (r.figures.firstOrderAt | date: 'd MMM y') : 'None yet' }}</dd></div>
              <div><dt>Last order</dt><dd>{{ r.figures.lastOrderAt ? (r.figures.lastOrderAt | date: 'd MMM y') : 'None yet' }}</dd></div>
              <div><dt>In the bag</dt><dd>{{ r.figures.bagWaiting ? 'A design is waiting' : 'Nothing' }}</dd></div>
            </dl>
          </section>
          <section class="rec__panel">
            <h2 class="rec__sec">Delivery addresses</h2>
            <app-address-list [addresses]="r.addresses">No delivery address yet.</app-address-list>
          </section>
        </aside>
      </div>
    } @else if (failed()) {
      <p class="empty card card-body">This customer could not be loaded. They may no longer exist, or the server may need restarting on its latest version.</p>
    } @else {
      <p class="empty card card-body">Loading the customer…</p>
    }
  `,
  styleUrls: ['../admin-ui.scss', '../orders/admin-orders.scss', './admin-customers.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminCustomer {
  /** Route parameter. */
  readonly id = input.required<string>();

  private readonly desk = inject(AdminDesk);

  protected readonly record = signal<CustomerRecord | null>(null);
  protected readonly failed = signal(false);
  protected readonly label = ORDER_STATUS_LABEL;
  protected readonly short = computed(() => initials(this.record()?.fullName, this.record()?.email ?? ''));
  protected readonly average = computed(() => {
    const f = this.record()?.figures;
    return f && f.orders ? Math.round((f.orderedValue / f.orders) * 100) / 100 : 0;
  });

  constructor() {
    effect(() => {
      const id = this.id();
      this.record.set(null);
      this.failed.set(false);
      this.desk.customer(id).then((r) => this.record.set(r)).catch(() => this.failed.set(true));
    });
  }

  protected money(value: number): string {
    return usd(value);
  }

  protected pay(o: OrderSummary): string {
    return paymentLabel(o.paymentStatus, o.paymentMethod);
  }
}
