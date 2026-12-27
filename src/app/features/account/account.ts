import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CustomerRecord, CustomerRecordService, figuresOf, initials } from '../../core/api/customer-record';
import { ORDER_STATUS_LABEL, OrderService, OrderStatus, OrderSummary, paymentLabel } from '../../core/api/order.service';
import { CustomerAuthService } from '../../core/auth/customer-auth.service';
import { usd } from '../../core/config/money';
import { ApiProblem } from '../../core/http/api';
import { AddressList } from '../../shared/customer-record/record-panels';
import { CatalogueService } from '../../core/api/catalogue.service';
import { MeasurementProfileService, PROFILE_GARMENTS, guideFor, readiness } from '../design/measure/measurement-profile';
import { MeasurementEditor } from './measurement-editor';

type Tab = 'overview' | 'orders' | 'measurements' | 'addresses' | 'details';
type Show = 'all' | 'open' | 'delivered' | 'cancelled';

const TABS: readonly { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Overview' }, { id: 'orders', label: 'Orders' }, { id: 'measurements', label: 'Measurements' },
  { id: 'addresses', label: 'Addresses' }, { id: 'details', label: 'Your details' },
];
const SHOW: readonly { id: Show; label: string }[] = [
  { id: 'all', label: 'All' }, { id: 'open', label: 'In progress' }, { id: 'delivered', label: 'Delivered' }, { id: 'cancelled', label: 'Cancelled' },
];
/** The steps a placed order moves through. */
// A placed order is being made at once: there is no waiting to be confirmed.
const PATH: readonly OrderStatus[] = ['IN_PRODUCTION', 'READY', 'DELIVERED'];
const STUDIOS: readonly { path: string; label: string }[] = [
  { path: '/design/suit', label: 'Suit' }, { path: '/design/three-piece', label: 'Three-piece suit' }, { path: '/design/jacket', label: 'Jacket' },
  { path: '/design/shirt', label: 'Shirt' }, { path: '/design/trouser', label: 'Trousers' }, { path: '/design/waistcoat', label: 'Waistcoat' },
];

/**
 * My account: the customer's own record. Who they are, how much they have ordered, every order with its
 * progress, their measurement profile (to read and to change), and where their orders were delivered.
 * The part being read is named in the address (?tab=orders), so it can be linked to and Back works.
 */
@Component({
  selector: 'app-account',
  imports: [RouterLink, DatePipe, MeasurementEditor, AddressList],
  templateUrl: './account.html',
  styleUrls: ['./account.scss', './profile.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Account {
  /** ?tab=: which part of the account is open. */
  readonly tab = input<string>();

  protected readonly auth = inject(CustomerAuthService);
  private readonly router = inject(Router);
  private readonly records = inject(CustomerRecordService);
  private readonly orders = inject(OrderService);
  private readonly catalogue = inject(CatalogueService);
  private readonly profiles = inject(MeasurementProfileService);

  protected readonly tabs = TABS;
  protected readonly shows = SHOW;
  protected readonly path = PATH;
  protected readonly studios = STUDIOS;
  protected readonly statusLabel = ORDER_STATUS_LABEL;

  /** Null while loading. */
  protected readonly record = signal<CustomerRecord | null>(null);
  protected readonly failed = signal(false);
  protected readonly show = signal<Show>('all');
  protected readonly busy = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal('');

  protected readonly garments = PROFILE_GARMENTS.length;
  /** How many garments the saved measurement profile covers; it follows every save. */
  protected readonly measured = computed(() => {
    const codes = new Set((this.profiles.profile() ?? this.record()?.profile)?.values.map((v) => v.code) ?? []);
    return PROFILE_GARMENTS.filter((g) => readiness(guideFor(this.catalogue.data()?.measurements, g.garment), (code) => codes.has(code)).ready).length;
  });

  protected readonly open = computed<Tab>(() => TABS.find((t) => t.id === this.tab())?.id ?? 'overview');
  protected readonly initials = computed(() => initials(this.auth.profile()?.fullName, this.auth.profile()?.email ?? ''));
  /** Orders that have been placed, newest first. A design still in the bag is not an order. */
  protected readonly placed = computed(() => (this.record()?.orders ?? []).filter((o) => o.status !== 'PENDING_PAYMENT'));
  protected readonly bag = computed(() => (this.record()?.orders ?? []).find((o) => o.status === 'PENDING_PAYMENT') ?? null);
  protected readonly latest = computed(() => this.placed().find((o) => o.status !== 'CANCELLED') ?? null);
  protected readonly listed = computed(() => {
    const show = this.show();
    return this.placed().filter((o) => show === 'all' || (show === 'delivered' ? o.status === 'DELIVERED'
      : show === 'cancelled' ? o.status === 'CANCELLED' : o.status !== 'DELIVERED' && o.status !== 'CANCELLED'));
  });

  constructor() {
    void this.catalogue.load();
    void this.profiles.load();
    void this.load();
  }

  protected money(value: number): string {
    return usd(value);
  }

  protected pay(o: OrderSummary): string {
    return paymentLabel(o.paymentStatus, o.paymentMethod);
  }

  protected first(): string {
    return (this.auth.profile()?.fullName ?? '').trim().split(/\s+/)[0] ?? '';
  }

  /** How far along its path an order is, for the progress line. */
  protected reached(o: OrderSummary): number {
    return PATH.indexOf(o.status);
  }

  protected go(tab: Tab): void {
    void this.router.navigate([], { queryParams: { tab: tab === 'overview' ? null : tab } });
  }

  protected async save(event: Event, fullName: string, phone: string): Promise<void> {
    event.preventDefault();
    this.busy.set(true);
    this.saved.set(false);
    this.error.set('');
    try {
      await this.auth.update(fullName.trim(), phone.trim());
      this.saved.set(true);
    } catch (e) {
      const p = e as Partial<ApiProblem> | null;
      if (p?.status === 401) {
        await this.router.navigate(['/sign-in'], { queryParams: { next: '/account' } });
        return;
      }
      this.error.set(p?.errors?.['phone'] ?? p?.errors?.['fullName'] ?? 'We could not save that. Please try again.');
    } finally {
      this.busy.set(false);
    }
  }

  protected async signOut(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl('/');
  }

  /**
   * The whole record in one call. A server that does not have the record yet still has the order list, so the
   * account opens with the orders and figures, and without measurements and addresses, rather than not at all.
   */
  private async load(): Promise<void> {
    try {
      this.record.set(await this.records.own());
    } catch (e) {
      if ((e as Partial<ApiProblem> | null)?.status === 401) {
        await this.router.navigate(['/sign-in'], { queryParams: { next: '/account' } });
        return;
      }
      try {
        const orders = await this.orders.list();
        const me = this.auth.profile();
        this.record.set({
          id: me?.id ?? '', email: me?.email ?? '', fullName: me?.fullName ?? null, phone: me?.phone ?? null, enabled: true,
          joinedAt: null, lastLoginAt: null, figures: figuresOf(orders), orders, measurements: [], addresses: [],
        });
      } catch {
        this.failed.set(true);
      }
    }
  }
}
