import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { DeskOrder } from '../admin-desk.service';
import { jobSheetPdf, printable, wrap } from './job-sheet-pdf';

const order = (options: number, note = 'Sleeves a little short, please.'): DeskOrder => ({
  id: '1', orderNumber: 'MDS-1008', status: 'SUBMITTED', currency: 'USD', total: null, placedAt: '2026-11-29T16:20:00Z', updatedAt: '2026-11-29T16:20:00Z',
  editable: true, contact: null, note,
  payment: null,
  desk: null,
  items: [{
    garment: 'JACKET', title: 'Bespoke jacket in Navy twill', measurementMode: 'OWN', measurementUnit: 'IN',
    options: Array.from({ length: options }, (_, i) => ({ key: `k${i}`, name: `Choice ${i}`, value: 'v', label: `Value ${i}`, referenceId: null })),
    measurements: [{ code: 'chest', name: 'Chest', valueCm: 101.6 }, { code: 'waist', name: 'Waist', valueCm: 86.4 }],
    priceLines: [{ label: 'Making', amount: 450 }], total: 656,
  }],
} as DeskOrder);

describe('job sheet PDF', () => {
  it('replaces characters the PDF font cannot draw', () => {
    const known = new Set([...'Rm Thapa'].map((c) => c.codePointAt(0) as number));
    expect(printable('  Rom\n Thapa ', known)).toBe('R?m Thapa');
    expect(printable('राम', known)).toBe('???');
  });

  it('wraps to the width and cuts a word that is too long on its own', () => {
    const lines = wrap('one two three abcdefghijklmnop', 8, (s) => s.length);
    expect(lines.every((l) => l.length <= 8)).toBe(true);
    expect(lines.join('').replace(/ /g, '')).toBe('onetwothreeabcdefghijklmnop');
  });

  it('makes a one-page sheet for an ordinary order, without pictures', async () => {
    const pdf = await PDFDocument.load(await jobSheetPdf(order(20), []));
    expect(pdf.getPageCount()).toBe(1);
    expect(pdf.getTitle()).toBe('MDS-1008 job sheet');
  });

  it('goes on to more pages when there is a lot to say, and survives words it cannot print', async () => {
    const pdf = await PDFDocument.load(await jobSheetPdf(order(140, 'राम थापा'), []));
    expect(pdf.getPageCount()).toBeGreaterThan(1);
  });

  it('gives every garment of an order its own page', async () => {
    const one = order(6);
    const two = { ...one, items: [one.items[0], { ...one.items[0], title: 'Bespoke trousers in Navy twill' }] } as DeskOrder;
    const pdf = await PDFDocument.load(await jobSheetPdf(two, [[], []]));
    expect(pdf.getPageCount()).toBe(2);
  });
});
