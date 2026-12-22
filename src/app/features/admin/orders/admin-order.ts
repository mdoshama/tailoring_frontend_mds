import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { CatalogueService } from '../../../core/api/catalogue.service';
import { RouterLink } from '@angular/router';
import { ORDER_STATUS_LABEL, Order, OrderEvent, OrderItem, OrderStatus, StaffRef, paymentLabel, percent } from '../../../core/api/order.service';
import { usd } from '../../../core/config/money';
import { ApiProblem } from '../../../core/http/api';
import { fromCm } from '../../design/measure/measurements';
import { GarmentPicture } from '../../design/stage/garment-picture';
import { OrderPicture, orderPictures } from '../../../shared/order-picture/order-picture';
import { downloadReceipt, receiptTitle } from '../../../shared/receipt/receipt-pdf';
import { AdminAuthService } from '../admin-auth.service';
import { AdminDesk, DeskOrder } from '../admin-desk.service';
import { hasSizeAllowance, splitOptions } from './cutting-list';

/** What staff call each step when moving an order on. */
const ACTION: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'Not placed yet', SUBMITTED: 'Awaiting tailor', CONFIRMED: 'Confirm order', IN_PRODUCTION: 'Start making', READY: 'Mark ready',
  DELIVERED: 'Mark delivered', CANCELLED: 'Cancel order',
};

/**
 * One order on the desk: the job sheet (design, measurements, bill), the customer, who has it,
 * the next step, and a history of everything that has happened to it.
 * The buttons shown are the ones the server says this person may use.
 */
