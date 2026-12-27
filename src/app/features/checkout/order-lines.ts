import { Order, OrderItem, percent } from '../../core/api/order.service';
import { usd } from '../../core/config/money';

/** The choices that say what a garment is at a glance, in the order they are read. */
const GLANCE: readonly string[] = ['fabric', 'construction', 'lining', 'buttons', 'quantity'];

const ACCESSORY_GLANCE: readonly string[] = ['category', 'brand', 'colour', 'quantity'];

/** A garment in a few words for the bag and the checkout: its cloth, construction, lining and buttons, and how it is measured. */
export function glance(item: OrderItem): { name: string; value: string }[] {
  if (item.garment === 'ACCESSORY') {
    // Bought ready-made: what it is and how many. Nothing is measured.
    return ACCESSORY_GLANCE.map((key) => item.options.find((o) => o.key === key))
      .filter((o): o is OrderItem['options'][number] => !!o)
      .map((o) => ({ name: o.name, value: o.label }));
  }
  const rows = GLANCE.map((key) => item.options.find((o) => o.key === key))
    .filter((o): o is OrderItem['options'][number] => !!o)
    .map((o) => ({ name: o.name, value: o.label }));
  rows.push({ name: 'Measurements', value: item.measurementMode === 'FITTING' ? 'Not added yet' : `Your own (${item.measurements.length})` });
  return rows;
}

/** The finishing choices that belong to no step of the studio. */
const FINISHING: readonly string[] = ['piping', 'thread', 'monogram', 'monoThread'];

export interface DesignSection { title: string; rows: { name: string; value: string }[] }

/**
 * Everything on a garment beyond the glance, in short groups a customer can scan: the studio's own steps first
 * ("Lapels: Width" is "Width" under "Lapels"), then the finishing, then what is left (cloth to cut, height, weight).
 */
export function designSections(item: Pick<OrderItem, 'options'> & { garment?: string }): DesignSection[] {
  const sections: DesignSection[] = [];
  const add = (title: string, name: string, value: string) => {
    let section = sections.find((s) => s.title === title);
    if (!section) {
      sections.push((section = { title, rows: [] }));
    }
    section.rows.push({ name, value });
  };
  if (item.garment === 'ACCESSORY') {
    return [];
  }
  const rest = item.options.filter((o) => !GLANCE.includes(o.key));
  const stepOf = (name: string) => name.indexOf(': ');
  rest.filter((o) => stepOf(o.name) > 0).forEach((o) => add(o.name.slice(0, stepOf(o.name)), o.name.slice(stepOf(o.name) + 2), o.label));
  rest.filter((o) => stepOf(o.name) <= 0 && FINISHING.includes(o.key)).forEach((o) => add('Finishing', o.name, o.label));
  rest.filter((o) => stepOf(o.name) <= 0 && !FINISHING.includes(o.key)).forEach((o) => add('More', o.name, o.label));
  return sections;
}

export interface TotalLine { label: string; value: string; total?: boolean }

/** What an order comes to, line by line: garments, sales tax when there is any, delivery, and the total with how it is paid. */
export function totalLines(order: Pick<Order, 'payment' | 'status'>): TotalLine[] {
  const p = order.payment;
  const lines: TotalLine[] = [{ label: 'Subtotal', value: usd(p.subtotal) }];
  if (p.discount > 0) {
    lines.push({ label: 'Discount', value: `− ${usd(p.discount)}` });
  }
  if (p.tax > 0) {
    lines.push({ label: p.taxRatePercent ? `Sales tax (${percent(p.taxRatePercent)})` : 'Sales tax', value: usd(p.tax) });
  }
  lines.push({ label: 'Delivery', value: p.shipping > 0 ? usd(p.shipping) : 'Free' });
  const label = p.status === 'PAID' ? (p.method === 'CASH' ? 'Paid in cash' : 'Paid')
    : p.status === 'REFUNDED' ? 'Refunded'
    : p.method === 'CASH' ? 'To pay in cash on delivery' : 'Total';
  lines.push({ label, value: usd(p.total), total: true });
  return lines;
}
