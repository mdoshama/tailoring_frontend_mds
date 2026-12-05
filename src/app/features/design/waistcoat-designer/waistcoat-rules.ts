import { WaistcoatDesign } from './waistcoat-options';

/** Waistcoat-cutting rules: combinations a tailor would not cut, each with the reason shown to the customer. */
interface Rule {
  key: keyof WaistcoatDesign;
  id: string;
  when: (d: WaistcoatDesign) => boolean;
  reason: string;
}

const RULES: readonly Rule[] = [
  { key: 'bottom', id: 'points', when: (d) => d.closure === 'db6', reason: 'A double-breasted waistcoat is cut straight across the bottom.' },
];

/** Why a choice is unavailable with the current design, or null when it can be chosen. */
export function waistcoatBlockedReason(d: WaistcoatDesign, key: keyof WaistcoatDesign, id: string): string | null {
  return RULES.find((r) => r.key === key && r.id === id && r.when(d))?.reason ?? null;
}

/** Every reason that currently applies to a group of choices (each shown once under the group). */
export function waistcoatGroupNotes(d: WaistcoatDesign, key: keyof WaistcoatDesign): string[] {
  return [...new Set(RULES.filter((r) => r.key === key && r.when(d)).map((r) => r.reason))];
}

/** Makes a design consistent after a change: a double-breasted front takes a straight bottom. */
export function normaliseWaistcoat(d: WaistcoatDesign): WaistcoatDesign {
  return d.closure === 'db6' && d.bottom === 'points' ? { ...d, bottom: 'straight' } : d;
}