@Component({
  selector: 'app-admin-order',
  imports: [RouterLink, DatePipe, OrderPicture],
  templateUrl: './admin-order.html',
  styleUrls: ['../admin-ui.scss', './admin-order.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminOrder {
  /** Route parameter. */
  readonly id = input.required<string>();

  protected readonly auth = inject(AdminAuthService);
  private readonly desk = inject(AdminDesk);
  private readonly catalogue = inject(CatalogueService);

  protected readonly order = signal<DeskOrder | null>(null);
  protected readonly team = signal<StaffRef[]>([]);
  protected readonly note = signal('');
  protected readonly busy = signal(false);
  protected readonly makingPdf = signal(false);
  protected readonly error = signal('');
  protected readonly missing = signal(false);
  /** Cancelling and refunding each ask once more before they happen. */
  protected readonly confirmCancel = signal(false);
  protected readonly confirmRefund = signal(false);
  protected readonly confirmCash = signal(false);
  protected readonly label = ORDER_STATUS_LABEL;
  protected readonly action = ACTION;

  constructor() {
    effect(() => {
      const id = this.id();
      this.order.set(null);
      this.missing.set(false);
      this.desk.order(id).then((o) => this.order.set(o)).catch(() => this.missing.set(true));
    });
    // The list of people an order can be given to is only needed by admins.
    if (this.auth.isAdmin()) {
      this.desk.assignees().then((t) => this.team.set(t)).catch(() => this.team.set([]));
    }
  }

  /** Moves the order on; whatever is in the note box is saved with the move. */
  protected move(status: OrderStatus): void {
    if (status === 'CANCELLED' && !this.confirmCancel()) {
      this.confirmCancel.set(true);
      return;
    }
    void this.run((id) => this.desk.setStatus(id, status, this.note()), true);
  }

  protected addNote(): void {
    if (this.note().trim()) {
      void this.run((id) => this.desk.addNote(id, this.note()), true);
    }
  }

  protected assign(staffId: string): void {
    void this.run((id) => this.desk.assign(id, staffId || null), false);
  }

  /** Returns the whole payment to the customer's card. Asks once more first: it cannot be undone. */
  protected refund(): void {
    if (!this.confirmRefund()) {
      this.confirmRefund.set(true);
      return;
    }
    void this.run((id) => this.desk.refund(id), false);
  }

  /** Records that the customer has paid in cash. Asks once more first. */
  protected cashReceived(): void {
    if (!this.confirmCash()) {
      this.confirmCash.set(true);
      return;
    }
    void this.run((id) => this.desk.cashReceived(id), false);
  }

  protected payLabel(o: DeskOrder): string {
    return o.status === 'PENDING_PAYMENT' || !o.payment ? 'Not placed yet' : paymentLabel(o.payment.status, o.payment.method);
  }

  protected take(): void {
    const me = this.auth.profile()?.id;
    if (me) {
      void this.run((id) => this.desk.assign(id, me), false);
    }
  }

  /** The order's choices as the workshop reads them: what to fetch and cut first, then the design. */
  protected split(item: OrderItem): ReturnType<typeof splitOptions> {
    return splitOptions(item);
  }

  protected sized(item: OrderItem): boolean {
    return hasSizeAllowance(item);
  }

  protected print(): void {
    globalThis.print?.();
  }

  /** Saves the job sheet as a PDF file, for the workshop. It is made in the browser from the order on screen. */
  protected async downloadPdf(): Promise<void> {
    const order = this.order();
    if (!order || this.makingPdf()) {
      return;
    }
    this.makingPdf.set(true);
    this.error.set('');
    try {
      const { jobSheetPdf } = await import('./job-sheet-pdf');
      // Every garment gets its own pictures, one after another: drawing them at once would fight over the one renderer.
      const pictures: GarmentPicture[][] = [];
      for (const item of order.items) {
        pictures.push(await orderPictures(item, this.catalogue));
      }
      const bytes = await jobSheetPdf(order, pictures);
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${order.orderNumber.replace(/[^A-Za-z0-9-]/g, '')}-job-sheet.pdf`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      this.error.set('The PDF could not be made. Use "Print job sheet" instead, or reload the page and try again.');
    } finally {
      this.makingPdf.set(false);
    }
  }

  protected receiptName(o: DeskOrder): string {
    return o.payment ? receiptTitle({ payment: o.payment }) : 'Invoice';
  }

  protected rate(value: number): string {
    return percent(value);
  }

  /** Saves the customer's bill as a PDF. Only someone who sees prices and the customer is offered it. */
  protected async downloadReceipt(): Promise<void> {
    const order = this.order();
    if (!order || !order.payment || !order.contact || this.makingPdf()) {
      return;
    }
    this.makingPdf.set(true);
    this.error.set('');
    try {
      await downloadReceipt(order as Order);
    } catch {
      this.error.set('The PDF could not be made. Reload the page and try again.');
    } finally {
      this.makingPdf.set(false);
    }
  }

  protected money(value: number | null): string {
    if (value === null) {
      return '';
    }
    return usd(value);
  }

  /** Staff always see both units: the workshop cuts in whichever it uses. */
  protected length(cm: number): string {
    return `${fromCm(cm, 'in')} in · ${fromCm(cm, 'cm')} cm`;
  }

  /** One line describing a history entry. */
  protected describe(e: OrderEvent): string {
    switch (e.kind) {
      case 'PLACED': return 'Bag started';
      case 'CUSTOMER_CHANGED': return 'Customer changed the order';
      case 'STATUS': return e.toStatus ? `Moved to ${ORDER_STATUS_LABEL[e.toStatus].toLowerCase()}` : 'Step changed';
      case 'ASSIGNED': return e.message ?? 'Assignment changed';
      case 'PAYMENT': return 'Payment';
      case 'NOTE': return 'Note';
    }
  }

  private async run(call: (id: string) => Promise<DeskOrder>, clearNote: boolean): Promise<void> {
    const order = this.order();
    if (!order || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      this.order.set(await call(order.id));
      this.confirmCancel.set(false);
      this.confirmRefund.set(false);
      this.confirmCash.set(false);
      if (clearNote) {
        this.note.set('');
      }
    } catch (e) {
      const p = e as Partial<ApiProblem> | null;
      this.error.set(p?.detail ?? (p?.status === 403 ? 'Only an admin can do that.' : 'That could not be saved. Reload the page and try again.'));
    } finally {
      this.busy.set(false);
    }
  }
}
