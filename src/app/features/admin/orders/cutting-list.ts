import { OrderItem, OrderOption } from '../../../core/api/order.service';

/**
 * What the workshop needs before the shears come out: which cloth, lining and buttons to fetch, how many metres
 * to cut, and the customer's height and weight to check the measurements against. The order of the list is the
 * order a tailor works in. Everything else on an order is its design.
 */
const CUTTING_KEYS: readonly string[] = ['fabric', 'clothCut', 'lining', 'liningCut', 'buttons', 'quantity', 'height', 'weight'];

/** Splits an order's choices into the cutting list and the design. Orders placed before metres were recorded simply have fewer lines. */
export function splitOptions(item: Pick<OrderItem, 'options'>): { cutting: OrderOption[]; design: OrderOption[] } {
  const cutting = CUTTING_KEYS.map((key) => item.options.find((o) => o.key === key)).filter((o): o is OrderOption => !!o);
  return { cutting, design: item.options.filter((o) => !CUTTING_KEYS.includes(o.key)) };
}

/** True when the order says the garment takes more cloth than a regular size: the tailor should see why before cutting. */
export function hasSizeAllowance(item: Pick<OrderItem, 'options'>): boolean {
  return item.options.some((o) => o.key === 'clothCut' && o.label.includes('extra'));
}
