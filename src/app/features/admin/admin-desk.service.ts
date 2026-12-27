import { Worker, WorkerLoad } from './workshop';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Order, OrderContact, OrderPayment, OrderStatus, OrderSummary, PaymentStatus, WorkStage } from '../../core/api/order.service';
import { CustomerRecord, RecordFigures } from '../../core/api/customer-record';
import { apiUrl } from '../../core/http/api';
import { StaffRole } from './admin-auth.service';

/**
 * An order as the desk receives it. For a tailor the server leaves out who the customer is, the payment
 * and every price, so those parts are null. The pages show what arrives; they never hide data themselves.
 */
export type DeskOrder = Omit<Order, 'total' | 'contact' | 'payment'> & {
  total: number | null;
  contact: OrderContact | null;
  payment: OrderPayment | null;
};

/** A line of the order list. A tailor gets no customer, total or payment. */
export type DeskOrderSummary = Omit<OrderSummary, 'total' | 'customerName' | 'customerEmail' | 'paymentStatus'> & {
  total: number | null;
  customerName: string | null;
  customerEmail: string | null;
  paymentStatus: PaymentStatus | null;
};

export interface OrderPage { items: DeskOrderSummary[]; total: number; page: number; size: number }

export interface OrderFilter {
  status?: OrderStatus | '';
  /** A worker's id, "none" for orders with a garment nobody is making, or empty for every order. */
  worker?: string;
  q?: string;
  page?: number;
}

export interface Dashboard {
  counts: { status: OrderStatus; count: number }[];
  placedThisWeek: number;
  /** Value of orders not yet delivered. Admins only; null for everyone else. */
  openValue: number | null;
  /** Garments in the orders being made that nobody is making yet. */
  garmentsToAssign: number;
  /** Garments with a worker that are not finished. */
  garmentsInWork: number;
  workers: WorkerLoad[];
  /** Orders with a garment waiting for a worker, oldest first. */
  toAssign: DeskOrderSummary[];
  /** The orders longest in the workshop. */
  making: DeskOrderSummary[];
  recent: DeskOrderSummary[];
}

export interface StaffMember {
  id: string;
  email: string;
  displayName: string;
  role: StaffRole;
  enabled: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

/** One line of the customer list. Admins only. */
export interface CustomerRow {
  id: string;
  email: string;
  fullName: string | null;
  phone: string | null;
  enabled: boolean;
  joinedAt: string;
  lastLoginAt: string | null;
  figures: RecordFigures;
}

export interface CustomerPage { items: CustomerRow[]; total: number; page: number; size: number }

/** Staff-side calls for the order desk, the home page, the customers and the team. The server checks the role on every one. */
@Injectable({ providedIn: 'root' })
export class AdminDesk {
  private readonly http = inject(HttpClient);

  dashboard(): Promise<Dashboard> {
    return firstValueFrom(this.http.get<Dashboard>(apiUrl('/admin/dashboard')));
  }

  orders(filter: OrderFilter): Promise<OrderPage> {
    const params: Record<string, string> = { page: String(filter.page ?? 0), size: '25' };
    if (filter.status) params['status'] = filter.status;
    if (filter.worker) params['worker'] = filter.worker;
    if (filter.q?.trim()) params['q'] = filter.q.trim();
    return firstValueFrom(this.http.get<OrderPage>(apiUrl('/admin/orders'), { params }));
  }

  order(id: string): Promise<DeskOrder> {
    return firstValueFrom(this.http.get<DeskOrder>(this.orderUrl(id)));
  }

  setStatus(id: string, status: OrderStatus, note: string): Promise<DeskOrder> {
    return firstValueFrom(this.http.put<DeskOrder>(this.orderUrl(id, '/status'), { status, note: note.trim() }));
  }

  addNote(id: string, message: string): Promise<DeskOrder> {
    return firstValueFrom(this.http.post<DeskOrder>(this.orderUrl(id, '/notes'), { message: message.trim() }));
  }

  // ---------- the workshop: workers, who makes each garment, how far it has come ----------

  workers(): Promise<Worker[]> {
    return firstValueFrom(this.http.get<Worker[]>(apiUrl('/admin/orders/workers')));
  }

  /** Admins only. */
  addWorker(name: string): Promise<Worker> {
    return firstValueFrom(this.http.post<Worker>(apiUrl('/admin/orders/workers'), { name: name.trim() }));
  }

  /** Admins only. */
  changeWorker(id: string, name: string, active: boolean): Promise<Worker> {
    return firstValueFrom(this.http.put<Worker>(apiUrl(`/admin/orders/workers/${encodeURIComponent(id)}`), { name: name.trim(), active }));
  }

  /** Gives one garment of an order to a worker, or to nobody. Admins only. */
  give(orderId: string, itemId: string, workerId: string | null): Promise<DeskOrder> {
    return firstValueFrom(this.http.put<DeskOrder>(this.orderUrl(orderId, `/items/${encodeURIComponent(itemId)}/worker`), { workerId }));
  }

  /** Records how far one garment has come. When the last one is done the order becomes ready. */
  setStage(orderId: string, itemId: string, stage: WorkStage): Promise<DeskOrder> {
    return firstValueFrom(this.http.put<DeskOrder>(this.orderUrl(orderId, `/items/${encodeURIComponent(itemId)}/stage`), { stage }));
  }

  /** Returns the whole payment to the customer. Admins only. */
  refund(id: string): Promise<DeskOrder> {
    return firstValueFrom(this.http.post<DeskOrder>(this.orderUrl(id, '/refund'), {}));
  }

  /** Records that the customer handed over the cash for a cash order. Admins only. */
  cashReceived(id: string): Promise<DeskOrder> {
    return firstValueFrom(this.http.post<DeskOrder>(this.orderUrl(id, '/cash-received'), {}));
  }

  /** The shop's customers, newest account first, with a search over email, name and phone. Admins only. */
  customers(q: string, page: number): Promise<CustomerPage> {
    const params: Record<string, string> = { page: String(page), size: '25' };
    if (q.trim()) params['q'] = q.trim();
    return firstValueFrom(this.http.get<CustomerPage>(apiUrl('/admin/customers'), { params }));
  }

  /** One customer's record: figures, orders, measurements and addresses. Admins only. */
  customer(id: string): Promise<CustomerRecord> {
    return firstValueFrom(this.http.get<CustomerRecord>(apiUrl(`/admin/customers/${encodeURIComponent(id)}`)));
  }

  team(): Promise<StaffMember[]> {
    return firstValueFrom(this.http.get<StaffMember[]>(apiUrl('/admin/staff')));
  }

  addStaff(body: { email: string; displayName: string; role: StaffRole; password: string }): Promise<StaffMember> {
    return firstValueFrom(this.http.post<StaffMember>(apiUrl('/admin/staff'), body));
  }

  updateStaff(id: string, body: { displayName: string; role: StaffRole; enabled: boolean }): Promise<StaffMember> {
    return firstValueFrom(this.http.put<StaffMember>(apiUrl(`/admin/staff/${encodeURIComponent(id)}`), body));
  }

  resetPassword(id: string, password: string): Promise<void> {
    return firstValueFrom(this.http.put<void>(apiUrl(`/admin/staff/${encodeURIComponent(id)}/password`), { password }));
  }

  private orderUrl(id: string, tail = ''): string {
    return apiUrl(`/admin/orders/${encodeURIComponent(id)}${tail}`);
  }
}
