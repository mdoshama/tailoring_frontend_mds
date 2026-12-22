import type { PDFFont, PDFPage } from 'pdf-lib';
import { Order, percent } from '../../core/api/order.service';
import { usd } from '../../core/config/money';
import { SITE_INFO } from '../../core/config/site-info';

/** US Letter, in points. */
const W = 612, H = 792, M = 48;
const INK = [0.11, 0.11, 0.12] as const, SOFT = [0.43, 0.43, 0.45] as const, LINE = [0.85, 0.85, 0.87] as const;
const DATE = new Intl.DateTimeFormat('en-US', { dateStyle: 'long' });

/** What a receipt needs of an order: the customer's own view, or the one an admin has (never a tailor's, which has no prices). */
export type ReceiptOrder = Pick<Order, 'orderNumber' | 'status' | 'placedAt' | 'contact' | 'payment' | 'items'>;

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

/**
 * The order's bill as a PDF: who sold it, who bought it, every garment with its lines, sales tax, delivery,
 * the total and whether it has been paid. Made in the browser from the order on screen; nothing is sent anywhere.
 */
export async function receiptPdf(order: ReceiptOrder): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const known = new Set(regular.getCharacterSet());
  /** Characters the built-in fonts cannot draw become "?", so an unusual name never stops the receipt being made. */
  const clean = (s: string | null | undefined): string =>
    [...(s ?? '').replace(/\s+/g, ' ').trim()].map((ch) => (known.has(ch.codePointAt(0) ?? 0) ? ch : '?')).join('');
  const title = receiptTitle(order);
  doc.setTitle(`${clean(order.orderNumber)} ${title.toLowerCase()}`);
  doc.setCreator(SITE_INFO.brandName);

  let page: PDFPage = doc.addPage([W, H]);
  let y = H - M;
  const text = (s: string, x: number, at: number, size: number, font: PDFFont = regular, colour: readonly [number, number, number] = INK): void =>
    page.drawText(s, { x, y: at, size, font, color: rgb(...colour) });
  const right = (s: string, at: number, size: number, font: PDFFont = regular, colour: readonly [number, number, number] = INK): void =>
    text(s, W - M - font.widthOfTextAtSize(s, size), at, size, font, colour);
  const rule = (at: number, thickness = 0.6): void =>
    page.drawLine({ start: { x: M, y: at }, end: { x: W - M, y: at }, thickness, color: rgb(...LINE) });
  const room = (need: number): void => {
    if (y - need < M + 30) {
      page = doc.addPage([W, H]);
      y = H - M;
    }
  };
  /** Cuts a line that is too wide for its column, ending it with "...". */
  const fit = (s: string, width: number, size: number, font: PDFFont): string => {
    let out = s;
    while (out.length > 4 && font.widthOfTextAtSize(out, size) > width) {
      out = `${out.slice(0, -4).trimEnd()}...`;
    }
    return out;
  };

  // ----- who sold it, and what this paper is -----
  text(clean(SITE_INFO.legalName || SITE_INFO.brandName), M, y - 12, 15, bold);
  right(title.toUpperCase(), y - 10, 11, bold, SOFT);
  y -= 30;
  const a = SITE_INFO.address;
  const seller = [a.street, [a.city, a.state, a.postalCode].filter(Boolean).join(', '), SITE_INFO.phone, SITE_INFO.email, SITE_INFO.website.replace(/^https?:\/\//, '')]
    .filter(Boolean);
  for (const line of seller) {
    text(clean(line), M, y, 9.5, regular, SOFT);
    y -= 13;
  }
  y -= 10;
  rule(y);
  y -= 26;

  // ----- the order and the customer, side by side -----
  const top = y;
  const facts: [string, string][] = [['Order', clean(order.orderNumber)], ['Date', DATE.format(new Date(order.placedAt))]];
  for (const [name, value] of facts) {
    text(name.toUpperCase(), M, y, 7.5, bold, SOFT);
    text(value, M, y - 14, 12, bold);
    y -= 38;
  }
  const c = order.contact;
  const x2 = M + 250;
  let y2 = top;
  text('BILLED AND DELIVERED TO', x2, y2, 7.5, bold, SOFT);
  const buyer = [c.name, c.line1, c.line2, c.line1 ? `${c.city ?? ''}, ${c.region ?? ''} ${c.postalCode ?? ''}`.trim() : null, c.line1 ? c.country : null, c.phone, c.email]
    .filter((l): l is string => !!l);
  for (const line of buyer) {
    y2 -= 14;
    text(fit(clean(line), W - M - x2, 10.5, regular), x2, y2, 10.5);
  }
  y = Math.min(y, y2 - 16);

  // ----- the garments -----
  rule(y, 1);
  y -= 16;
  text('DESCRIPTION', M, y, 7.5, bold, SOFT);
  right('AMOUNT (USD)', y, 7.5, bold, SOFT);
  y -= 8;
  rule(y);
  for (const row of receiptRows(order)) {
    room(row.heading ? 40 : 16);
    if (row.heading) {
      y -= 22;
      text(fit(clean(row.text), W - 2 * M - 110, 11.5, bold), M, y, 11.5, bold);
      right(row.amount, y, 11.5, bold);
    } else {
      y -= 15;
      text(fit(clean(row.text), W - 2 * M - 130, 9.5, regular), M + 12, y, 9.5, regular, SOFT);
      right(row.amount, y, 9.5, regular, SOFT);
    }
  }
  y -= 14;
  rule(y, 1);

  // ----- what it comes to -----
  const p = order.payment;
  const sums: [string, string][] = [['Subtotal', usd(p.subtotal)]];
  if (p.discount > 0) {
    sums.push(['Discount', `- ${usd(p.discount)}`]);
  }
  if (p.tax > 0) {
    sums.push([p.taxRatePercent ? `Sales tax (${percent(p.taxRatePercent)})` : 'Sales tax', usd(p.tax)]);
  }
  sums.push(['Delivery', p.shipping > 0 ? usd(p.shipping) : 'Free']);
  room(sums.length * 17 + 70);
  const labelX = W - M - 230;
  for (const [name, value] of sums) {
    y -= 17;
    text(name, labelX, y, 10.5, regular, SOFT);
    right(value, y, 10.5);
  }
  y -= 10;
  page.drawLine({ start: { x: labelX, y }, end: { x: W - M, y }, thickness: 0.6, color: rgb(...LINE) });
  y -= 22;
  text(p.status === 'UNPAID' ? 'Total due' : 'Total', labelX, y, 13, bold);
  right(usd(p.total), y, 13, bold);
  y -= 22;
  right(paymentLine(order), y, 10, regular, SOFT);

  // ----- footer on every page -----
  const pages = doc.getPages();
  pages.forEach((pg, i) => {
    page = pg;
    rule(M + 16);
    text('All prices are in US dollars. Thank you for your order.', M, M, 8.5, regular, SOFT);
    right(`${clean(order.orderNumber)} · Page ${i + 1} of ${pages.length}`, M, 8.5, regular, SOFT);
  });
  return doc.save();
}

/** Makes the receipt and hands it to the browser as a file to save. */
export async function downloadReceipt(order: ReceiptOrder): Promise<void> {
  const bytes = await receiptPdf(order);
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${order.orderNumber.replace(/[^A-Za-z0-9-]/g, '')}-${receiptTitle(order).toLowerCase().replace(/[^a-z]+/g, '-').replace(/-$/, '')}.pdf`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
