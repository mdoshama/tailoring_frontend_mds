import { TrouserDesign } from './trouser-options';

/**
 * Trouser-cutting rules: combinations a tailor would not cut. Each rule says what is blocked and why,
 * so the designer can grey the choice out and explain it in a line.
 */
interface Rule {
  key: keyof TrouserDesign;
  id: string;
  when: (d: TrouserDesign) => boolean;
  reason: string;
}

const slim = (d: TrouserDesign) => d.fit === 'slim';
const pleated = (d: TrouserDesign) => d.pleats !== 'flat';

const RULES: readonly Rule[] = [
  { key: 'pleats', id: 'two', when: slim, reason: 'Two pleats need a fuller leg than the slim fit.' },
  { key: 'frontPocket', id: 'frog', when: pleated, reason: 'A frogmouth pocket is cut across the front, so it needs a flat front.' },
  { key: 'braces', id: 'yes', when: (d) => d.waist === 'loops', reason: 'Trousers are held up by a belt or by braces, not both. Choose side adjusters or tabs for braces.' },
  { key: 'hem', id: 'turnup5', when: slim, reason: 'A 5 cm turn-up is too deep for the slim fit\'s narrow bottom.' },
];

/** Why a choice is unavailable with the current design, or null when it can be chosen. */
export function trouserBlockedReason(d: TrouserDesign, key: keyof TrouserDesign, id: string): string | null {
  return RULES.find((r) => r.key === key && r.id === id && r.when(d))?.reason ?? null;
}

/** Every reason that currently applies to a group of choices (each shown once under the group). */
export function trouserGroupNotes(d: TrouserDesign, key: keyof TrouserDesign): string[] {
  return [...new Set(RULES.filter((r) => r.key === key && r.when(d)).map((r) => r.reason))];
}

/**
 * Makes a design consistent after a change: a choice that has just become impossible is moved
 * to the nearest valid one (one pleat on a slim leg, a slanted pocket on a pleated front).
 */
export function normaliseTrouser(d: TrouserDesign): TrouserDesign {
  const next = { ...d };
  if (next.fit === 'slim') {
    if (next.pleats === 'two') next.pleats = 'one';
    if (next.hem === 'turnup5') next.hem = 'turnup4';
  }
  if (next.pleats !== 'flat' && next.frontPocket === 'frog') {
    next.frontPocket = 'slant';
  }
  if (next.waist === 'loops') {
    next.braces = 'no';
  }
  return next;
}
