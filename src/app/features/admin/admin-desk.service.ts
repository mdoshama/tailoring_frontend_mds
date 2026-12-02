import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Order, OrderContact, OrderPayment, OrderStatus, OrderSummary, PaymentStatus, StaffRef } from '../../core/api/order.service';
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
  /** "me", "none" or empty for everyone's orders. */
  assigned?: string;
  q?: string;
  page?: number;
}

export interface Dashboard {
  counts: { status: OrderStatus; count: number }[];
  unassigned: number;
  mine: number;
  placedThisWeek: number;
  /** Value of orders not yet delivered. Admins only; null for everyone else. */
  openValue: number | null;
  waiting: DeskOrderSummary[];
  myOrders: DeskOrderSummary[];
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

/** Staff-side calls for the order desk, the home page and the team. The server checks the role on every one. */
@Injectable({ providedIn: 'root' })
export class AdminDesk {
  private readonly http = inject(HttpClient);

  dashboard(): Promise<Dashboard> {
    return firstValueFrom(this.http.get<Dashboard>(apiUrl('/admin/dashboard')));
  }

  orders(filter: OrderFilter): Promise<OrderPage> {
    const params: Record<string, string> = { page: String(filter.page ?? 0), size: '25' };
    if (filter.status) params['status'] = filter.status;
    if (filter.assigned) params['assigned'] = filter.assigned;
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

  assign(id: string, staffId: string | null): Promise<DeskOrder> {
    return firstValueFrom(this.http.put<DeskOrder>(this.orderUrl(id, '/assignee'), { staffId }));
  }

  /** Returns the whole payment to the customer. Admins only. */
  refund(id: string): Promise<DeskOrder> {
    return firstValueFrom(this.http.post<DeskOrder>(this.orderUrl(id, '/refund'), {}));
  }

  /** Records that the customer handed over the cash for a cash order. Admins only. */
  cashReceived(id: string): Promise<DeskOrder> {
    return firstValueFrom(this.http.post<DeskOrder>(this.orderUrl(id, '/cash-received'), {}));
  }

  assignees(): Promise<StaffRef[]> {
    return firstValueFrom(this.http.get<StaffRef[]>(apiUrl('/admin/orders/assignees')));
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
