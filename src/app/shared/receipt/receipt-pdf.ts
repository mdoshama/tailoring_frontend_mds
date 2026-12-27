import { ORDER_STATUS_LABEL, Order, OrderItem, paymentLabel, percent } from '../../core/api/order.service';
import { usd } from '../../core/config/money';
import { SITE_INFO, addressLines } from '../../core/config/site-info';
import { designSections, glance } from '../../features/checkout/order-lines';
import { fromCm } from '../../features/design/measure/measurements';
import { GOLD, INK, M, Paper, SOFT, TINT, W, WHITE } from '../pdf/pdf-kit';

const DATE = new Intl.DateTimeFormat('en-US', { dateStyle: 'long' });

/** What a receipt needs of an order: the customer's own view, or the one an admin has (never a tailor's, which has no prices). */
export type ReceiptOrder = Pick<Order, 'orderNumber' | 'status' | 'placedAt' | 'contact' | 'payment' | 'items'>;
/** A picture of a garment for the paper: a JPEG as a data: address. */
export interface ReceiptPicture { url: string; width: number; height: number }

/** "Receipt" once the money has been taken, "Invoice" while it is still to pay. */
export function receiptTitle(order: Pick<Order, 'payment'>): string {
  return order.payment.status === 'PAID' ? 'Receipt' : order.payment.status === 'REFUNDED' ? 'Receipt (refunded)' : 'Invoice';
}

/** One line under the total saying where the money stands. */
export function paymentLine(order: Pick<Order, 'payment' | 'status'>): string {
  const p = order.payment;
  const when = p.paidAt ? ` on ${DATE.format(new Date(p.paidAt))}` : '';
  if (order.status === 'CANCELLED' && p.status === 'UNPAID') {
    return 'This order was cancelled. Nothing is owed.';
  }
  if (p.status === 'PAID') {
    return p.method === 'CASH' ? `Paid in cash${when}.` : `Paid by card${when}.`;
  }
  if (p.status === 'REFUNDED') {
    return 'This payment has been refunded in full.';
  }
  return p.method === 'CASH' ? 'To be paid in cash when the order is delivered.' : 'Not paid yet.';
}

/** The rows of the receipt's table: every garment with the lines of its bill, as text. */
export function receiptRows(order: Pick<Order, 'items'>): { text: string; amount: string; heading: boolean }[] {
  return order.items.flatMap((item) => [
    { text: item.title, amount: usd(item.total), heading: true },
    ...item.priceLines.map((l) => ({ text: l.label, amount: l.amount > 0 ? usd(l.amount) : 'Included', heading: false })),
  ]);
}

/** True when there is something to say about how a garment is made beyond its bill. */
function hasDesign(item: OrderItem): boolean {
  return item.garment !== 'ACCESSORY' && (item.options.length > 0 || item.measurements.length > 0);
}

/**
 * The customer's paper for an order: an invoice while it is to pay, a receipt once paid.
 * Page one is the bill: who sold it, the order, where it goes, how it is paid, every garment with the lines of its
 * price, sales tax, delivery and the total. After it comes "Your order in detail": each garment with its picture,
 * every choice in its part, and the measurements it is cut to.
 * `pictures` holds one list for each garment, in the order's own order; without them the paper is made all the same.
 * Made in the browser from the order on screen; nothing is sent anywhere.
 */
