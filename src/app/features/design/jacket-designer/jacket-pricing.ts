import { DesignOptions, JacketDesign, Making } from './jacket-options';

export interface PriceLine { label: string; amount: number }

/** A jacket price built only from the shop's own figures. `total` is null when any figure is missing. */
export interface Quote { lines: readonly PriceLine[]; total: number | null; missing: readonly string[] }

const cents = (n: number) => Math.round(n * 100);

/**
 * A price per metre times a length, to the cent, rounding half up.
 * Worked in whole cents and hundredths of a metre so the result always equals the server's sum.
 */
export function lengthCost(pricePerMetre: number, metres: number): number {
  return Math.floor((cents(pricePerMetre) * cents(metres) + 50) / 100) / 100;
}

/** The making rule (charge and cloth usage) for the chosen construction, if the shop has set one. */
export function makingRule(d: JacketDesign, o: DesignOptions): Making | undefined {
  return o.making.find((m) => m.construction === d.construction);
}

/**
 * Price = cloth per metre × cloth metres + lining per metre × lining metres
 *       + buttons per set + thread charges + the making price for the chosen construction.
 * Metres and the making price come from the admin's making-price rule for that construction.
 * An item priced at 0 stays on the bill, shown as "Included". The server repeats this sum when an
 * order is placed and refuses the order if its total is different.
 */
export function priceJacket(d: JacketDesign, o: DesignOptions): Quote {
  const lines: PriceLine[] = [];
  const missing: string[] = [];
  const rule = makingRule(d, o);
  const cloth = o.fabrics.find((f) => f.id === d.fabric);
  const lining = o.linings.find((l) => l.id === d.lining);
  const buttons = o.buttons.find((b) => b.id === d.buttons);
  const thread = o.threads.find((t) => t.id === d.thread);
  const mono = d.monogram ? o.monoThreads.find((t) => t.id === d.monoThread) : undefined;

  if (!rule) {
    missing.push('making price');
  }
  if (cloth?.pricePerMetre === undefined) {
    missing.push('cloth price');
  } else if (rule) {
    lines.push({ label: `Cloth, ${rule.clothMetres} m`, amount: lengthCost(cloth.pricePerMetre, rule.clothMetres) });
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
  if (thread?.price) {
    lines.push({ label: 'Buttonhole thread', amount: thread.price });
  }
  if (d.monogram && mono?.price) {
    lines.push({ label: 'Monogram', amount: mono.price });
  }
  if (rule) {
    lines.push({ label: 'Making', amount: rule.makingPrice });
  }
  const total = missing.length ? null : lines.reduce((sum, l) => sum + cents(l.amount), 0) / 100;
  return { lines, total, missing };
}
