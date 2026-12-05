import { OrderItem } from '../../../core/api/order.service';
import { toDesignOptions } from './catalogue-adapter';
import { DEFAULT_DESIGN, JacketDesign, STOCK_KEYS, buildSteps, cleanColour } from './jacket-options';
import { normalise } from './jacket-rules';

const STOCK_ID = /^[A-Za-z0-9-]{1,64}$/;
const CONSTRUCTION_ID: Record<string, string> = { FULL_CANVAS: 'full', HALF_CANVAS: 'half', FUSED: 'fused' };

export function sanitiseMonogram(value: string): string {
  return value.replace(/[^A-Za-z0-9 .&-]/g, '').slice(0, 12);
}

/** Keeps only choices the studio knows: fixed options by their ids, stock by a safe id pattern, thread colours as colours. */
export function sanitise(record: Record<string, unknown>): JacketDesign {
  const design: JacketDesign = { ...DEFAULT_DESIGN };
  const fixed = buildSteps(toDesignOptions(null)).flatMap((s) => s.groups);
  for (const group of fixed) {
    const value = record[group.key];
    if (typeof value === 'string' && group.choices.some((c) => c.id === value)) {
      design[group.key] = value;
    }
  }
  for (const key of STOCK_KEYS) {
    const value = record[key];
    if (typeof value === 'string' && (STOCK_ID.test(value) || value === '')) {
      design[key] = value;
    }
  }
  // A thread may be any colour, not only one of the quick picks.
  design.thread = cleanColour(record['thread']) ?? design.thread;
  design.monoThread = cleanColour(record['monoThread']) ?? design.monoThread;
  // Piping too. An old order's piping (a stock id) falls back to matching the lining.
  design.piping = cleanColour(record['piping']) ?? design.piping;
  if (typeof record['monogram'] === 'string') {
    design.monogram = sanitiseMonogram(record['monogram']);
  }
  return normalise(design);
}

/** Rebuilds the design a customer ordered from the choices stored on the order, so it can be drawn or edited again. */
export function designFromOrder(item: OrderItem): JacketDesign {
  const design: Record<string, string> = { ...DEFAULT_DESIGN };
  for (const o of item.options) {
    if (o.key === 'construction') {
      design['construction'] = CONSTRUCTION_ID[o.value] ?? DEFAULT_DESIGN.construction;
    } else if (o.key === 'monogram') {
      design['monogram'] = o.label;
    } else if (o.key in DEFAULT_DESIGN) {
      design[o.key] = o.value;
    }
  }
  return sanitise(design);
}
