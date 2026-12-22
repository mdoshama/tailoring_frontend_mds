import { PriceLine, Quote, lengthCost } from '../jacket-designer/jacket-pricing';
import { clothLabel } from '../measure/cloth-allowance';
import { WaistcoatDesign, WaistcoatOptions } from './waistcoat-options';

const cents = (n: number) => Math.round(n * 100);

/**
 * Price = cloth per metre × the metres a waistcoat takes + lining per metre × its lining metres
 *       + buttons per set + the making price.
 * Every style choice and the buttonhole thread are included. The server repeats this sum when an
 * order is placed and refuses the order if its total is different.
 */
export function priceWaistcoat(d: WaistcoatDesign, o: WaistcoatOptions): Quote {
  const lines: PriceLine[] = [];
  const missing: string[] = [];
  const rule = o.making;
  const cloth = o.fabrics.find((f) => f.id === d.fabric);
  const lining = o.linings.find((l) => l.id === d.lining);
  const buttons = o.buttons.find((b) => b.id === d.buttons);

  if (!rule) {
    missing.push('making price');
  }
  if (cloth?.pricePerMetre === undefined) {
    missing.push('cloth price');
  } else if (rule) {
    lines.push({ label: clothLabel(rule), amount: lengthCost(cloth.pricePerMetre, rule.clothMetres) });
  }
  // Lining and buttons are only missing when the shop offers some and the chosen one has no price.
  if (lining?.pricePerMetre !== undefined && rule) {
    lines.push({ label: `Lining, ${rule.liningMetres} m`, amount: lengthCost(lining.pricePerMetre, rule.liningMetres) });
  } else if (o.linings.length && lining?.pricePerMetre === undefined) {
    missing.push('lining price');
  }
  if (buttons?.pricePerSet !== undefined) {
    lines.push({ label: 'Buttons', amount: buttons.pricePerSet });
  } else if (o.buttons.length) {
    missing.push('button price');
  }
  if (rule) {
    lines.push({ label: 'Making', amount: rule.makingPrice });
  }
  const total = missing.length ? null : lines.reduce((sum, l) => sum + cents(l.amount), 0) / 100;
  return { lines, total, missing };
}
