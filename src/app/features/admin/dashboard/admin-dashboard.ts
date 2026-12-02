import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ORDER_STATUS_LABEL, OrderStatus } from '../../../core/api/order.service';
import { usd } from '../../../core/config/money';
import { AdminAuthService } from '../admin-auth.service';
import { AdminDesk, Dashboard } from '../admin-desk.service';

const PIPELINE: readonly OrderStatus[] = ['SUBMITTED', 'CONFIRMED', 'IN_PRODUCTION', 'READY'];

/** The staff home page: what needs attention now, this person's own work, and how full each step is. */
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
  protected readonly pipeline = PIPELINE;
  protected readonly firstName = computed(() => (this.auth.profile()?.displayName ?? '').trim().split(/\s+/)[0] ?? '');

  constructor() {
    this.desk.dashboard().then((d) => this.data.set(d)).catch(() => this.failed.set(true));
  }

  protected count(status: OrderStatus): number {
    return this.data()?.counts.find((c) => c.status === status)?.count ?? 0;
  }

  /** Share of open orders at a step, for the bar under each figure. */
  protected share(status: OrderStatus): number {
    const open = PIPELINE.reduce((sum, s) => sum + this.count(s), 0);
    return open ? Math.round((this.count(status) / open) * 100) : 0;
  }

  protected money(value: number): string {
    return usd(value);
  }
}
