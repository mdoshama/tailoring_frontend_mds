import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiUrl } from '../http/api';

export type OrderStatus = 'PENDING_PAYMENT' | 'SUBMITTED' | 'CONFIRMED' | 'IN_PRODUCTION' | 'READY' | 'DELIVERED' | 'CANCELLED';
export type PaymentStatus = 'UNPAID' | 'PAID' | 'REFUNDED';
/** CARD: paid in full at checkout through Stripe. CASH: paid in cash on delivery. */
export type PaymentMethod = 'CARD' | 'CASH';
export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = { UNPAID: 'Not paid', PAID: 'Paid', REFUNDED: 'Refunded' };

/** How each step of an order is named to customers and staff. */
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'In your bag',
  SUBMITTED: 'Placed',
  CONFIRMED: 'Confirmed',
  IN_PRODUCTION: 'Being made',
  READY: 'Ready',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

export interface OrderOption { key: string; name: string; value: string; label: string; referenceId: string | null }
export interface OrderMeasurement { code: string; name: string; valueCm: number }
export interface OrderPriceLine { label: string; amount: number }

/** How far one garment has come in the workshop. */
export type WorkStage = 'NOT_STARTED' | 'CUTTING' | 'STITCHING' | 'FINISHING' | 'DONE';

/** An order's garments in the workshop: how many, how many finished, how many nobody is making, and who has the rest. */
export interface WorkProgress { garments: number; done: number; unassigned: number; workerIds: string[] }

export interface OrderItem {
  /** Names the garment when it is changed or taken out of its order. */
  id: string;
  garment: string;
  title: string;
  measurementMode: 'FITTING' | 'OWN';
  measurementUnit: 'IN' | 'CM';
  options: OrderOption[];
  measurements: OrderMeasurement[];
  priceLines: OrderPriceLine[];
  total: number;
  /** Missing from older servers. */
  workStage?: WorkStage;
  /** The worker making it; null until an admin gives it to one. Staff use it; customers are not shown it. */
  workerId?: string | null;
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

/** The money side of an order: the garments, sales tax, delivery and the total to pay. */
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
  /** The rate the sales tax was worked out at, as a percentage; null when a payment provider worked it out. */
  taxRatePercent: number | null;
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
  /** True only while the order is still a bag. A placed order is final: the customer cannot change or cancel it themselves. */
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
  /** Staff only. Missing from older servers. */
  work?: WorkProgress;
}

/**
 * One garment as the browser sends it to the bag. Stock is sent by id only; the server reads names and
 * prices from the catalogue, works out the bill itself and refuses the garment if its price differs
 * from `expectedTotal`, so a customer is never charged a price they did not see.
 * The delivery address and any note are not sent from here: the customer gives them once, at checkout.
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
  /** The customer's height and weight when given: they decide how much cloth a larger or taller size takes. */
  heightCm: number | null;
  weightKg: number | null;
  /** The price of this garment as the customer was shown it. */
  expectedTotal: number;
}

export interface CheckoutOptions {
  card: boolean;
  cash: boolean;
  /** A flat charge on every order; 0 when delivery is free. Missing from older servers. */
  deliveryCharge?: number;
  /** Sales tax as a percentage of the garments; 0 when none is charged. Missing from older servers. */
  taxRatePercent?: number;
}

/** The studio that opens each garment, to design it or to change it in an order. */
export const STUDIO_PATH: Record<string, string> = {
  JACKET: '/design/jacket', SHIRT: '/design/shirt', TROUSER: '/design/trouser', WAISTCOAT: '/design/waistcoat', SUIT: '/design/suit', THREE_PIECE: '/design/three-piece',
};

/** An accessory is a line of an order like a garment, but it is bought ready-made: nothing to design, draw or measure. */
export function isAccessory(item: Pick<OrderItem, 'garment'>): boolean {
  return item.garment === 'ACCESSORY';
}

