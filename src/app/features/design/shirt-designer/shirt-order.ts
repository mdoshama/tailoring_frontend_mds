import { OrderItem } from '../../../core/api/order.service';
import { cleanColour } from '../jacket-designer/jacket-options';
import { DEFAULT_SHIRT, EMPTY_SHIRT_OPTIONS, MAX_QUANTITY, SHIRT_MONOGRAM_MAX, SHIRT_STOCK_KEYS, ShirtDesign, buildShirtSteps } from './shirt-options';
import { normaliseShirt } from './shirt-rules';

const STOCK_ID = /^[A-Za-z0-9-]{1,64}$/;

export function sanitiseShirtMonogram(value: string): string {
  return value.replace(/[^A-Za-z0-9 .&-]/g, '').slice(0, SHIRT_MONOGRAM_MAX);
}

/** Keeps only choices the studio knows: fixed options by their ids, stock by a safe id pattern, thread colours as colours. */
export function sanitiseShirt(record: Record<string, unknown>): ShirtDesign {
  const design: ShirtDesign = { ...DEFAULT_SHIRT };
  for (const group of buildShirtSteps(EMPTY_SHIRT_OPTIONS).flatMap((s) => s.groups)) {
    const value = record[group.key];
    if (typeof value === 'string' && group.choices.some((c) => c.id === value)) {
      design[group.key] = value;
    }
  }
  for (const key of SHIRT_STOCK_KEYS) {
    const value = record[key];
    if (typeof value === 'string' && (STOCK_ID.test(value) || value === '')) {
      design[key] = value;
    }
  }
  // A thread may be any colour, not only one of the quick picks.
  design.thread = cleanColour(record['thread']) ?? design.thread;
  design.monoThread = cleanColour(record['monoThread']) ?? design.monoThread;
  if (typeof record['monogram'] === 'string') {
    design.monogram = sanitiseShirtMonogram(record['monogram']);
  }
  const count = Math.floor(Number(record['quantity']));
  design.quantity = String(Number.isFinite(count) ? Math.min(MAX_QUANTITY, Math.max(1, count)) : 1);
  return normaliseShirt(design);
}

/** Rebuilds the shirt a customer ordered from the choices stored on the order, so it can be drawn or edited again. */
export function shirtFromOrder(item: OrderItem): ShirtDesign {
  const design: Record<string, string> = { ...DEFAULT_SHIRT };
  for (const o of item.options) {
    if (o.key === 'monogram') {
      design['monogram'] = o.label;
    } else if (o.key in DEFAULT_SHIRT) {
      design[o.key] = o.value;
    }
  }
  return sanitiseShirt(design);
}
