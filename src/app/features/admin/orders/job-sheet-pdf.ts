import { ORDER_STATUS_LABEL, OrderItem, OrderOption } from '../../../core/api/order.service';
import { fromCm } from '../../design/measure/measurements';
import { GarmentPicture } from '../../design/stage/garment-picture';
import { GOLD, INK, M, Paper, SOFT, TINT, W } from '../../../shared/pdf/pdf-kit';
import { DeskOrder } from '../admin-desk.service';
import { hasSizeAllowance, splitOptions } from './cutting-list';

export { printable, wrap } from '../../../shared/pdf/pdf-kit';

const DATE = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' });
/** The cutting-list lines a cutter must not misread: how much to cut. */
const TO_CUT: readonly string[] = ['clothCut', 'liningCut', 'quantity'];

/**
 * A garment's design choices in the parts the studio asked them in ("Lapels: Width" is "Width" under "Lapels"),
 * in the order they were made. Choices that belong to no part come first, under "General".
 */
export function designParts(options: readonly OrderOption[]): { title: string; rows: { name: string; value: string }[] }[] {
  const parts: { title: string; rows: { name: string; value: string }[] }[] = [];
  const add = (title: string, name: string, value: string) => {
    let part = parts.find((x) => x.title === title);
    if (!part) {
      parts.push((part = { title, rows: [] }));
    }
    part.rows.push({ name, value });
  };
  options.filter((o) => o.name.indexOf(': ') <= 0).forEach((o) => add('General', o.name, o.label));
  options.filter((o) => o.name.indexOf(': ') > 0).forEach((o) => add(o.name.slice(0, o.name.indexOf(': ')), o.name.slice(o.name.indexOf(': ') + 2), o.label));
  return parts;
}

/**
 * The workshop job sheet as a PDF: every garment of the order, what to make and to what measurements, with its
 * pictures, and a line to sign as each stage is done. It is for the person cutting and sewing, so it never carries
 * the customer's name or contact details, prices or payment, whoever downloads it. The order number is what ties
 * the garment to the customer. Made in the browser from the order already on screen; nothing is sent anywhere.
 */
