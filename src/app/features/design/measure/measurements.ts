import { PublicMeasurement } from '../../../core/api/catalogue.service';

/** One measurement the customer is asked for, as the shop's guide describes it. */
export interface MeasureDef {
  code: string;
  name: string;
  instructions: string;
  tip?: string;
  minCm: number;
  maxCm: number;
  required: boolean;
  /** A picture staff uploaded for this measurement; the built-in diagram is used without one. */
  imageUrl?: string;
}

export type Unit = 'in' | 'cm';

/** What the customer has typed so far. Values are kept as typed, in the unit shown, so typing is never rewritten. */
export interface MeasureDraft {
  mode: 'fitting' | 'own';
  unit: Unit;
  entered: Record<string, string>;
}

const CM_PER_INCH = 2.54;

/** The typed value in centimetres to one decimal place, or null when it is empty or not a number. */
export function toCm(text: string | undefined, unit: Unit): number | null {
  const raw = (text ?? '').trim().replace(',', '.');
  if (!/^\d{1,3}(\.\d{0,2})?$/.test(raw)) {
    return null;
  }
  const cm = unit === 'in' ? Number(raw) * CM_PER_INCH : Number(raw);
  return Math.round(cm * 10) / 10;
}

/** A length in centimetres shown in the customer's unit: quarter inches, or one decimal of a centimetre. */
export function fromCm(cm: number, unit: Unit): string {
  const value = unit === 'in' ? Math.round((cm / CM_PER_INCH) * 4) / 4 : Math.round(cm * 10) / 10;
  return String(value);
}

/** Why a typed value cannot be used, in words for the customer; null when it is fine or still empty. */
export function measureError(def: MeasureDef, text: string | undefined, unit: Unit): string | null {
  if (!(text ?? '').trim()) {
    return null;
  }
  const cm = toCm(text, unit);
  if (cm === null) {
    return 'Enter a number, for example ' + fromCm((def.minCm + def.maxCm) / 2, unit) + '.';
  }
  if (cm < def.minCm || cm > def.maxCm) {
    return `${def.name} is usually between ${fromCm(def.minCm, unit)} and ${fromCm(def.maxCm, unit)} ${unit}. Please check the tape and the unit.`;
  }
  return null;
}

export function toMeasureDefs(list: readonly PublicMeasurement[] | undefined, garment: string): MeasureDef[] {
  return (list ?? [])
    .filter((m) => m.garment === garment)
    .map((m) => ({
      code: m.code, name: m.name, instructions: m.instructions, tip: m.tip ?? undefined,
      minCm: m.minCm, maxCm: m.maxCm, required: m.required, imageUrl: m.imageUrl ?? undefined,
    }));
}

/**
 * The jacket guide used when the shop's own list cannot be loaded (and in development).
 * The same seven measurements are seeded in the database, where staff can reword them.
 */
export const JACKET_MEASURES: readonly MeasureDef[] = [
  { code: 'jacket_length', name: 'Jacket length', minCm: 55, maxCm: 100, required: true,
    instructions: 'Stand straight and look ahead. Measure down the centre of your back, from the bone at the base of your neck to where you want the jacket to end. A classic jacket ends where your seat begins to curve under.',
    tip: 'Ask someone to help: looking down changes the result.' },
  { code: 'chest', name: 'Chest', minCm: 70, maxCm: 170, required: true,
    instructions: 'Wrap the tape under your arms and around the fullest part of your chest, over the shoulder blades. Keep it level all the way round and snug, not tight.',
    tip: 'Breathe normally with your arms relaxed at your sides.' },
  { code: 'waist', name: 'Waist', minCm: 55, maxCm: 170, required: true,
    instructions: 'Measure around your natural waist, level with your navel. Keep the tape level and leave room for one finger behind it.',
    tip: 'Stand relaxed. Do not hold your stomach in.' },
  { code: 'hip', name: 'Hip', minCm: 70, maxCm: 170, required: true,
    instructions: 'Stand with your feet together. Measure around the fullest part of your seat, keeping the tape level.',
    tip: 'Empty your pockets first.' },
  { code: 'shoulder', name: 'Shoulder', minCm: 34, maxCm: 62, required: true,
    instructions: 'Measure across your back from the bony point of one shoulder to the bony point of the other, letting the tape follow the curve of your upper back.',
    tip: 'This one needs a helper to be accurate.' },
  { code: 'sleeve_length', name: 'Sleeve length', minCm: 45, maxCm: 80, required: true,
    instructions: 'Let your arm hang relaxed with a slight bend. Measure from the bony point of your shoulder, down the outside of your arm, to your wrist bone.',
    tip: 'Measure the arm you write with.' },
  { code: 'neck', name: 'Neck', minCm: 30, maxCm: 55, required: true,
    instructions: 'Measure around the base of your neck, where a shirt collar sits. Keep one finger between the tape and your neck.' },
];