/** "7.75%" for a tax rate, with no trailing zeros. */
export function percent(rate: number): string {
  return `${Number(rate.toFixed(3))}%`;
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

  /** How many garments are in the bag, for the header. Kept up to date by every call here that changes the bag. */
  readonly bagCount = signal(0);

  /** The customer's bag: the garments saved and not yet placed. Null when it is empty. */
  async bag(): Promise<Order | null> {
    return this.seen((await firstValueFrom(this.http.get<Order | null>(apiUrl('/me/orders/bag')))) ?? null);
  }

  /** Notes how full the bag is. An order already placed is not the bag and changes nothing. */
  private seen<T extends Order | null>(order: T): T {
    if (order === null || order.status === 'PENDING_PAYMENT') {
      this.bagCount.set(order?.items.length ?? 0);
    }
    return order;
  }

  /** Reads the bag for the header only; a visitor who is not signed in simply has none. */
  async refreshBagCount(): Promise<void> {
    try {
      await this.bag();
    } catch {
      this.bagCount.set(0);
    }
  }

  /** Adds a ready-made accessory to the bag. The server reads its name and price from the catalogue. */
  async addAccessory(accessoryId: string, quantity: number): Promise<Order> {
    return this.seen(await firstValueFrom(this.http.post<Order>(apiUrl('/me/orders/bag/accessories'), { accessoryId, quantity })));
  }

  /** Adds a garment to the bag (the server prices it again) and returns the whole bag. */
  async addToBag(body: OrderRequest): Promise<Order> {
    return this.seen(await firstValueFrom(this.http.post<Order>(apiUrl('/me/orders/bag/items'), body)));
  }

  /** Replaces one garment of an order with a new design of it. */
  async changeItem(orderId: string, itemId: string, body: OrderRequest): Promise<Order> {
    return this.seen(await firstValueFrom(this.http.put<Order>(apiUrl(`/me/orders/${encodeURIComponent(orderId)}/items/${encodeURIComponent(itemId)}`), body)));
  }

  /** Takes a garment out. Null when it was the bag's last garment and the bag is gone. */
  async removeItem(orderId: string, itemId: string): Promise<Order | null> {
    return this.seen((await firstValueFrom(this.http.delete<Order | null>(apiUrl(`/me/orders/${encodeURIComponent(orderId)}/items/${encodeURIComponent(itemId)}`)))) ?? null);
  }

  /** New delivery details for an order already placed. The server refuses it now that a placed order is final. */
  changeContact(orderId: string, contact: CashContact): Promise<Order> {
    return firstValueFrom(this.http.put<Order>(apiUrl(`/me/orders/${encodeURIComponent(orderId)}/contact`), contact));
  }

  /**
   * Opens the payment page for an unpaid order and returns its address. The customer pays on Stripe's
   * own page: card details never pass through this site.
   */
  checkout(id: string): Promise<{ url: string }> {
    return firstValueFrom(this.http.post<{ url: string }>(apiUrl(`/me/orders/${encodeURIComponent(id)}/checkout`), {}));
  }

  /** Which ways of paying the shop offers right now, and what it adds for delivery and sales tax. */
  checkoutOptions(): Promise<CheckoutOptions> {
    return firstValueFrom(this.http.get<CheckoutOptions>(apiUrl('/public/checkout-options')));
  }

  /**
   * Finishes checkout with cash on delivery: the whole bag goes to the tailor as one order, to be paid for when it
   * arrives. `expectedTotal` is the total shown to the customer; the server refuses if its own figure differs.
   */
  async placeWithCash(id: string, contact: CashContact, note: string, expectedTotal: number): Promise<Order> {
    const order = await firstValueFrom(this.http.post<Order>(apiUrl(`/me/orders/${encodeURIComponent(id)}/place-cash`), { contact, note: note.trim() || null, expectedTotal }));
    // The bag has become an order: an older saved design, if there is one, is the bag now.
    void this.refreshBagCount();
    return order;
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
