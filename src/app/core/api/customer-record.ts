import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiUrl } from '../http/api';
import { OrderContact, OrderMeasurement, OrderStatus, OrderSummary } from './order.service';

/** A customer's figures. A design still in the bag is not an order, and a cancelled order is not counted. */
export interface RecordFigures {
  orders: number;
  /** Placed and not yet delivered. */
  openOrders: number;
  orderedValue: number;
  firstOrderAt: string | null;
  lastOrderAt: string | null;
  /** A design is waiting in the bag. */
  bagWaiting: boolean;
}

/** The measurements a customer gave for one garment, the last time they ordered it with their own measurements. */
export interface MeasurementSet {
  garment: string;
  garmentTitle: string;
  unit: 'IN' | 'CM';
  orderId: string;
  orderNumber: string;
  givenAt: string;
  height: string | null;
  weight: string | null;
  measurements: OrderMeasurement[];
}

/**
 * Everything the shop knows about one customer, read from their account and their orders: the figures,
 * every order (newest first, the bag included), their latest measurements for each garment, and where
 * their orders were delivered. The customer sees their own; admins see any customer's.
 */
export interface CustomerRecord {
  id: string;
  email: string;
  fullName: string | null;
  phone: string | null;
  enabled: boolean;
  joinedAt: string | null;
  lastLoginAt: string | null;
  figures: RecordFigures;
  orders: OrderSummary[];
  measurements: MeasurementSet[];
  addresses: OrderContact[];
  /** The customer's measurement profile. Missing from a server that does not have profiles yet. */
  profile?: RecordProfile | null;
}

/** The measurement profile as it travels with a record. The same shape as the studio's own (design/measure/measurement-profile). */
export interface RecordProfile {
  unit: 'IN' | 'CM' | null;
  heightCm: number | null;
  weightKg: number | null;
  updatedAt: string | null;
  values: { code: string; valueCm: number }[];
}

const NOT_COUNTED: readonly OrderStatus[] = ['PENDING_PAYMENT', 'CANCELLED'];

/** The same figures the server works out, from a list of orders. Used when only the order list is to hand. */
export function figuresOf(orders: readonly Pick<OrderSummary, 'status' | 'total' | 'placedAt'>[]): RecordFigures {
  const counted = orders.filter((o) => !NOT_COUNTED.includes(o.status));
  const dates = counted.map((o) => o.placedAt).sort();
  return {
    orders: counted.length,
    openOrders: counted.filter((o) => o.status !== 'DELIVERED').length,
    orderedValue: Math.round(counted.reduce((sum, o) => sum + Math.round(o.total * 100), 0)) / 100,
    firstOrderAt: dates[0] ?? null,
    lastOrderAt: dates.at(-1) ?? null,
    bagWaiting: orders.some((o) => o.status === 'PENDING_PAYMENT'),
  };
}

/** "NS" for "Namberdar Singh"; the first letter of the email when there is no name. */
export function initials(name: string | null | undefined, email: string): string {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
  const letters = words.length ? [words[0], words.length > 1 ? words[words.length - 1] : ''].map((w) => w.charAt(0)) : [email.charAt(0)];
  return letters.join('').toUpperCase();
}

@Injectable({ providedIn: 'root' })
export class CustomerRecordService {
  private readonly http = inject(HttpClient);

  /** The signed-in customer's own record. */
  own(): Promise<CustomerRecord> {
    return firstValueFrom(this.http.get<CustomerRecord>(apiUrl('/me/record')));
  }
}
