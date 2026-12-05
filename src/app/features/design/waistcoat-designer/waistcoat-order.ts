import { OrderItem } from '../../../core/api/order.service';
import { cleanColour } from '../jacket-designer/jacket-options';
import { DEFAULT_WAISTCOAT, EMPTY_WAISTCOAT_OPTIONS, WAISTCOAT_STOCK_KEYS, WaistcoatDesign, buildWaistcoatSteps } from './waistcoat-options';
import { normaliseWaistcoat } from './waistcoat-rules';

const STOCK_ID = /^[A-Za-z0-9-]{1,64}$/;

/** Keeps only choices the studio knows: fixed options by their ids, stock by a safe id pattern, the thread colour as a colour. */
export function sanitiseWaistcoat(record: Record<string, unknown>): WaistcoatDesign {
  const design: WaistcoatDesign = { ...DEFAULT_WAISTCOAT };
  for (const group of buildWaistcoatSteps(EMPTY_WAISTCOAT_OPTIONS).flatMap((s) => s.groups)) {
    const value = record[group.key];
    if (typeof value === 'string' && group.choices.some((c) => c.id === value)) {
      design[group.key] = value;
    }
  }
  for (const key of WAISTCOAT_STOCK_KEYS) {
    const value = record[key];
    if (typeof value === 'string' && (STOCK_ID.test(value) || value === '')) {
      design[key] = value;
    }
  }
  design.thread = cleanColour(record['thread']) ?? design.thread;
  return normaliseWaistcoat(design);
}

/**
 * Rebuilds the waistcoat a customer ordered from the choices stored on the order.
 * `prefix`: in a three-piece suit the waistcoat's own choices are stored as "waistcoatClosure", "waistcoatLapel"...
 */
export function waistcoatFromOrder(item: OrderItem, prefix = ''): WaistcoatDesign {
  const design: Record<string, string> = { ...DEFAULT_WAISTCOAT };
  for (const o of item.options) {
    const key = unprefixed(o.key, prefix);
    if (key && key in DEFAULT_WAISTCOAT) {
      design[key] = o.value;
    }
  }
  return sanitiseWaistcoat(design);
}

/** "waistcoatLapel" with the prefix "waistcoat" is "lapel"; a key without the prefix is not this garment's. */
export function unprefixed(key: string, prefix: string): string | null {
  if (!prefix) {
    return key;
  }
  return key.startsWith(prefix) && key.length > prefix.length ? key[prefix.length].toLowerCase() + key.slice(prefix.length + 1) : null;
}
