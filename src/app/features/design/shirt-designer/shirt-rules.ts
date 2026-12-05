import { ShirtDesign } from './shirt-options';

/**
 * Shirtmaking rules: combinations a shirtmaker would not cut. Each rule says what is blocked and why,
 * so the designer can grey the choice out and explain it in a line.
 */
interface Rule {
  key: keyof ShirtDesign;
  id: string;
  when: (d: ShirtDesign) => boolean;
  reason: string;
}

const wing = (d: ShirtDesign) => d.collar === 'wing';
const short = (d: ShirtDesign) => d.sleeve === 'short';

const RULES: readonly Rule[] = [
  { key: 'collarFeel', id: 'crisp', when: (d) => d.collar === 'buttondown', reason: 'A button-down collar is made soft, so that it rolls.' },
  { key: 'collarFeel', id: 'soft', when: wing, reason: 'A wing collar is made crisp, so that it stands.' },
  { key: 'sleeve', id: 'short', when: wing, reason: 'A wing-collar evening shirt has long sleeves and French cuffs.' },
  { key: 'cuff', id: 'barrel1', when: wing, reason: 'A wing-collar evening shirt takes French cuffs.' },
  { key: 'cuff', id: 'barrel2', when: wing, reason: 'A wing-collar evening shirt takes French cuffs.' },
  { key: 'cuff', id: 'cocktail', when: wing, reason: 'A wing-collar evening shirt takes French cuffs.' },
  { key: 'front', id: 'placket', when: wing, reason: 'A wing-collar evening shirt has a plain front or hidden buttons.' },
  { key: 'pocket', id: 'one', when: wing, reason: 'An evening shirt has no pocket.' },
  { key: 'monoPlace', id: 'cuff', when: short, reason: 'A short sleeve has no cuff. Choose the chest or the waist.' },
];

/** Why a choice is unavailable with the current design, or null when it can be chosen. */
export function shirtBlockedReason(d: ShirtDesign, key: keyof ShirtDesign, id: string): string | null {
  return RULES.find((r) => r.key === key && r.id === id && r.when(d))?.reason ?? null;
}

/** Every reason that currently applies to a group of choices (each shown once under the group). */
export function shirtGroupNotes(d: ShirtDesign, key: keyof ShirtDesign): string[] {
  return [...new Set(RULES.filter((r) => r.key === key && r.when(d)).map((r) => r.reason))];
}

/**
 * Makes a design consistent after a change: a choice that has just become impossible is moved
 * to the nearest valid one (French cuffs for a wing collar, a soft collar for a button-down).
 */
export function normaliseShirt(d: ShirtDesign): ShirtDesign {
  const next = { ...d };
  if (next.collar === 'buttondown') {
    next.collarFeel = 'soft';
  }
  if (next.collar === 'wing') {
    next.collarFeel = 'crisp';
    next.sleeve = 'long';
    next.cuff = 'french';
    next.pocket = 'none';
    if (next.front === 'placket') {
      next.front = 'plain';
    }
  }
  if (next.sleeve === 'short' && next.monoPlace === 'cuff') {
    next.monoPlace = 'chest';
  }
  return next;
}
