import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ORDER_STATUS_LABEL, OrderStatus } from '../../../core/api/order.service';
import { usd } from '../../../core/config/money';
import { AdminAuthService } from '../admin-auth.service';
import { AdminDesk, Dashboard, DeskOrderSummary } from '../admin-desk.service';
import { WorkerLoad, progressOf, workersOf } from '../workshop';

/**
 * The staff home page, the same for an admin and a manager except for money: how many orders are being made,
 * ready and delivered, which garments still wait for a worker, what each worker has in hand, and the orders
 * longest in the workshop. A manager's page carries no prices and no customers; the server does not send them.
 */
@Component({
  selector: 'app-admin-dashboard',
  imports: [RouterLink, DatePipe],
  templateUrl: './admin-dashboard.html',
  styleUrls: ['../admin-ui.scss', './admin-dashboard.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminDashboard {
  protected readonly auth = inject(AdminAuthService);
  private readonly desk = inject(AdminDesk);

  protected readonly data = signal<Dashboard | null>(null);
  protected readonly failed = signal(false);
  protected readonly label = ORDER_STATUS_LABEL;
  protected readonly firstName = computed(() => (this.auth.profile()?.displayName ?? '').trim().split(/\s+/)[0] ?? '');
  private readonly names = computed(() => new Map((this.data()?.workers ?? []).filter((w) => w.id).map((w) => [w.id as string, w.name ?? ''])));

  constructor() {
    this.desk.dashboard().then((d) => this.data.set(d)).catch(() => this.failed.set(true));
  }

  protected count(status: OrderStatus): number {
    return this.data()?.counts.find((c) => c.status === status)?.count ?? 0;
  }

  /** Garments a worker still has to finish. */
  protected open(w: WorkerLoad): number {
    return w.notStarted + w.cutting + w.stitching + w.finishing;
  }

  protected progress(o: DeskOrderSummary): ReturnType<typeof progressOf> {
    return progressOf(o.work);
  }

  protected who(o: DeskOrderSummary): string {
    return workersOf(o.work, this.names());
  }

  protected money(value: number): string {
    return usd(value);
  }
}
