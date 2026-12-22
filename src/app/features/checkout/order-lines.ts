import { Order, OrderItem, percent } from '../../core/api/order.service';
import { usd } from '../../core/config/money';

/** The choices that say what a garment is at a glance, in the order they are read. */
const GLANCE: readonly string[] = ['fabric', 'construction', 'lining', 'buttons', 'quantity'];

/** A garment in a few words for the bag and the checkout: its cloth, construction, lining and buttons, and how it is measured. */
export function glance(item: OrderItem): { name: string; value: string }[] {
  const rows = GLANCE.map((key) => item.options.find((o) => o.key === key))
    .filter((o): o is OrderItem['options'][number] => !!o)
    .map((o) => ({ name: o.name, value: o.label }));
  rows.push({ name: 'Measurements', value: item.measurementMode === 'FITTING' ? 'Taken at a fitting' : `Your own (${item.measurements.length})` });
  return rows;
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
