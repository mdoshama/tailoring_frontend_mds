import type { PDFFont, PDFImage, PDFPage } from 'pdf-lib';
import { ORDER_STATUS_LABEL, OrderItem, OrderOption } from '../../../core/api/order.service';
import { DeskOrder } from '../admin-desk.service';
import { GarmentPicture } from '../../design/stage/garment-picture';
import { fromCm } from '../../design/measure/measurements';
import { hasSizeAllowance, splitOptions } from './cutting-list';

/** US Letter, in points. */
const W = 612, H = 792, M = 42;
const INK = [0.11, 0.11, 0.12] as const, SOFT = [0.43, 0.43, 0.45] as const, LINE = [0.85, 0.85, 0.87] as const;
const DATE = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' });

/** Characters the built-in PDF fonts cannot draw become "?", so an unusual name never stops the sheet being made. */
export function printable(text: string, known: ReadonlySet<number>): string {
  return [...text.replace(/\s+/g, ' ').trim()].map((ch) => (known.has(ch.codePointAt(0) ?? 0) ? ch : '?')).join('');
}

/** Breaks text into lines no wider than the given width. A single over-long word is cut. */
export function wrap(text: string, width: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  let line = '';
  for (let word of text.split(' ').filter(Boolean)) {
    while (measure(word) > width && word.length > 1) {
      let n = word.length - 1;
      while (n > 1 && measure(word.slice(0, n)) > width) n--;
      if (line) { lines.push(line); line = ''; }
      lines.push(word.slice(0, n));
      word = word.slice(n);
    }
    const next = line ? `${line} ${word}` : word;
    if (line && measure(next) > width) { lines.push(line); line = word; } else { line = next; }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * The workshop job sheet as a PDF: every garment of the order, what to make and to what measurements, with its pictures.
 * It is for the person cutting and sewing, so it never carries the customer's name or contact details,
 * prices or payment, whoever downloads it. The order number is what ties the garment to the customer.
 * Made in the browser from the order already on screen; nothing is sent anywhere.
 */
export async function jobSheetPdf(order: DeskOrder, pictures: readonly (readonly GarmentPicture[])[]): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const known = new Set(regular.getCharacterSet());
  const clean = (s: string | null | undefined): string => printable(s ?? '', known);
  doc.setTitle(`${clean(order.orderNumber)} job sheet`);
  doc.setCreator('MDs Bespoke Tailor');
  // One list of pictures per garment, in the order's own order; a garment with none simply has none.
  const images = await Promise.all(pictures.map((shots) => Promise.all(shots.map((p) => doc.embedJpg(p.url)))));

  let page: PDFPage = doc.addPage([W, H]);
  let y = H - M;
  const text = (s: string, x: number, at: number, size: number, font: PDFFont = regular, colour: readonly [number, number, number] = INK): void =>
    page.drawText(s, { x, y: at, size, font, color: rgb(...colour) });
  const rule = (at: number): void => page.drawLine({ start: { x: M, y: at }, end: { x: W - M, y: at }, thickness: 0.6, color: rgb(...LINE) });
  /** Starts a new page when fewer than `need` points are left. */
  const room = (need: number): void => {
    if (y - need < M + 24) {
      page = doc.addPage([W, H]);
      y = H - M;
    }
  };
  const heading = (s: string): void => {
    room(44);
    y -= 22;
    text(s.toUpperCase(), M, y, 8.5, bold, SOFT);
    y -= 7;
    rule(y);
    y -= 4;
  };
  const paragraph = (s: string, size = 10.5): void => {
    for (const line of wrap(clean(s), W - 2 * M, (t) => regular.widthOfTextAtSize(t, size))) {
      room(size + 5);
      y -= size + 4;
      text(line, M, y, size);
    }
  };

  // ----- who and what -----
  text('MDs Bespoke Tailor', M, y - 9, 10, bold);
  const tag = 'JOB SHEET';
  text(tag, W - M - bold.widthOfTextAtSize(tag, 10), y - 9, 10, bold, SOFT);
  y -= 46;
  text(clean(order.orderNumber), M, y, 28, bold);
  y -= 22;
  const facts: [string, string][] = [
    ['Placed', DATE.format(new Date(order.placedAt))],
    ['Step', ORDER_STATUS_LABEL[order.status]],
    ['Tailor', clean(order.desk?.assignee?.name) || 'Not given to anyone yet'],
  ];
  const factW = (W - 2 * M) / facts.length;
  facts.forEach(([name, value], i) => {
    text(name.toUpperCase(), M + i * factW, y, 7.5, bold, SOFT);
    text(wrap(value, factW - 8, (t) => regular.widthOfTextAtSize(t, 10.5))[0] ?? '', M + i * factW, y - 14, 10.5);
  });
  y -= 26;
  rule(y);

  for (const [index, item] of order.items.entries()) {
    // Each garment after the first starts its own page: the pages may go to different benches.
    if (index > 0) {
      page = doc.addPage([W, H]);
      y = H - M + 14;
    }
    room(60);
    y -= 26;
    if (order.items.length > 1) {
      text(`GARMENT ${index + 1} OF ${order.items.length}`, M, y + 20, 7.5, bold, SOFT);
    }
    text(clean(item.title), M, y, 15, bold);
    y -= 12;
    y = drawPicturesAndMeasurements(item, pictures[index] ?? [], images[index] ?? []);
    const parts = splitOptions(item);
    heading('Cutting list');
    drawOptions(parts.cutting);
    if (hasSizeAllowance(item)) {
      paragraph('Larger or taller than a regular size: extra cloth is allowed for. Check the measurements against the height and weight before cutting.', 9.5);
    }
    heading('Design');
    drawOptions(parts.design);
  }

  if (order.note) {
    heading("Customer's note");
    paragraph(order.note);
  }
  const notes = (order.desk?.events ?? []).filter((e) => e.byStaff && e.message && (e.kind === 'NOTE' || e.kind === 'STATUS'));
  if (notes.length) {
    heading('Workshop notes');
    for (const n of notes) {
      paragraph(`${DATE.format(new Date(n.at))}, ${n.actorName}: ${n.message}`);
    }
  }

  // ----- footer on every page -----
  const pages = doc.getPages();
  const printed = `${clean(order.orderNumber)} · Made ${DATE.format(new Date())}`;
  pages.forEach((p, i) => {
    page = p;
    rule(M + 14);
    text('Check every measurement against this sheet before cutting.', M, M, 8.5, regular, SOFT);
    const right = `${printed} · Page ${i + 1} of ${pages.length}`;
    text(right, W - M - regular.widthOfTextAtSize(right, 8.5), M, 8.5, regular, SOFT);
  });
  return doc.save();

  /** Pictures on the left, measurements beside them. Returns the new height. */
  function drawPicturesAndMeasurements(item: OrderItem, shots: readonly GarmentPicture[], drawn: readonly PDFImage[]): number {
    const gap = 8, picW = 116, picH = Math.round((picW * 628) / 444);
    const leftW = shots.length ? shots.length * picW + (shots.length - 1) * gap + 18 : 0;
    const rows = item.measurementMode === 'FITTING' ? 2 : item.measurements.length;
    room(Math.max(shots.length ? picH + 20 : 0, rows * 27 + 24));
    const start = y;
    shots.forEach((shot, i) => {
      const x = M + i * (picW + gap);
      page.drawImage(drawn[i], { x, y: start - picH, width: picW, height: picH });
      text(shot.label, x, start - picH - 12, 8.5, regular, SOFT);
    });
    const x = M + leftW;
    let at = start - 9;
    text('MEASUREMENTS', x, at, 8.5, bold, SOFT);
    if (item.measurementMode === 'FITTING') {
      at -= 18;
      text('To be taken at a fitting.', x, at, 11, bold);
      at -= 14;
      text('Do not cut until they are on the order.', x, at, 9.5, regular, SOFT);
    } else {
      for (const m of item.measurements) {
        at -= 27;
        text(clean(m.name), x, at + 10, 8, regular, SOFT);
        const inches = `${fromCm(m.valueCm, 'in')} in`;
        text(inches, x, at - 3, 12, bold);
        text(`${fromCm(m.valueCm, 'cm')} cm`, x + bold.widthOfTextAtSize(inches, 12) + 8, at - 3, 10, regular, SOFT);
      }
      at -= 16;
      text(`Entered by the customer in ${item.measurementUnit === 'IN' ? 'inches' : 'centimetres'}.`, x, at, 8, regular, SOFT);
    }
    return Math.min(shots.length ? start - picH - 18 : start, at - 6);
  }

  /** Every choice, in two columns. */
  function drawOptions(options: readonly OrderOption[]): void {
    const colW = (W - 2 * M - 20) / 2, nameW = 118;
    const cells = options.map((o) => ({
      name: wrap(clean(o.name), nameW - 6, (t) => regular.widthOfTextAtSize(t, 8.5)),
      value: wrap(clean(o.label), colW - nameW, (t) => bold.widthOfTextAtSize(t, 10)),
    }));
    for (let i = 0; i < cells.length; i += 2) {
      const pair = cells.slice(i, i + 2);
      const lines = Math.max(...pair.map((c) => Math.max(c.name.length, c.value.length)));
      room(lines * 12 + 8);
      pair.forEach((c, col) => {
        const x = M + col * (colW + 20);
        c.name.forEach((l, n) => text(l, x, y - 12 - n * 12, 8.5, regular, SOFT));
        c.value.forEach((l, n) => text(l, x + nameW, y - 12 - n * 12, 10, bold));
      });
      y -= lines * 12 + 6;
      page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.4, color: rgb(...LINE) });
    }
  }
}
