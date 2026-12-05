import { OrderItem } from '../../../core/api/order.service';
import { cleanColour } from '../jacket-designer/jacket-options';
import { DEFAULT_TROUSER, EMPTY_TROUSER_OPTIONS, MAX_QUANTITY, TROUSER_STOCK_KEYS, TrouserDesign, buildTrouserSteps } from './trouser-options';
import { normaliseTrouser } from './trouser-rules';

const STOCK_ID = /^[A-Za-z0-9-]{1,64}$/;

/** Keeps only choices the studio knows: fixed options by their ids, stock by a safe id pattern, the thread colour as a colour. */
export function sanitiseTrouser(record: Record<string, unknown>): TrouserDesign {
  const design: TrouserDesign = { ...DEFAULT_TROUSER };
  for (const group of buildTrouserSteps(EMPTY_TROUSER_OPTIONS).flatMap((s) => s.groups)) {
    const value = record[group.key];
    if (typeof value === 'string' && group.choices.some((c) => c.id === value)) {
      design[group.key] = value;
    }
  }
  for (const key of TROUSER_STOCK_KEYS) {
    const value = record[key];
    if (typeof value === 'string' && (STOCK_ID.test(value) || value === '')) {
      design[key] = value;
    }
  }
  // The thread may be any colour, not only one of the quick picks.
  design.thread = cleanColour(record['thread']) ?? design.thread;
  const count = Math.floor(Number(record['quantity']));
  design.quantity = String(Number.isFinite(count) ? Math.min(MAX_QUANTITY, Math.max(1, count)) : 1);
  return normaliseTrouser(design);
}

/** Rebuilds the trousers a customer ordered from the choices stored on the order, so they can be drawn or edited again. */
export function trouserFromOrder(item: OrderItem): TrouserDesign {
  const design: Record<string, string> = { ...DEFAULT_TROUSER };
  for (const o of item.options) {
    if (o.key in DEFAULT_TROUSER) {
      design[o.key] = o.value;
    }
  }
  return sanitiseTrouser(design);
}
