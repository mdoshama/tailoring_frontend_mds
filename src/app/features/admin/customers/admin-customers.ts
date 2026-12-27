import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { initials } from '../../../core/api/customer-record';
import { usd } from '../../../core/config/money';
import { AdminDesk, CustomerPage } from '../admin-desk.service';

/**
 * The shop's customers: everyone with an account, newest first, with what each has ordered.
 * The search lives in the address (?q=&page=), so a view can be bookmarked and Back returns to it.
 * Admins only: the menu hides it from tailors and the server refuses them.
 */
@Component({
  selector: 'app-admin-customers',
  imports: [RouterLink, DatePipe],
  template: `
    <header class="pg__head">
      <div>
        <h1>Customers</h1>
        <p>Everyone with an account, newest first. Open a customer to see their orders, measurements and delivery addresses.</p>
      </div>
    </header>

    <div class="tools">
      <label class="field tools__search">
        <span class="visually-hidden">Search customers</span>
        <input class="form-control" #box type="search" placeholder="Search by name, email or phone" maxlength="60" [value]="q() ?? ''" (input)="search(box.value)" />
      </label>
    </div>

    @if (result(); as r) {
      @if (r.items.length) {
        <div class="card table-responsive">
          <table class="table table-hover align-middle mb-0">
            <thead>
              <tr><th>Customer</th><th>Phone</th><th class="num">Orders</th><th class="num">In progress</th><th class="num">Ordered</th><th>Last order</th><th>Joined</th></tr>
            </thead>
            <tbody>
              @for (c of r.items; track c.id) {
                <tr>
                  <td>
                    <a class="who" [routerLink]="['/admin/customers', c.id]">
                      <span class="who__av" aria-hidden="true">{{ short(c.fullName, c.email) }}</span>
                      <span><b>{{ c.fullName || 'No name yet' }}</b><small>{{ c.email }}</small></span>
                    </a>
                  </td>
                  <td>@if (c.phone) { {{ c.phone }} } @else { <span class="text-body-secondary">—</span> }</td>
                  <td class="num">{{ c.figures.orders }}@if (c.figures.bagWaiting) { <span class="badge rounded-pill pill bagged" title="A design is waiting in this customer's bag">+ bag</span> }</td>
                  <td class="num">{{ c.figures.openOrders }}</td>
                  <td class="num">{{ c.figures.orders ? money(c.figures.orderedValue) : '—' }}</td>
                  <td class="text-body-secondary">{{ c.figures.lastOrderAt ? (c.figures.lastOrderAt | date: 'd MMM y') : 'Never' }}</td>
                  <td class="text-body-secondary">{{ c.joinedAt | date: 'd MMM y' }}@if (!c.enabled) { <span class="badge rounded-pill pill" data-off>Off</span> }</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <nav class="pager" aria-label="Pages">
          <span class="text-body-secondary">{{ range() }}</span>
          <button type="button" class="btn btn-light border btn-sm" [disabled]="r.page === 0" (click)="set({ page: r.page - 1 })">Previous</button>
          <button type="button" class="btn btn-light border btn-sm" [disabled]="!hasNext()" (click)="set({ page: r.page + 1 })">Next</button>
        </nav>
      } @else {
        <p class="empty card card-body">{{ q() ? 'No customer matches that search.' : 'No customers yet. An account is made the first time someone signs in.' }}</p>
      }
    } @else if (failed()) {
      <p class="empty card card-body">The customers could not be loaded. Refresh the page to try again. If this is new, the server may need restarting on its latest version.</p>
    } @else {
      <p class="empty card card-body">Loading customers…</p>
    }
  `,
  styleUrls: ['../admin-ui.scss', '../orders/admin-orders.scss', './admin-customers.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminCustomers {
  readonly q = input<string>();
  readonly page = input<string>();

  private readonly desk = inject(AdminDesk);
  private readonly router = inject(Router);

  protected readonly result = signal<CustomerPage | null>(null);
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
    // Any change to the search in the address loads that view.
    effect(() => {
      const q = this.q() ?? '';
      const page = this.pageIndex();
      this.failed.set(false);
      this.desk.customers(q, page).then((r) => this.result.set(r)).catch(() => this.failed.set(true));
    });
  }

  /** A new search starts again from the first page. */
  protected set(change: { q?: string; page?: number }): void {
    const next = { q: this.q() ?? '', page: 0, ...change };
    void this.router.navigate([], { queryParams: { q: next.q.trim() || null, page: next.page || null } });
  }

  /** Searches shortly after typing stops, rather than on every key. */
  protected search(text: string): void {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.set({ q: text }), 300);
  }

  protected short(name: string | null, email: string): string {
    return initials(name, email);
  }

  protected money(value: number): string {
    return usd(value);
  }
}
