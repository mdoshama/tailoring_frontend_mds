import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ORDER_STATUS_LABEL, Order, OrderService, OrderStatus } from '../../core/api/order.service';
import { usd } from '../../core/config/money';
import { ApiProblem } from '../../core/http/api';
import { fromCm } from '../design/measure/measurements';
import { OrderPicture } from '../../shared/order-picture/order-picture';

/** The steps a paid order moves through. */
const PATH: readonly OrderStatus[] = ['SUBMITTED', 'CONFIRMED', 'IN_PRODUCTION', 'READY', 'DELIVERED'];
/** How often, and how many times, to ask again while a payment is still being confirmed. */
const RECHECK_MS = 2500;
const RECHECKS = 6;

/**
 * One of the customer's orders: whether it is paid, where it is, and what was ordered.
 * Until money has been taken or the tailor has confirmed it, the customer can change or cancel it here.
 */
/** The studio that opens each garment, to change an order. */
const STUDIOS: Record<string, string> = {
  JACKET: '/design/jacket', SHIRT: '/design/shirt', TROUSER: '/design/trouser', WAISTCOAT: '/design/waistcoat', SUIT: '/design/suit', THREE_PIECE: '/design/three-piece',
};

@Component({
  selector: 'app-order-detail',
  imports: [RouterLink, DatePipe, OrderPicture],
  templateUrl: './order-detail.html',
  styleUrls: ['./account.scss', './orders.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderDetail {
  /** Route parameter. */
  readonly id = input.required<string>();
  /** ?paid=1: the customer has just come back from the payment page. */
  readonly paid = input<string>();
  /** ?payment=cancelled|unavailable: they left the payment page, or it could not be opened. */
  readonly payment = input<string>();
  /** ?placed=cash|changed: the order was just placed to be paid in cash, or just changed. */
  readonly placed = input<string>();

  private readonly orders = inject(OrderService);
  private readonly router = inject(Router);

  protected readonly order = signal<Order | null>(null);
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly confirming = signal(false);
  /** True while the page waits for the payment to be confirmed after coming back from Stripe. */
  protected readonly checking = signal(false);
  protected readonly label = ORDER_STATUS_LABEL;
  protected readonly path = PATH;
  protected readonly reached = computed(() => PATH.indexOf(this.order()?.status ?? 'SUBMITTED'));
  protected readonly unpaid = computed(() => this.order()?.status === 'PENDING_PAYMENT');
  /** The studio that can reopen this order: each garment has its own. */
  protected readonly studio = computed(() => {
    const garment = this.order()?.items[0]?.garment ?? 'JACKET';
    return STUDIOS[garment] ?? '/design/jacket';
  });

  constructor() {
    effect(() => void this.load(this.id(), this.paid() === '1'));
  }

  protected money(value: number): string {
    return usd(value);
  }

  protected length(cm: number, unit: 'IN' | 'CM'): string {
    return unit === 'IN' ? `${fromCm(cm, 'in')} in` : `${fromCm(cm, 'cm')} cm`;
  }

  protected async cancel(): Promise<void> {
    const o = this.order();
    if (!o) {
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      this.order.set(await this.orders.cancel(o.id));
      this.confirming.set(false);
    } catch (e) {
      this.error.set((e as Partial<ApiProblem> | null)?.detail ?? 'We could not cancel the order. Please try again.');
    } finally {
      this.busy.set(false);
    }
  }

  /**
   * Loads the order. Coming back from the payment page, the server is asked to check with Stripe,
   * and asked again a few times, because a payment can take a moment to be confirmed.
   */
  private async load(id: string, justPaid: boolean): Promise<void> {
    try {
      let order = justPaid ? await this.orders.refreshPayment(id) : await this.orders.get(id);
      this.order.set(order);
      if (justPaid) {
        this.checking.set(order.status === 'PENDING_PAYMENT');
        for (let i = 0; i < RECHECKS && order.status === 'PENDING_PAYMENT' && this.id() === id; i++) {
          await new Promise((resolve) => setTimeout(resolve, RECHECK_MS));
          order = await this.orders.refreshPayment(id);
          this.order.set(order);
        }
        this.checking.set(false);
      }
    } catch (e) {
      this.checking.set(false);
      if ((e as Partial<ApiProblem> | null)?.status === 401) {
        await this.router.navigate(['/sign-in'], { queryParams: { next: `/account/orders/${id}` } });
        return;
      }
      if (!this.order()) {
        this.error.set('We could not find that order in your account.');
      }
    }
  }
}
