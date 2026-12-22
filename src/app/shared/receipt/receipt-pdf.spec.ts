import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { ReceiptOrder, paymentLine, receiptPdf, receiptRows, receiptTitle } from './receipt-pdf';

const order = (items: number, over: Partial<ReceiptOrder['payment']> = {}, status: ReceiptOrder['status'] = 'SUBMITTED'): ReceiptOrder => ({
  orderNumber: 'MDS-1042', status, placedAt: '2026-12-21T18:00:00Z',
  contact: { name: 'Asha Rai', email: 'asha@example.com', phone: '+1 760 555 0100', line1: '1 Main St', line2: null, city: 'Oceanside', region: 'CA', postalCode: '92054', country: 'US' },
  payment: { status: 'UNPAID', method: 'CASH', subtotal: 1830, tax: 141.83, shipping: 25, discount: 0, total: 1996.83, paidAt: null, taxRatePercent: 7.75,
    stripePaymentIntent: null, refundable: false, cashReceivable: false, ...over },
  items: Array.from({ length: items }, (_, i) => ({
    id: String(i), garment: 'JACKET', title: `Bespoke jacket ${i + 1}`, measurementMode: 'FITTING' as const, measurementUnit: 'IN' as const, options: [], measurements: [],
    priceLines: [{ label: 'Cloth, 2.25 m', amount: 225 }, { label: 'Fused', amount: 0 }, { label: 'Making', amount: 400 }], total: 625,
  })),
});

describe('receipt', () => {
  it('is an invoice until the money is taken, then a receipt', () => {
    expect(receiptTitle(order(1))).toBe('Invoice');
    expect(receiptTitle(order(1, { status: 'PAID' }))).toBe('Receipt');
    expect(receiptTitle(order(1, { status: 'REFUNDED' }))).toBe('Receipt (refunded)');
  });

  it('says where the money stands', () => {
    expect(paymentLine(order(1))).toBe('To be paid in cash when the order is delivered.');
    expect(paymentLine(order(1, { status: 'PAID', paidAt: '2027-01-15T20:00:00Z' }))).toMatch(/^Paid in cash on January 15, 2027\.$/);
    expect(paymentLine(order(1, {}, 'CANCELLED'))).toBe('This order was cancelled. Nothing is owed.');
  });

  it('lists every garment with its lines, an included line as Included', () => {
    expect(receiptRows(order(2)).map((r) => `${r.heading ? '#' : ' '}${r.text}=${r.amount}`)).toEqual([
      '#Bespoke jacket 1=$625', ' Cloth, 2.25 m=$225', ' Fused=Included', ' Making=$400',
      '#Bespoke jacket 2=$625', ' Cloth, 2.25 m=$225', ' Fused=Included', ' Making=$400',
    ]);
  });

  it('makes a one-page PDF for an ordinary order and runs on for a full bag', async () => {
    const one = await PDFDocument.load(await receiptPdf(order(2)));
    expect(one.getPageCount()).toBe(1);
    expect(one.getTitle()).toBe('MDS-1042 invoice');
    const many = await PDFDocument.load(await receiptPdf(order(20)));
    expect(many.getPageCount()).toBeGreaterThan(1);
  });

  it('survives a name the PDF font cannot draw', async () => {
    const o = order(1);
    const pdf = await PDFDocument.load(await receiptPdf({ ...o, contact: { ...o.contact, name: 'राम थापा' } }));
    expect(pdf.getPageCount()).toBe(1);
  });
});
