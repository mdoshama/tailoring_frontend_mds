import { JacketDesign } from './jacket-options';

/**
 * Tailoring rules: combinations a tailor would not cut. Each rule says what is blocked and why,
 * so the designer can grey the choice out and explain it in a line.
 */
interface Rule {
  key: keyof JacketDesign;
  id: string;
  when: (d: JacketDesign) => boolean;
  reason: string;
}

const RULES: readonly Rule[] = [
  { key: 'lapel', id: 'notch', when: (d) => d.closure === 'db6', reason: 'Double-breasted jackets take a peak or shawl lapel.' },
  { key: 'ticket', id: 'yes', when: (d) => d.pocket === 'patch', reason: 'A ticket pocket sits above a flap or jetted pocket, not a patch pocket.' },
  { key: 'pocketSlant', id: 'slanted', when: (d) => d.pocket === 'patch', reason: 'Patch pockets are set straight.' },
  { key: 'gorge', id: 'high', when: (d) => d.lapel === 'shawl', reason: 'A shawl lapel has no gorge seam.' },
  { key: 'cuffStitch', id: 'yes', when: (d) => d.cuff === 'standard', reason: 'Standard cuffs have no buttonholes. Choose surgeon cuffs or false buttonholes to have them stitched.' },
];

/** Why a choice is unavailable with the current design, or null when it can be chosen. */
export function blockedReason(d: JacketDesign, key: keyof JacketDesign, id: string): string | null {
  return RULES.find((r) => r.key === key && r.id === id && r.when(d))?.reason ?? null;
}

/** Every reason that currently applies to a group of choices (shown once under the group). */
export function groupNotes(d: JacketDesign, key: keyof JacketDesign): string[] {
  return RULES.filter((r) => r.key === key && r.when(d)).map((r) => r.reason);
}

/**
 * Makes a design consistent after a change: a choice that has just become impossible is moved
 * to the nearest valid one (peak for a double-breasted notch, straight for a patch pocket).
 */
export function normalise(d: JacketDesign): JacketDesign {
  const next = { ...d };
  if (next.closure === 'db6' && next.lapel === 'notch') {
    next.lapel = 'peak';
  }
  if (next.pocket === 'patch') {
    next.ticket = 'no';
    next.pocketSlant = 'straight';
  }
  if (next.lapel === 'shawl') {
    next.gorge = 'classic';
  }
  if (next.cuff === 'standard') {
    next.cuffStitch = 'no';
  }
  return next;
}
