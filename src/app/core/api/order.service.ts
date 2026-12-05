import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiUrl } from '../http/api';

export type OrderStatus = 'PENDING_PAYMENT' | 'SUBMITTED' | 'CONFIRMED' | 'IN_PRODUCTION' | 'READY' | 'DELIVERED' | 'CANCELLED';
export type PaymentStatus = 'UNPAID' | 'PAID' | 'REFUNDED';
/** CARD: paid in full at checkout through Stripe. CASH: paid in cash on delivery. */
export type PaymentMethod = 'CARD' | 'CASH';
export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = { UNPAID: 'Not paid', PAID: 'Paid', REFUNDED: 'Refunded' };

/** How each step of an order is named to customers and staff. */
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'Not placed yet',
  SUBMITTED: 'Awaiting your tailor',
  CONFIRMED: 'Confirmed',
  IN_PRODUCTION: 'Being made',
  READY: 'Ready',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

export interface OrderOption { key: string; name: string; value: string; label: string; referenceId: string | null }
export interface OrderMeasurement { code: string; name: string; valueCm: number }
export interface OrderPriceLine { label: string; amount: number }

export interface OrderItem {
  garment: string;
  title: string;
  measurementMode: 'FITTING' | 'OWN';
  measurementUnit: 'IN' | 'CM';
  options: OrderOption[];
  measurements: OrderMeasurement[];
  priceLines: OrderPriceLine[];
  total: number;
}

/** Phone and delivery address are given on the payment page, so they are empty until the order is paid. */
export interface OrderContact {
  name: string;
  email?: string;
  phone: string | null;
  line1: string | null;
  line2: string | null;
  city: string | null;
  region: string | null;
  postalCode: string | null;
  country: string | null;
}

/** Who to deliver to and how to reach them, for an order paid in cash. */
export interface CashContact {
  name: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  region: string;
  postalCode: string;
  country: string;
}

/** What to call the payment state of an order, in a few words. */
export function paymentLabel(status: PaymentStatus, method: PaymentMethod | null): string {
  if (status === 'UNPAID' && method === 'CASH') {
    return 'Cash on delivery';
  }
  return status === 'PAID' && method === 'CASH' ? 'Paid in cash' : PAYMENT_STATUS_LABEL[status];
}

/** The money side of an order. Tax, delivery and discount are zero until it is paid. */
export interface OrderPayment {
  status: PaymentStatus;
  /** Null until the customer has chosen how to pay. */
  method: PaymentMethod | null;
  subtotal: number;
  tax: number;
  shipping: number;
  discount: number;
  total: number;
  paidAt: string | null;
  /** Staff only. */
  stripePaymentIntent: string | null;
  /** Staff only: this person may return the customer's money. */
  refundable: boolean;
  /** Staff only: a cash order whose cash this person may record as received. */
  cashReceivable: boolean;
}

export interface Order {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  currency: string;
  total: number;
  placedAt: string;
  updatedAt: string;
  /** True until money has been taken or the tailor has confirmed it: the customer may still change or cancel it themselves. */
  editable: boolean;
  contact: OrderContact;
  note: string | null;
  payment: OrderPayment;
  /** Staff only: who has the order, what may be done next, and its history. Customers never receive it. */
  desk: OrderDesk | null;
  items: OrderItem[];
}

export interface StaffRef { id: string; name: string }

export interface OrderEvent {
  kind: 'PLACED' | 'CUSTOMER_CHANGED' | 'STATUS' | 'ASSIGNED' | 'PAYMENT' | 'NOTE';
  actorName: string;
  byStaff: boolean;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus | null;
  message: string | null;
  at: string;
}

export interface OrderDesk {
  assignee: StaffRef | null;
  /** The steps this staff member may move the order to. */
  nextStatuses: OrderStatus[];
  mayAssignOthers: boolean;
  mayTake: boolean;
  events: OrderEvent[];
}

export interface OrderSummary {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  currency: string;
  total: number;
  placedAt: string;
  title: string;
  customerName: string;
  customerEmail: string;
  /** Staff only. */
  assigneeName: string | null;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod | null;
}

