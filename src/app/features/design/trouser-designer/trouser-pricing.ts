import { PriceLine, Quote, lengthCost } from '../jacket-designer/jacket-pricing';
import { clothLabel } from '../measure/cloth-allowance';
import { TrouserDesign, TrouserOptions, trouserCount } from './trouser-options';

const cents = (n: number) => Math.round(n * 100);

/**
 * Price of one pair = cloth per metre × the metres a pair takes + buttons per set + the making price.
 * The buttonhole thread and every style choice are included.
 * Several pairs alike multiply every line ("Cloth, 1.4 m x 2"). The server repeats this sum when an
 * order is placed and refuses the order if its total is different.
 */
export function priceTrouser(d: TrouserDesign, o: TrouserOptions): Quote {
  const lines: PriceLine[] = [];
  const missing: string[] = [];
  const rule = o.making;
  const cloth = o.fabrics.find((f) => f.id === d.fabric);
  const buttons = o.buttons.find((b) => b.id === d.buttons);

  if (!rule) {
    missing.push('making price');
  }
  if (cloth?.pricePerMetre === undefined) {
    missing.push('cloth price');
  } else if (rule) {
    lines.push({ label: clothLabel(rule), amount: lengthCost(cloth.pricePerMetre, rule.clothMetres) });
  }
  // Buttons left unchosen are matched to the cloth at no charge: no line, and nothing missing.
  // A price is only missing when a set was chosen and the shop has not priced it.
  if (buttons?.pricePerSet !== undefined) {
    lines.push({ label: 'Buttons', amount: buttons.pricePerSet });
  } else if (d.buttons && o.buttons.length) {
    missing.push('button price');
  }
  if (rule) {
    lines.push({ label: 'Making', amount: rule.makingPrice });
  }
  const count = trouserCount(d);
  const all = count === 1 ? lines : lines.map((l) => ({ label: `${l.label} x ${count}`, amount: (cents(l.amount) * count) / 100 }));
  const total = missing.length ? null : all.reduce((sum, l) => sum + cents(l.amount), 0) / 100;
  return { lines: all, total, missing };
}

/** What one pair costs, whatever number is being ordered; null when the shop has not priced something. */
export function priceOneTrouser(d: TrouserDesign, o: TrouserOptions): number | null {
  return priceTrouser({ ...d, quantity: '1' }, o).total;
}