export async function receiptPdf(order: ReceiptOrder, pictures: readonly (readonly ReceiptPicture[])[] = []): Promise<Uint8Array> {
  const title = receiptTitle(order);
  const p = await Paper.open(`${order.orderNumber} ${title.toLowerCase()}`, `${title} · ${order.orderNumber}`);
  const images = await Promise.all(order.items.map((_, i) => Promise.all((pictures[i] ?? []).slice(0, 4).map((shot) => p.doc.embedJpg(shot.url).catch(() => null)))));
  const pay = order.payment;

  // ----- who sold it, and what this paper is -----
  const seller = [addressLines().join(', '), [SITE_INFO.phone, SITE_INFO.email].filter(Boolean).join('  ·  ')].filter(Boolean);
  p.band(title, order.orderNumber, seller);

  // ----- the order, where it goes, how it is paid -----
  const c = order.contact;
  const to = [c.name, c.line1 ? [c.line1, c.line2].filter(Boolean).join(', ') : '', c.line1 ? `${c.city ?? ''}, ${c.region ?? ''} ${c.postalCode ?? ''} ${c.country ?? ''}`.trim() : '', c.phone ?? '', c.email ?? '']
    .filter((l): l is string => !!l);
  p.facts([
    { label: 'Order', lines: [order.orderNumber, DATE.format(new Date(order.placedAt)), `Status: ${ORDER_STATUS_LABEL[order.status]}`, `${order.items.length} ${order.items.length === 1 ? 'item' : 'items'}`] },
    { label: 'Billed and delivered to', lines: to.length ? to : ['Given at checkout'] },
    { label: 'Payment', lines: [usd(pay.total), pay.method ? paymentLabel(pay.status, pay.method) : 'Not placed yet', pay.method === 'CARD' ? 'Card, through Stripe' : pay.method === 'CASH' ? 'Cash' : '', 'US dollars'].filter(Boolean) },
  ]);

  // ----- the bill -----
  p.box(M, p.y, W - 2 * M, 20, INK);
  p.text('DESCRIPTION', M + 12, p.y - 13.5, 7.5, p.bold, WHITE);
  p.right('AMOUNT (USD)', p.y - 13.5, 7.5, p.bold, WHITE, W - M - 12);
  p.y -= 20;
  for (const item of order.items) {
    const facts = glance(item).map((r) => `${r.name}: ${r.value}`).join('   ·   ');
    const summary = facts ? p.lines(facts, W - 2 * M - 150, 8.5).slice(0, 2) : [];
    p.room(30 + summary.length * 11 + item.priceLines.length * 13.5);
    p.y -= 20;
    p.text(p.fit(p.clean(item.title), W - 2 * M - 130, 11.5, p.bold), M + 12, p.y, 11.5, p.bold);
    p.right(usd(item.total), p.y, 11.5, p.bold, INK, W - M - 12);
    for (const line of summary) {
      p.y -= 11.5;
      p.text(line, M + 12, p.y, 8.5, p.regular, SOFT);
    }
    p.y -= 4;
    for (const l of item.priceLines) {
      p.y -= 13.5;
      p.text(p.fit(p.clean(l.label), W - 2 * M - 160, 9.5), M + 24, p.y, 9.5, p.regular, SOFT);
      p.right(l.amount > 0 ? usd(l.amount) : 'Included', p.y, 9.5, p.regular, SOFT, W - M - 12);
    }
    p.y -= 10;
    p.rule(p.y);
  }

  // ----- what it comes to -----
  const sums: [string, string][] = [['Subtotal', usd(pay.subtotal)]];
  if (pay.discount > 0) {
    sums.push(['Discount', `- ${usd(pay.discount)}`]);
  }
  if (pay.tax > 0) {
    sums.push([pay.taxRatePercent ? `Sales tax (${percent(pay.taxRatePercent)})` : 'Sales tax', usd(pay.tax)]);
  }
  sums.push(['Delivery', pay.shipping > 0 ? usd(pay.shipping) : 'Free']);
  const boxW = 250, boxH = sums.length * 16 + 62;
  p.room(boxH + 24);
  p.y -= 14;
  const x = W - M - boxW;
  p.box(x, p.y, boxW, boxH, TINT);
  let at = p.y - 8;
  for (const [name, value] of sums) {
    at -= 16;
    p.text(name, x + 14, at, 10, p.regular, SOFT);
    p.right(value, at, 10, p.regular, INK, W - M - 14);
  }
  at -= 10;
  p.rule(at, x + 14, W - M - 14);
  at -= 22;
  p.text(pay.status === 'UNPAID' ? 'Total due' : 'Total', x + 14, at, 13, p.bold);
  p.right(usd(pay.total), at, 15, p.bold, INK, W - M - 14);
  // Where the money stands, said beside the total.
  p.lines(paymentLine(order), x - M - 20, 10).forEach((line, i) => p.text(line, M, p.y - 24 - i * 14, 10, i === 0 ? p.bold : p.regular, i === 0 ? INK : SOFT));
  p.text('Your tailor checks every detail and contacts you before any cloth is cut.', M, p.y - 24 - 30, 8.5, p.regular, SOFT);
  p.y -= boxH + 8;

  // ----- every garment as it will be made -----
  const detailed = order.items.map((item, i) => ({ item, shots: images[i] ?? [] })).filter(({ item }) => hasDesign(item));
  detailed.forEach(({ item, shots }, n) => {
    p.newPage();
    p.label(`Your order in detail${detailed.length > 1 ? `  ·  ${n + 1} of ${detailed.length}` : ''}`, M, p.y, GOLD);
    p.y -= 22;
    p.text(p.fit(p.clean(item.title), W - 2 * M, 17, p.bold), M, p.y, 17, p.bold);
    p.y -= 14;

    const drawn = shots.filter((s): s is NonNullable<typeof s> => !!s);
    if (drawn.length) {
      const gap = 8, w = (W - 2 * M - gap * 3) / 4, h = (w * 628) / 444;
      drawn.forEach((img, k) => p.image(img, M + k * (w + gap), p.y, w, h));
      p.y -= h + 6;
    }

    p.heading('At a glance');
    p.grid(glance(item).map((r) => ({ name: r.name, value: r.value })), 2);
    for (const section of designSections(item)) {
      p.heading(section.title, 60);
      p.grid(section.rows, 3, 76, 9);
    }
    if (item.measurementMode === 'OWN' && item.measurements.length) {
      p.heading('Measurements', 60);
      const unit = item.measurementUnit === 'IN' ? 'in' : 'cm';
      p.grid(item.measurements.map((m) => ({ name: m.name, value: `${fromCm(m.valueCm, unit)} ${unit}` })), 4, 62, 9.5);
    }
  });

  p.footers('All prices are in US dollars. Thank you for your order.', order.orderNumber);
  return p.save();
}

/** Makes the receipt and hands it to the browser as a file to save. */
export async function downloadReceipt(order: ReceiptOrder, pictures: readonly (readonly ReceiptPicture[])[] = []): Promise<void> {
  const bytes = await receiptPdf(order, pictures);
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${order.orderNumber.replace(/[^A-Za-z0-9-]/g, '')}-${receiptTitle(order).toLowerCase().replace(/[^a-z]+/g, '-').replace(/-$/, '')}.pdf`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
