import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ORDER_STATUS_LABEL, Order, OrderItem, OrderService, OrderStatus, STUDIO_PATH } from '../../core/api/order.service';
import { usd } from '../../core/config/money';
import { ApiProblem } from '../../core/http/api';
import { CatalogueService } from '../../core/api/catalogue.service';
import { GarmentPicture } from '../design/stage/garment-picture';
import { GarmentSummary } from '../../shared/garment-summary/garment-summary';
import { orderPictures } from '../../shared/order-picture/order-picture';
import { downloadReceipt, receiptTitle } from '../../shared/receipt/receipt-pdf';
import { ContactDraft, ContactForm, EMPTY_CONTACT, contactDraft, contactProblem, toContact } from '../checkout/contact-form';
import { totalLines } from '../checkout/order-lines';

/** The steps a paid order moves through. */
// A placed order is being made at once: there is no waiting to be confirmed.
const PATH: readonly OrderStatus[] = ['IN_PRODUCTION', 'READY', 'DELIVERED'];
/** How often, and how many times, to ask again while a payment is still being confirmed. */
const RECHECK_MS = 2500;
const RECHECKS = 6;

/**
 * One of the customer's orders: whether it is paid, where it is, and every garment in it with the bill.
 * Until money has been taken or the tailor has confirmed it, the customer can change a garment, the delivery
 * details, or cancel the order here. The bill can be saved as a PDF.
 */
@Component({
  selector: 'app-order-detail',
  imports: [RouterLink, DatePipe, GarmentSummary, ContactForm],
  templateUrl: './order-detail.html',
  styleUrls: ['./account.scss', './orders.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderDetail {
  /** Route parameter. */
  readonly id = input.required<string>();
  /** ?paid=1: the customer has just come back from the payment page. */
  readonly paid = input<string>();
  /** ?payment=cancelled|unavailable: they left the payment page, or it could not be opened. */
  readonly payment = input<string>();
  /** ?placed=cash|changed: the order was just placed to be paid in cash, or just changed. */
  readonly placed = input<string>();

  private readonly orders = inject(OrderService);
  private readonly catalogue = inject(CatalogueService);
  private readonly router = inject(Router);

  protected readonly order = signal<Order | null>(null);
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly confirming = signal(false);
  /** True while the page waits for the payment to be confirmed after coming back from Stripe. */
  protected readonly checking = signal(false);
  protected readonly label = ORDER_STATUS_LABEL;
  protected readonly path = PATH;
  protected readonly reached = computed(() => PATH.indexOf(this.order()?.status ?? 'IN_PRODUCTION'));
  protected readonly unpaid = computed(() => this.order()?.status === 'PENDING_PAYMENT');
  protected readonly totals = computed(() => {
    const o = this.order();
    return o ? totalLines(o) : [];
  });
  protected readonly receiptName = computed(() => {
    const o = this.order();
    return o ? receiptTitle(o) : 'Invoice';
  });
  protected readonly makingPdf = signal(false);
  /** The garment the customer has asked to remove, until they confirm. */
  protected readonly removing = signal<string | null>(null);
  protected readonly changingAddress = signal(false);
  protected readonly contact = signal<ContactDraft>({ ...EMPTY_CONTACT });
  protected readonly addressError = signal('');
  protected readonly addressSaved = signal(false);

  constructor() {
    effect(() => void this.load(this.id(), this.paid() === '1'));
  }

  protected money(value: number): string {
    return usd(value);
  }

  /** The studio that reopens a garment: each kind has its own. */
  protected studio(item: OrderItem): string {
    return STUDIO_PATH[item.garment] ?? '/design/jacket';
  }

  /** Saves the bill as a PDF: an invoice while it is to pay, a receipt once paid. */
  protected async receipt(): Promise<void> {
    const o = this.order();
    if (!o || this.makingPdf()) {
      return;
    }
    this.makingPdf.set(true);
    this.error.set('');
    try {
      // The paper shows each garment as it was designed. Pictures are drawn one garment after another: the renderer is shared.
      const pictures: GarmentPicture[][] = [];
      for (const item of o.items) {
        pictures.push(await orderPictures(item, this.catalogue).catch(() => []));
      }
      await downloadReceipt(o, pictures);
    } catch {
      this.error.set('The PDF could not be made. Please reload the page and try again.');
    } finally {
      this.makingPdf.set(false);
    }
  }

  protected async remove(item: OrderItem): Promise<void> {
    const o = this.order();
    if (!o) {
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      const left = await this.orders.removeItem(o.id, item.id);
      if (left) {
        this.order.set(left);
      } else {
        await this.router.navigate(['/bag']);
      }
    } catch (e) {
      this.error.set((e as Partial<ApiProblem> | null)?.detail ?? 'We could not remove that garment. Please try again.');
    } finally {
      this.busy.set(false);
      this.removing.set(null);
    }
  }

  protected startAddress(): void {
    this.contact.set(contactDraft(this.order()?.contact));
    this.addressError.set('');
    this.addressSaved.set(false);
    this.changingAddress.set(true);
  }

  protected async saveAddress(): Promise<void> {
    const o = this.order();
    const problem = contactProblem(this.contact());
    if (!o || problem) {
      this.addressError.set(problem ?? '');
      return;
    }
    this.busy.set(true);
    this.addressError.set('');
    try {
      this.order.set(await this.orders.changeContact(o.id, toContact(this.contact())));
      this.changingAddress.set(false);
      this.addressSaved.set(true);
    } catch (e) {
      const p = e as Partial<ApiProblem> | null;
      this.addressError.set(p?.errors ? Object.values(p.errors)[0] : p?.detail ?? 'We could not save that. Please try again.');
    } finally {
      this.busy.set(false);
    }
  }

  protected async cancel(): Promise<void> {
    const o = this.order();
    if (!o) {
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      this.order.set(await this.orders.cancel(o.id));
      this.confirming.set(false);
    } catch (e) {
      this.error.set((e as Partial<ApiProblem> | null)?.detail ?? 'We could not cancel the order. Please try again.');
    } finally {
      this.busy.set(false);
    }
  }

  /**
   * Loads the order. Coming back from the payment page, the server is asked to check with Stripe,
   * and asked again a few times, because a payment can take a moment to be confirmed.
   */
  private async load(id: string, justPaid: boolean): Promise<void> {
    try {
      let order = justPaid ? await this.orders.refreshPayment(id) : await this.orders.get(id);
      this.order.set(order);
      if (justPaid) {
        this.checking.set(order.status === 'PENDING_PAYMENT');
        for (let i = 0; i < RECHECKS && order.status === 'PENDING_PAYMENT' && this.id() === id; i++) {
          await new Promise((resolve) => setTimeout(resolve, RECHECK_MS));
          order = await this.orders.refreshPayment(id);
          this.order.set(order);
        }
        this.checking.set(false);
      }
    } catch (e) {
      this.checking.set(false);
      if ((e as Partial<ApiProblem> | null)?.status === 401) {
        await this.router.navigate(['/sign-in'], { queryParams: { next: `/account/orders/${id}` } });
        return;
      }
      if (!this.order()) {
        this.error.set('We could not find that order in your account.');
      }
    }
  }
}
