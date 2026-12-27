import { clothLabel } from '../measure/cloth-allowance';
import { DesignOptions, JacketDesign, Making } from './jacket-options';

export interface PriceLine { label: string; amount: number }

/** A jacket price built only from the shop's own figures. `total` is null when any figure is missing. */
export interface Quote { lines: readonly PriceLine[]; total: number | null; missing: readonly string[] }

const cents = (n: number) => Math.round(n * 100);
/** How each canvas is named on the bill; the server uses the same words. */
const CANVAS_NAMES: Record<string, string> = { full: 'Full canvas', half: 'Half canvas', fused: 'Fused' };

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
 *       + buttons per set + the making charge + the chosen canvas.
 * The cloth metres include any extra the customer's size takes.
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

  if (!rule) {
    missing.push('making price');
  }
  if (cloth?.pricePerMetre === undefined) {
    missing.push('cloth price');
  } else if (rule) {
    lines.push({ label: clothLabel(rule), amount: lengthCost(cloth.pricePerMetre, rule.clothMetres) });
  }
  // Lining and buttons left unchosen are matched to the cloth at no charge: no line, and nothing missing.
  // A price is only missing when one was chosen and the shop has not priced it.
  if (lining?.pricePerMetre !== undefined && rule) {
    lines.push({ label: `Lining, ${rule.liningMetres} m`, amount: lengthCost(lining.pricePerMetre, rule.liningMetres) });
  } else if (d.lining && o.linings.length && lining?.pricePerMetre === undefined) {
    missing.push('lining price');
  }
  if (buttons?.pricePerSet !== undefined) {
    lines.push({ label: 'Buttons', amount: buttons.pricePerSet });
  } else if (d.buttons && o.buttons.length) {
    missing.push('button price');
  }
  // Piping, thread colours and the monogram are included in the making, whatever colour is chosen.
  // The canvas is its own line when the shop prices it on its own: making and canvas together are the making charge.
  if (rule) {
    const canvas = rule.canvasPrice;
    lines.push({ label: 'Making', amount: canvas === undefined ? rule.makingPrice : (cents(rule.makingPrice) - cents(canvas)) / 100 });
    if (canvas !== undefined) {
      lines.push({ label: CANVAS_NAMES[rule.construction] ?? 'Canvas', amount: canvas });
    }
  }
  const total = missing.length ? null : lines.reduce((sum, l) => sum + cents(l.amount), 0) / 100;
  return { lines, total, missing };
}
