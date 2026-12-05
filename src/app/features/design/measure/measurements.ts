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

/**
 * The shirt guide used when the shop's own list cannot be loaded (and in development).
 * The same nine measurements are seeded in the database, where staff can reword them.
 */
export const SHIRT_MEASURES: readonly MeasureDef[] = [
  { code: 'neck', name: 'Neck', minCm: 30, maxCm: 55, required: true,
    instructions: 'Measure around the base of your neck, where a shirt collar sits. Keep one finger between the tape and your neck.',
    tip: 'Do not add anything for comfort: your tailor allows for it.' },
  { code: 'chest', name: 'Chest', minCm: 70, maxCm: 170, required: true,
    instructions: 'Wrap the tape under your arms and around the fullest part of your chest, over the shoulder blades. Keep it level all the way round and snug, not tight.',
    tip: 'Breathe normally with your arms relaxed at your sides.' },
  { code: 'waist', name: 'Waist', minCm: 55, maxCm: 170, required: true,
    instructions: 'Measure around the fullest part of your stomach, usually level with your navel. Keep the tape level and snug, not tight.',
    tip: 'Stand relaxed. Do not hold your stomach in.' },
  { code: 'hip', name: 'Hips', minCm: 70, maxCm: 170, required: true,
    instructions: 'Stand with your feet together. Measure around the fullest part of your seat, keeping the tape level.',
    tip: 'Empty your pockets first.' },
  { code: 'shoulder', name: 'Shoulder', minCm: 34, maxCm: 62, required: true,
    instructions: 'Measure across your back from the bony point of one shoulder to the bony point of the other, letting the tape follow the curve of your upper back.',
    tip: 'This one needs a helper to be accurate.' },
  { code: 'sleeve_length', name: 'Sleeve length', minCm: 45, maxCm: 80, required: true,
    instructions: 'Let your arm hang relaxed with a slight bend. Measure from the bony point of your shoulder, down the outside of your arm, to where you want the cuff to end: about where your thumb joins your wrist.',
    tip: 'Measure the arm you write with. For a short-sleeved shirt your tailor works the sleeve out from this.' },
  { code: 'bicep', name: 'Bicep', minCm: 20, maxCm: 60, required: true,
    instructions: 'Let your arm hang relaxed. Measure around the fullest part of your upper arm.',
    tip: 'Do not flex.' },
  { code: 'wrist', name: 'Wrist', minCm: 12, maxCm: 26, required: true,
    instructions: 'Measure around your wrist, over the wrist bone. Keep the tape snug.',
    tip: 'If you wear a large watch, tell your tailor in the note so that cuff is cut with room for it.' },
  { code: 'shirt_length', name: 'Shirt length', minCm: 55, maxCm: 105, required: true,
    instructions: 'Stand straight and look ahead. Measure down the centre of your back, from the bone at the base of your neck to where you want the shirt to end. A shirt worn tucked in ends at the bottom of your seat.',
    tip: 'Ask someone to help: looking down changes the result.' },
];

/**
 * The trouser guide used when the shop's own list cannot be loaded (and in development).
 * The same eight measurements are seeded in the database, where staff can reword them.
 */
export const TROUSER_MEASURES: readonly MeasureDef[] = [
  { code: 'trouser_waist', name: 'Waist', minCm: 55, maxCm: 170, required: true,
    instructions: 'Measure around your body where you want the top of your trousers to sit: on your hip bones for a mid rise, level with your navel for a high rise. Keep the tape level and snug, not tight.',
    tip: 'Stand relaxed. Do not hold your stomach in, and do not measure over a belt.' },
  { code: 'seat', name: 'Seat', minCm: 70, maxCm: 170, required: true,
    instructions: 'Stand with your feet together. Measure around the fullest part of your seat, keeping the tape level.',
    tip: 'Empty your pockets first.' },
  { code: 'thigh', name: 'Thigh', minCm: 35, maxCm: 100, required: true,
    instructions: 'Measure around the fullest part of one thigh, just below where your legs meet. Keep the tape level and close, with room for one finger.',
    tip: 'Stand with your weight on both feet.' },
  { code: 'knee', name: 'Knee', minCm: 28, maxCm: 70, required: true,
    instructions: 'Measure around your knee, over the kneecap, with your leg straight.',
    tip: 'Your tailor adds the room the cut needs: give the measurement of your leg.' },
  { code: 'leg_opening', name: 'Trouser bottom', minCm: 28, maxCm: 70, required: false,
    instructions: 'If you know how wide you like the bottom of your trousers, lay a pair you like flat, measure straight across the hem and double it. Leave this empty and your tailor sets it from the fit you chose.',
    tip: 'Most tailored trousers are between 36 and 44 cm (14 to 17 in) round the bottom.' },
  { code: 'rise', name: 'Rise', minCm: 45, maxCm: 110, required: true,
    instructions: 'Hold the tape at the front where the top of your trousers will sit, pass it between your legs, and bring it up to the same height at the back. Keep it close, not tight.',
    tip: 'This decides how high the trousers sit and how they feel when you sit down.' },
  { code: 'inseam', name: 'Inside leg', minCm: 55, maxCm: 105, required: true,
    instructions: 'Stand straight without shoes. Measure down the inside of your leg, from the very top of the leg to the floor.',
    tip: 'Ask someone to help, and tell your tailor in the note how long you like your trousers on the shoe.' },
  { code: 'outseam', name: 'Outside leg', minCm: 80, maxCm: 135, required: true,
    instructions: 'Stand straight without shoes. Measure down the outside of your leg, from where the top of your trousers will sit to the floor.',
    tip: 'Ask someone to help: bending to look changes the result.' },
];

/** The measurement a waistcoat adds to the body measurements: how long it is at the front. */
const WAISTCOAT_LENGTH: MeasureDef = {
  code: 'waistcoat_length', name: 'Waistcoat length', minCm: 45, maxCm: 85, required: true,
  instructions: 'Measure from the side of your neck, where a shirt collar sits on your shoulder, straight down the front to where you want the waistcoat to end. It must cover the waistband of your trousers: about 3 cm below the top of them.',
  tip: 'Wear the trousers you will wear with it, at the height you wear them.',
};
const only = (list: readonly MeasureDef[], ...codes: string[]) => codes.map((c) => list.find((d) => d.code === c) as MeasureDef);

/**
 * The waistcoat guide used when the shop's own list cannot be loaded (and in development).
 * The same three measurements are seeded in the database, where staff can reword them.
 */
export const WAISTCOAT_MEASURES: readonly MeasureDef[] = [...only(JACKET_MEASURES, 'chest', 'waist'), WAISTCOAT_LENGTH];

/**
 * A suit is measured as a jacket and as trousers. The trousers' seat is the jacket's hip, so it is asked once.
 * Seeded in the database for Suit and Three-piece suit, where staff can reword them.
 */
export const SUIT_MEASURES: readonly MeasureDef[] = [
  ...JACKET_MEASURES,
  // "Trouser waist", so it is not taken for the jacket's waist.
  ...only(TROUSER_MEASURES, 'trouser_waist', 'thigh', 'knee', 'leg_opening', 'rise', 'inseam', 'outseam').map((d) => (d.code === 'trouser_waist' ? { ...d, name: 'Trouser waist' } : d)),
];
export const THREE_PIECE_MEASURES: readonly MeasureDef[] = [...SUIT_MEASURES, WAISTCOAT_LENGTH];