/**
 * What the browser sends to save an order before paying. Stock is sent by id only; the server reads
 * names and prices from the catalogue, works out the bill itself and refuses the order if the total
 * differs from `expectedTotal`, so a customer is never charged a price they did not see.
 * The delivery address is not sent from here: the customer gives it once, on the payment page.
 */
export interface OrderRequest {
  garment: 'JACKET' | 'SHIRT' | 'TROUSER' | 'WAISTCOAT' | 'SUIT' | 'THREE_PIECE';
  /** A shirt or a pair of trousers has no canvas to choose: it is always STANDARD. */
  construction: 'FULL_CANVAS' | 'HALF_CANVAS' | 'FUSED' | 'STANDARD';
  fabricId: string;
  liningId: string | null;
  buttonId: string | null;
  /** Any colour the customer chose for the piping, as "#rrggbb"; null for piping cut from the lining. */
  pipingColour: string | null;
  /** Any colour, as "#rrggbb"; null for thread matched to the cloth. */
  buttonholeThreadColour: string | null;
  /** Any colour, as "#rrggbb"; null when there is no monogram. */
  monogramThreadColour: string | null;
  monogram: string;
  /** How many alike. Shirts and trousers only; a jacket is always one. */
  quantity?: number;
  options: { key: string; name: string; value: string; label: string }[];
  measurementMode: 'FITTING' | 'OWN';
  measurementUnit: 'IN' | 'CM';
  measurements: { code: string; valueCm: number }[];
  note: string;
  expectedTotal: number;
}

/** The signed-in customer's own orders. */
@Injectable({ providedIn: 'root' })
export class OrderService {
  private readonly http = inject(HttpClient);

  list(): Promise<OrderSummary[]> {
    return firstValueFrom(this.http.get<OrderSummary[]>(apiUrl('/me/orders')));
  }

  get(id: string): Promise<Order> {
    return firstValueFrom(this.http.get<Order>(apiUrl(`/me/orders/${encodeURIComponent(id)}`)));
  }

  place(body: OrderRequest): Promise<Order> {
    return firstValueFrom(this.http.post<Order>(apiUrl('/me/orders'), body));
  }

  change(id: string, body: OrderRequest): Promise<Order> {
    return firstValueFrom(this.http.put<Order>(apiUrl(`/me/orders/${encodeURIComponent(id)}`), body));
  }

  /**
   * Opens the payment page for an unpaid order and returns its address. The customer pays on Stripe's
   * own page: card details never pass through this site.
   */
  checkout(id: string): Promise<{ url: string }> {
    return firstValueFrom(this.http.post<{ url: string }>(apiUrl(`/me/orders/${encodeURIComponent(id)}/checkout`), {}));
  }

  /** Which ways of paying the shop offers right now. */
  checkoutOptions(): Promise<{ card: boolean; cash: boolean }> {
    return firstValueFrom(this.http.get<{ card: boolean; cash: boolean }>(apiUrl('/public/checkout-options')));
  }

  /** Finishes checkout with cash on delivery: the order goes to the tailor, to be paid for when it arrives. */
  placeWithCash(id: string, contact: CashContact): Promise<Order> {
    return firstValueFrom(this.http.post<Order>(apiUrl(`/me/orders/${encodeURIComponent(id)}/place-cash`), { contact }));
  }

  /** Asks the server to check with Stripe whether the order has been paid (used on return from the payment page). */
  refreshPayment(id: string): Promise<Order> {
    return firstValueFrom(this.http.post<Order>(apiUrl(`/me/orders/${encodeURIComponent(id)}/payment/refresh`), {}));
  }

  cancel(id: string): Promise<Order> {
    return firstValueFrom(this.http.post<Order>(apiUrl(`/me/orders/${encodeURIComponent(id)}/cancel`), {}));
  }
}

/**
 * Sends the browser to the payment page. Only Stripe's own checkout address (or a page of this site)
 * is ever followed, so a wrong or tampered reply cannot send a customer somewhere else to "pay".
 */
export function goToPayment(url: string): boolean {
  const safe = url.startsWith('https://checkout.stripe.com/') || (url.startsWith(`${location.origin}/`));
  if (safe) {
    location.assign(url);
  }
  return safe;
}