export async function jobSheetPdf(order: DeskOrder, pictures: readonly (readonly GarmentPicture[])[],
  workerNames: ReadonlyMap<string, string> = new Map()): Promise<Uint8Array> {
  // An order can be split, so each garment is listed with its own worker.
  const made = order.items.filter((i) => i.garment !== 'ACCESSORY')
    .map((i) => `${i.title}: ${i.workerId ? workerNames.get(i.workerId) ?? 'Former worker' : 'nobody yet'}`);
  const p = await Paper.open(`${order.orderNumber} job sheet`, `Job sheet · ${order.orderNumber}`);
  // One list of pictures per garment, in the order's own order; a garment with none simply has none.
  const images = await Promise.all(pictures.map((shots) => Promise.all(shots.map((shot) => p.doc.embedJpg(shot.url)))));
  const garments = order.items.filter((i) => i.garment !== 'ACCESSORY').length;

  p.band('Job sheet', order.orderNumber, ['Workshop copy: what to make, and to what measurements.']);
  p.facts([
    { label: 'Placed', lines: [DATE.format(new Date(order.placedAt))] },
    { label: 'Step', lines: [ORDER_STATUS_LABEL[order.status]] },
    { label: 'Made by', lines: made.length ? made : ['Nothing to make'] },
    { label: 'To make', lines: [garments === 1 ? '1 garment' : `${garments} garments`].concat(order.items.length > garments ? [`and ${order.items.length - garments} to pack`] : []) },
  ]);

  for (const [index, item] of order.items.entries()) {
    // Each garment after the first starts its own page: the pages may go to different benches.
    if (index > 0) {
      p.newPage();
    }
    if (order.items.length > 1) {
      p.label(`${item.garment === 'ACCESSORY' ? 'Item' : 'Garment'} ${index + 1} of ${order.items.length}`, M, p.y, GOLD);
      p.y -= 8;
    }
    p.y -= 14;
    p.text(p.fit(p.clean(item.title), W - 2 * M, 16, p.bold), M, p.y, 16, p.bold);
    p.y -= 10;

    if (item.garment === 'ACCESSORY') {
      // Bought ready-made: nothing to cut or measure, only to pack with the order.
      p.heading('To pack with the order');
      p.grid(item.options.map((o) => ({ name: o.name, value: o.label, strong: o.key === 'quantity' })), 2);
      continue;
    }

    drawPictures(pictures[index] ?? [], images[index] ?? []);
    drawMeasurements(item);

    const parts = splitOptions(item);
    if (parts.cutting.length) {
      p.heading('Cutting list');
      p.grid(parts.cutting.map((o) => ({ name: o.name, value: o.label, strong: TO_CUT.includes(o.key) })), 2);
      if (hasSizeAllowance(item)) {
        p.y -= 2;
        p.paragraph('Larger or taller than a regular size: extra cloth is allowed for. Check the measurements against the height and weight before cutting.', 9, SOFT);
      }
    }
    for (const part of designParts(parts.design)) {
      p.heading(part.title === 'General' ? 'Design' : part.title, 56);
      p.grid(part.rows, 2);
    }
    signOff();
  }

  if (order.note) {
    p.heading("Customer's note");
    p.paragraph(order.note);
  }
  const notes = (order.desk?.events ?? []).filter((e) => e.byStaff && e.message && (e.kind === 'NOTE' || e.kind === 'STATUS'));
  if (notes.length) {
    p.heading('Workshop notes');
    for (const n of notes) {
      p.paragraph(`${DATE.format(new Date(n.at))}, ${n.actorName}: ${n.message}`);
    }
  }

  p.footers('Check every measurement against this sheet before cutting.', `${order.orderNumber}  ·  Made ${DATE.format(new Date())}`);
  return p.save();

  /** The garment's pictures in rows of up to six (every view of a suit fits one row), each with what it shows under it. */
  function drawPictures(shots: readonly GarmentPicture[], drawn: readonly Awaited<ReturnType<typeof p.doc.embedJpg>>[]): void {
    if (!shots.length) {
      return;
    }
    const perRow = Math.min(6, shots.length), gap = 8;
    const w = Math.min(112, (W - 2 * M - gap * (perRow - 1)) / perRow), h = (w * 628) / 444;
    for (let i = 0; i < shots.length; i += perRow) {
      p.room(h + 22);
      shots.slice(i, i + perRow).forEach((shot, k) => {
        const x = M + k * (w + gap);
        p.box(x, p.y, w, h, TINT);
        p.image(drawn[i + k], x, p.y, w, h);
        p.text(p.fit(p.clean(shot.label), w, 8), x, p.y - h - 10, 8, p.regular, SOFT);
      });
      p.y -= h + 18;
    }
  }

  /** The measurements in a tinted panel: inches large, centimetres beside them. */
  function drawMeasurements(item: OrderItem): void {
    p.heading('Measurements', 70);
    if (item.measurementMode === 'FITTING' || !item.measurements.length) {
      p.y -= 6;
      p.box(M, p.y, W - 2 * M, 38, TINT);
      p.text('To be taken at a fitting.', M + 12, p.y - 16, 11, p.bold);
      p.text('Do not cut until the measurements are on the order.', M + 12, p.y - 29, 9, p.regular, SOFT);
      p.y -= 44;
      return;
    }
    const perRow = 4, gap = 8, w = (W - 2 * M - gap * (perRow - 1)) / perRow, h = 40;
    p.y -= 6;
    for (let i = 0; i < item.measurements.length; i += perRow) {
      p.room(h + 10);
      item.measurements.slice(i, i + perRow).forEach((m, k) => {
        const x = M + k * (w + gap);
        p.box(x, p.y, w, h, TINT);
        p.text(p.fit(p.clean(m.name), w - 16, 7.5).toUpperCase(), x + 8, p.y - 13, 7, p.bold, SOFT);
        const inches = `${fromCm(m.valueCm, 'in')} in`;
        p.text(inches, x + 8, p.y - 30, 13, p.bold, INK);
        p.text(`${fromCm(m.valueCm, 'cm')} cm`, x + 14 + p.width(inches, 13, p.bold), p.y - 30, 8.5, p.regular, SOFT);
      });
      p.y -= h + gap;
    }
    p.text(`Entered by the customer in ${item.measurementUnit === 'IN' ? 'inches' : 'centimetres'}.`, M, p.y - 4, 8, p.regular, SOFT);
    p.y -= 10;
  }

  /** Three lines to sign as the garment moves through the workshop. */
  function signOff(): void {
    const stages = ['Cut by', 'Made by', 'Checked by'];
    const gap = 10, w = (W - 2 * M - gap * (stages.length - 1)) / stages.length, h = 44;
    p.room(h + 30);
    p.y -= 16;
    stages.forEach((stage, i) => {
      const x = M + i * (w + gap);
      p.box(x, p.y, w, h, [1, 1, 1], [0.78, 0.78, 0.8]);
      p.label(stage, x + 8, p.y - 13);
      p.rule(p.y - h + 12, x + 8, x + w - 62);
      p.text('Date', x + w - 54, p.y - h + 14, 7, p.regular, SOFT);
      p.rule(p.y - h + 12, x + w - 34, x + w - 8);
    });
    p.y -= h + 6;
  }
}
