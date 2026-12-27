import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { percent } from '../../../core/api/order.service';
import { usd } from '../../../core/config/money';
import { ApiProblem, apiUrl } from '../../../core/http/api';

interface Settings { deliveryCharge: number; taxRatePercent: number; orderEmail: string | null }

const money = (text: string): number | null => (/^\d{1,6}(\.\d{1,2})?$/.test(text.trim()) ? Number(text) : null);
const rate = (text: string): number | null => {
  const n = /^\d{1,2}(\.\d{1,3})?$/.test(text.trim()) ? Number(text) : NaN;
  return Number.isFinite(n) && n <= 30 ? n : null;
};
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * What the shop adds to every order at checkout (a delivery charge and sales tax) and where it hears about new
 * orders. Changes apply to bags from the next time they are opened; orders already placed keep their figures.
 */
@Component({
  selector: 'app-admin-checkout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['../admin-ui.scss'],
  styles: `
    :host { display: grid; gap: 20px; }
    form { display: grid; gap: 18px; max-width: 560px; }
    .hint { margin: 0; font-size: 12.5px; line-height: 1.45; color: var(--muted); }
    .field input[aria-invalid='true'] { border-color: #b3261e; background: #fdf4f3; }
    .actions { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; .msg { margin: 0; } }
    .sm { margin: 0 0 12px; font-size: 13px; line-height: 1.45; }
    .dl--bill dd { text-align: right; font-variant-numeric: tabular-nums; }
    .sum { font-weight: 600; dt { color: var(--ink) !important; } }
  `,
  template: `
    <header class="pg__head">
      <div>
        <h1>Checkout</h1>
        <p>What is added to an order when a customer checks out, and where you are told about new orders. Customers pay in cash on delivery.</p>
      </div>
    </header>

    @if (loadError()) { <p class="msg text-danger" role="alert">{{ loadError() }}</p> }

    @if (loaded()) {
      <section class="card card-body">
        <form (submit)="$event.preventDefault(); save()" novalidate>
          <label class="field">
            <span>Delivery charge (USD)</span>
            <input class="form-control" #d type="text" inputmode="decimal" [value]="delivery()" [attr.aria-invalid]="deliveryBad()" (input)="delivery.set(d.value); notice.set('')" />
            <p class="hint">One flat charge on every order, however many garments. Enter 0 and customers see “Delivery: Free”.</p>
          </label>
          <label class="field">
            <span>Sales tax (%)</span>
            <input class="form-control" #t type="text" inputmode="decimal" [value]="tax()" [attr.aria-invalid]="taxBad()" (input)="tax.set(t.value); notice.set('')" />
            <p class="hint">Charged on the garments, not on delivery. For example 7.75. Enter 0 to charge none. One rate is used for every delivery address: check with your accountant which rate you must collect.</p>
          </label>
          <label class="field">
            <span>Email new orders to</span>
            <input class="form-control" #e type="email" autocomplete="off" maxlength="254" placeholder="orders@yourshop.com" [value]="email()" [attr.aria-invalid]="emailBad()" (input)="email.set(e.value); notice.set('')" />
            <p class="hint">Each time a customer places an order, the order and its bill are emailed here. Leave empty for no email. The customer always gets a confirmation. Emails are only sent once email is set up on the server.</p>
          </label>
          <div class="actions">
            <button type="submit" class="btn btn-primary" [disabled]="saving() || !dirty()">{{ saving() ? 'Saving…' : 'Save' }}</button>
            @if (error()) { <p class="msg text-danger" role="alert">{{ error() }}</p> }
            @else if (notice()) { <p class="msg text-success" role="status">{{ notice() }}</p> }
          </div>
        </form>
      </section>

      <section class="card card-body" aria-labelledby="eg-title">
        <h2 class="card-title" id="eg-title">How a bill will read</h2>
        <p class="text-body-secondary sm">An example with $1,000 of garments, using the figures above.</p>
        <dl class="dl dl--bill" style="max-width: 420px">
          @for (l of example(); track l.label) { <div [class.sum]="l.total"><dt>{{ l.label }}</dt><dd>{{ l.value }}</dd></div> }
        </dl>
      </section>
    } @else if (!loadError()) {
      <p class="empty card card-body">Loading…</p>
    }
  `,
})
export class AdminCheckout {
  private readonly http = inject(HttpClient);

  protected readonly loaded = signal(false);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  private readonly saved = signal<Settings>({ deliveryCharge: 0, taxRatePercent: 0, orderEmail: null });
  protected readonly delivery = signal('0');
  protected readonly tax = signal('0');
  protected readonly email = signal('');

  protected readonly deliveryBad = computed(() => money(this.delivery()) === null);
  protected readonly taxBad = computed(() => rate(this.tax()) === null);
  protected readonly emailBad = computed(() => !!this.email().trim() && !EMAIL.test(this.email().trim()));
  protected readonly dirty = computed(() => {
    const s = this.saved();
    return money(this.delivery()) !== s.deliveryCharge || rate(this.tax()) !== s.taxRatePercent || this.email().trim().toLowerCase() !== (s.orderEmail ?? '');
  });
  /** The same sum the server does: tax on the garments, rounded half up to the cent, then delivery. */
  protected readonly example = computed(() => {
    const goods = 1000;
    const r = rate(this.tax()) ?? 0;
    const d = money(this.delivery()) ?? 0;
    const taxCents = Math.floor((goods * 100 * Math.round(r * 1000) + 50_000) / 100_000);
    const lines: { label: string; value: string; total?: boolean }[] = [{ label: 'Subtotal', value: usd(goods) }];
    if (taxCents > 0) {
      lines.push({ label: `Sales tax (${percent(r)})`, value: usd(taxCents / 100) });
    }
    lines.push({ label: 'Delivery', value: d > 0 ? usd(d) : 'Free' });
    lines.push({ label: 'To pay in cash on delivery', value: usd((goods * 100 + taxCents + Math.round(d * 100)) / 100), total: true });
    return lines;
  });

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      this.apply(await firstValueFrom(this.http.get<Settings>(apiUrl('/admin/settings/checkout'))));
      this.loaded.set(true);
    } catch (e) {
      this.loadError.set((e as Partial<ApiProblem> | null)?.detail ?? 'The settings could not be loaded. Reload the page to try again.');
    }
  }

  private apply(s: Settings): void {
    this.saved.set(s);
    this.delivery.set(String(s.deliveryCharge));
    this.tax.set(String(s.taxRatePercent));
    this.email.set(s.orderEmail ?? '');
  }

  protected async save(): Promise<void> {
    if (this.saving() || !this.dirty()) {
      return;
    }
    if (this.deliveryBad() || this.taxBad() || this.emailBad()) {
      this.error.set('Check what is marked in red: a charge in dollars and cents, a tax rate from 0 to 30, and a full email address.');
      return;
    }
    this.saving.set(true);
    this.error.set('');
    try {
      const body = { deliveryCharge: money(this.delivery()), taxRatePercent: rate(this.tax()), orderEmail: this.email().trim() || null };
      this.apply(await firstValueFrom(this.http.put<Settings>(apiUrl('/admin/settings/checkout'), body)));
      this.notice.set('Saved. Bags use these figures from now on; orders already placed keep theirs.');
    } catch (e) {
      const p = e as Partial<ApiProblem> | null;
      this.error.set(p?.errors ? Object.values(p.errors)[0] : p?.detail ?? 'That could not be saved. Please try again.');
    } finally {
      this.saving.set(false);
    }
  }
}
