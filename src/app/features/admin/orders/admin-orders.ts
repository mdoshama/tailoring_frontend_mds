import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ORDER_STATUS_LABEL, OrderStatus, paymentLabel } from '../../../core/api/order.service';
import { usd } from '../../../core/config/money';
import { AdminAuthService } from '../admin-auth.service';
import { AdminDesk, DeskOrderSummary, OrderPage } from '../admin-desk.service';
import { Worker, progressOf, workersOf } from '../workshop';

const STATUSES: readonly OrderStatus[] = ['PENDING_PAYMENT', 'SUBMITTED', 'CONFIRMED', 'IN_PRODUCTION', 'READY', 'DELIVERED', 'CANCELLED'];

/**
 * The order desk: every order, newest first, with search and filters.
 * The filters live in the address (?status=&worker=&q=&page=), so a view can be bookmarked or shared
 * and the browser's Back button returns to the same list.
 */
@Component({
  selector: 'app-admin-orders',
  imports: [RouterLink, DatePipe],
  templateUrl: './admin-orders.html',
  styleUrls: ['../admin-ui.scss', './admin-orders.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminOrders {
  readonly status = input<string>();
  /** A worker's id, or "none" for orders with a garment still to give out. */
  readonly worker = input<string>();
  readonly q = input<string>();
  readonly page = input<string>();

  private readonly desk = inject(AdminDesk);
  private readonly router = inject(Router);
  private readonly auth = inject(AdminAuthService);

  /** Admins see customers and money. A manager's list has neither: the server does not send them. */
  protected readonly full = computed(() => this.auth.isAdmin());
  /** A design that has not been placed is not work yet, so managers are not offered that step. */
  protected readonly statuses = computed(() => (this.full() ? STATUSES : STATUSES.filter((s) => s !== 'PENDING_PAYMENT')));
  protected readonly workers = signal<Worker[]>([]);
  private readonly workerNames = computed(() => new Map(this.workers().map((w) => [w.id, w.name])));
  protected readonly label = ORDER_STATUS_LABEL;
  protected readonly result = signal<OrderPage | null>(null);
  protected readonly failed = signal(false);
  protected readonly pageIndex = computed(() => Math.max(0, Number(this.page() ?? 0) || 0));
  protected readonly range = computed(() => {
    const r = this.result();
    if (!r || !r.total) {
      return '';
    }
    const from = r.page * r.size + 1;
    return `${from}–${Math.min(r.total, from + r.items.length - 1)} of ${r.total}`;
  });
  protected readonly hasNext = computed(() => {
    const r = this.result();
    return !!r && (r.page + 1) * r.size < r.total;
  });
  private searchTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    this.desk.workers().then((w) => this.workers.set(w)).catch(() => this.workers.set([]));
    // Any change to the filters in the address loads that view.
    effect(() => {
      const filter = { status: this.statusValue(), worker: this.worker() ?? '', q: this.q() ?? '', page: this.pageIndex() };
      this.failed.set(false);
      this.desk.orders(filter).then((r) => this.result.set(r)).catch(() => this.failed.set(true));
    });
  }

  protected statusValue(): OrderStatus | '' {
    const s = this.status();
    return STATUSES.includes(s as OrderStatus) ? (s as OrderStatus) : '';
  }

  /** Changing a filter starts again from the first page. */
  protected set(change: { status?: string; worker?: string; q?: string; page?: number }): void {
    const next = { status: this.statusValue() as string, worker: this.worker() ?? '', q: this.q() ?? '', page: 0, ...change };
    void this.router.navigate([], {
      queryParams: { status: next.status || null, worker: next.worker || null, q: next.q.trim() || null, page: next.page || null },
    });
  }

  /** Searches shortly after typing stops, rather than on every key. */
  protected search(text: string): void {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.set({ q: text }), 300);
  }

  protected pay(o: DeskOrderSummary): string {
    return o.status === 'PENDING_PAYMENT' || !o.paymentStatus ? '—' : paymentLabel(o.paymentStatus, o.paymentMethod);
  }

  protected progress(o: DeskOrderSummary): ReturnType<typeof progressOf> {
    return progressOf(o.work);
  }

  protected names(o: DeskOrderSummary): string {
    return workersOf(o.work, this.workerNames());
  }

  protected money(value: number | null): string {
    return value === null ? '' : usd(value);
  }
}
