/**
 * Extra cloth for a customer who is larger or taller than a regular size.
 * The shop's cloth figure for a garment (2.25 m for a jacket, say) is for a regular size; a 150 cm wide cloth
 * stops being enough as the chest, waist or seat grows, or as the customer gets taller.
 *
 * Each piece of the garment is looked at on its own:
 * - top pieces (jacket, shirt, waistcoat) go by the larger of chest and waist: one step from 117 cm (46 in), two from 132 cm (52 in);
 * - trousers go by the larger of waist and seat: one step from 112 cm (44 in), two from 127 cm (50 in);
 * - height adds one step from 190 cm (6 ft 3 in) and two from 200 cm (6 ft 7 in);
 * - when no chest, waist or seat is known (the customer is to be measured at a fitting), height and weight stand in:
 *   one step from 30 kg per square metre of height, two from 36.
 * A piece takes at most three steps. A step is 0.25 m for a jacket, a shirt or trousers and 0.1 m for a waistcoat;
 * a suit is its jacket and its trousers, a three-piece suit adds its waistcoat.
 *
 * The server works out the same figure (ClothAllowance.java). The two must stay the same: an order is refused
 * when its total differs from the one shown here. Whole-number arithmetic keeps them exact.
 */
export type GarmentCode = 'JACKET' | 'SHIRT' | 'TROUSER' | 'WAISTCOAT' | 'SUIT' | 'THREE_PIECE';

/** What is known about the customer, in centimetres and kilograms; any of it may be missing. */
export interface Body {
  heightCm?: number | null;
  weightKg?: number | null;
  chestCm?: number | null;
  waistCm?: number | null;
  hipCm?: number | null;
  trouserWaistCm?: number | null;
  seatCm?: number | null;
}

/** `extraMetres` is never negative. `reasons` says why, in words. */
export interface Allowance { extraMetres: number; reasons: readonly string[] }

export const NO_ALLOWANCE: Allowance = { extraMetres: 0, reasons: [] };

const MAX_STEPS = 3;
/** Hundredths of a metre for each step of each piece. */
const BODY_STEP = 25;
const WAISTCOAT_STEP = 10;

const tenths = (value: number | null | undefined): number => (typeof value === 'number' && Number.isFinite(value) ? Math.round(value * 10) : 0);
const one = (t: number): string => String(t / 10);
const cm = (t: number): string => `${one(t)} cm`;

/** Weight for height, used only when no girth is known. 30 kg per square metre of height is one step, 36 is two. */
function buildSteps(height: number, weight: number): number {
  if (height <= 0 || weight <= 0) {
    return 0;
  }
  // kg / m² = (w / 10) / (h / 1000)² = w × 100000 / h², compared without dividing.
  const left = weight * 100_000;
  const square = height * height;
  return left >= 36 * square ? 2 : left >= 30 * square ? 1 : 0;
}

export function clothAllowance(garment: GarmentCode, body: Body): Allowance {
  const height = tenths(body.heightCm);
  const weight = tenths(body.weightKg);
  const chest = tenths(body.chestCm);
  const waist = tenths(body.waistCm);
  const upper = Math.max(chest, waist);
  // A suit asks for the trouser waist by its own name and takes the jacket's hip as the seat.
  const lowerWaist = body.trouserWaistCm != null ? tenths(body.trouserWaistCm) : waist;
  const lowerSeat = body.seatCm != null ? tenths(body.seatCm) : tenths(body.hipCm);
  const lower = Math.max(lowerWaist, lowerSeat);

  const build = buildSteps(height, weight);
  const tall = height >= 2000 ? 2 : height >= 1900 ? 1 : 0;
  const top = upper > 0 ? (upper >= 1320 ? 2 : upper >= 1170 ? 1 : 0) : build;
  const legs = lower > 0 ? (lower >= 1270 ? 2 : lower >= 1120 ? 1 : 0) : build;
  const topSteps = Math.min(MAX_STEPS, top + tall);
  const legSteps = Math.min(MAX_STEPS, legs + tall);

  let hundredths: number;
  switch (garment) {
    case 'JACKET': case 'SHIRT': hundredths = topSteps * BODY_STEP; break;
    case 'WAISTCOAT': hundredths = topSteps * WAISTCOAT_STEP; break;
    case 'TROUSER': hundredths = legSteps * BODY_STEP; break;
    case 'SUIT': hundredths = topSteps * BODY_STEP + legSteps * BODY_STEP; break;
    case 'THREE_PIECE': hundredths = topSteps * BODY_STEP + legSteps * BODY_STEP + topSteps * WAISTCOAT_STEP; break;
  }
  if (hundredths === 0) {
    return NO_ALLOWANCE;
  }
  const hasTop = garment !== 'TROUSER';
  const hasLegs = garment === 'TROUSER' || garment === 'SUIT' || garment === 'THREE_PIECE';
  const reasons: string[] = [];
  if (hasTop && upper > 0 && top > 0) {
    reasons.push((chest >= waist ? 'chest ' : 'waist ') + cm(upper));
  }
  if (hasLegs && lower > 0 && legs > 0) {
    reasons.push((lowerWaist >= lowerSeat ? 'trouser waist ' : 'seat ') + cm(lower));
  }
  if (build > 0 && ((hasTop && upper === 0) || (hasLegs && lower === 0))) {
    reasons.push(`build, from height ${cm(height)} and weight ${one(weight)} kg`);
  }
  if (tall > 0) {
    reasons.push('height ' + cm(height));
  }
  return { extraMetres: hundredths / 100, reasons };
}

/** The shop's cloth for a regular size plus the allowance, to the hundredth of a metre. */
export function clothWithAllowance(baseMetres: number, allowance: Allowance): number {
  return (Math.round(baseMetres * 100) + Math.round(allowance.extraMetres * 100)) / 100;
}

/** Two allowances that come to the same cloth for the same reasons: used so the bill is only redrawn when it changes. */
export function sameAllowance(a: Allowance, b: Allowance): boolean {
  return a.extraMetres === b.extraMetres && a.reasons.join('|') === b.reasons.join('|');
}

/** A making rule with the customer's allowance added to its cloth. Unchanged when there is none. */
export function sized<T extends { clothMetres: number }>(rule: T, allowance: Allowance): T & { extraClothMetres?: number } {
  return allowance.extraMetres > 0
    ? { ...rule, clothMetres: clothWithAllowance(rule.clothMetres, allowance), extraClothMetres: allowance.extraMetres }
    : rule;
}

/** "Cloth, 2.5 m (0.25 m extra for size)": the first line of every bill, worded exactly as the server words it. */
export function clothLabel(rule: { clothMetres: number; extraClothMetres?: number }): string {
  return `Cloth, ${rule.clothMetres} m` + (rule.extraClothMetres ? ` (${rule.extraClothMetres} m extra for size)` : '');
}
