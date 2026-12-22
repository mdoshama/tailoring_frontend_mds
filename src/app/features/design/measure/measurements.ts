import { PublicMeasurement } from '../../../core/api/catalogue.service';
import { Body } from './cloth-allowance';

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

// ---------- height and weight ----------

/** Height and weight are kept with the measurements, under these two names, typed in the unit shown (in or cm, lb or kg). */
export const HEIGHT = 'height';
export const WEIGHT = 'weight';
const BODY_KEYS: readonly string[] = [HEIGHT, WEIGHT];
const KG_PER_LB = 0.45359237;
/** The server accepts heights and weights inside these limits. */
const HEIGHT_CM = [120, 230] as const;
const WEIGHT_KG = [30, 250] as const;

/** The customer's height in centimetres to one decimal place; null when it is empty, not a number or not a person's height. */
export function heightCm(m: MeasureDraft): number | null {
  const cm = toCm(m.entered[HEIGHT], m.unit);
  return cm !== null && cm >= HEIGHT_CM[0] && cm <= HEIGHT_CM[1] ? cm : null;
}

/** The customer's weight in kilograms to one decimal place (typed in pounds when the unit is inches); null when unusable. */
export function weightKg(m: MeasureDraft): number | null {
  const raw = (m.entered[WEIGHT] ?? '').trim().replace(',', '.');
  if (!/^\d{1,3}(\.\d{0,2})?$/.test(raw)) {
    return null;
  }
  const kg = Math.round((m.unit === 'in' ? Number(raw) * KG_PER_LB : Number(raw)) * 10) / 10;
  return kg >= WEIGHT_KG[0] && kg <= WEIGHT_KG[1] ? kg : null;
}

/** Why the typed height cannot be used; null when it is fine or still empty. */
export function heightError(m: MeasureDraft): string | null {
  if (!(m.entered[HEIGHT] ?? '').trim() || heightCm(m) !== null) {
    return null;
  }
  return m.unit === 'in' ? 'Enter your height in feet and inches, for example 5 ft 10 in.' : 'Enter your height in centimetres, for example 178.';
}

export function weightError(m: MeasureDraft): string | null {
  if (!(m.entered[WEIGHT] ?? '').trim() || weightKg(m) !== null) {
    return null;
  }
  return m.unit === 'in' ? 'Enter your weight in pounds, for example 180.' : 'Enter your weight in kilograms, for example 82.';
}

/** Height and weight are asked for with a customer's own measurements; at a fitting the tailor takes them. */
export function bodyDone(m: MeasureDraft): boolean {
  return m.mode === 'fitting' ? heightError(m) === null && weightError(m) === null : heightCm(m) !== null && weightKg(m) !== null;
}

/** What the order request carries: only values the server will accept. */
export function bodyFields(m: MeasureDraft): { heightCm: number | null; weightKg: number | null } {
  return { heightCm: heightCm(m), weightKg: weightKg(m) };
}

/**
 * What is known of the customer's size, for the cloth allowance: height and weight when given, and the girths among
 * their own measurements. Only measurements the shop asks for and that pass its checks count, as on the server.
 */
export function bodyOf(m: MeasureDraft, defs: readonly MeasureDef[]): Body {
  const girth = (code: string): number | null => {
    const def = defs.find((d) => d.code === code);
    if (m.mode !== 'own' || !def || measureError(def, m.entered[code], m.unit) !== null) {
      return null;
    }
    return toCm(m.entered[code], m.unit);
  };
  return {
    heightCm: heightCm(m), weightKg: weightKg(m),
    chestCm: girth('chest'), waistCm: girth('waist'), hipCm: girth('hip'), trouserWaistCm: girth('trouser_waist'), seatCm: girth('seat'),
  };
}

/** Everything typed, shown in another unit: lengths between inches and centimetres, weight between pounds and kilograms. */
export function convertEntered(m: MeasureDraft, unit: Unit): Record<string, string> {
  const entered: Record<string, string> = {};
  for (const [code, text] of Object.entries(m.entered)) {
    if (code === WEIGHT) {
      const kg = weightKg(m);
      entered[code] = kg === null ? text : String(unit === 'in' ? Math.round(kg / KG_PER_LB) : Math.round(kg * 10) / 10);
    } else if (code === HEIGHT) {
      const cm = heightCm(m);
      // Height is typed in whole inches or whole centimetres.
      entered[code] = cm === null ? text : String(unit === 'in' ? Math.round(cm / CM_PER_INCH) : Math.round(cm));
    } else {
      const cm = toCm(text, m.unit);
      entered[code] = cm === null ? text : fromCm(cm, unit);
    }
  }
  return entered;
}

/** The measurements, height and weight stored on a placed order, as the studio's text boxes hold them. */
export function enteredFromOrder(
  item: { measurements: readonly { code: string; valueCm: number }[]; options: readonly { key: string; value: string }[] },
  unit: Unit,
): Record<string, string> {
  const entered: Record<string, string> = Object.fromEntries(item.measurements.filter((x) => !BODY_KEYS.includes(x.code)).map((x) => [x.code, fromCm(x.valueCm, unit)]));
  const height = Number(item.options.find((o) => o.key === HEIGHT)?.value);
  const weight = Number(item.options.find((o) => o.key === WEIGHT)?.value);
  if (Number.isFinite(height) && height > 0) {
    entered[HEIGHT] = String(unit === 'in' ? Math.round(height / CM_PER_INCH) : Math.round(height * 10) / 10);
  }
  if (Number.isFinite(weight) && weight > 0) {
    entered[WEIGHT] = String(unit === 'in' ? Math.round(weight / KG_PER_LB) : Math.round(weight * 10) / 10);
  }
  return entered;
}
