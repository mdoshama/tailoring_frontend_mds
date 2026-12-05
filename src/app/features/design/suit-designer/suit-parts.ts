import { OrderItem } from '../../../core/api/order.service';
import { Choice, DesignOptions, JacketDesign, Step } from '../jacket-designer/jacket-options';
import { JACKET_MEASURES, MeasureDef, SUIT_MEASURES, THREE_PIECE_MEASURES } from '../measure/measurements';
import { DEFAULT_TROUSER, EMPTY_TROUSER_OPTIONS, TrouserDesign, TrouserOptions, buildTrouserSteps } from '../trouser-designer/trouser-options';
import { sanitiseTrouser } from '../trouser-designer/trouser-order';
import { normaliseTrouser, trouserBlockedReason, trouserGroupNotes } from '../trouser-designer/trouser-rules';
import { DEFAULT_WAISTCOAT, WAISTCOAT_BACK, WAISTCOAT_DETAILS, WAISTCOAT_FRONT, WaistcoatDesign, WaistcoatOptions } from '../waistcoat-designer/waistcoat-options';
import { sanitiseWaistcoat, unprefixed } from '../waistcoat-designer/waistcoat-order';
import { normaliseWaistcoat, waistcoatBlockedReason, waistcoatGroupNotes } from '../waistcoat-designer/waistcoat-rules';

/**
 * A suit is designed in the jacket studio, which then carries on to the trousers and, for a three-piece, the
 * waistcoat. This file holds everything about those extra pieces, so the studio itself only asks questions of it.
 * The whole suit shares one cloth, one set of buttons, one buttonhole thread and one lining: those are the jacket's.
 */
export type Outfit = 'JACKET' | 'SUIT' | 'THREE_PIECE';
/** A piece of a suit that is not the jacket. */
export type Part = 'trouser' | 'waistcoat';
export type PartView = 'front' | 'side' | 'back';

/** A group of choices for one of those pieces. `key` is the name of the choice in that piece's own design. */
export interface PartGroup {
  key: string;
  title: string;
  choices: readonly Choice[];
  picture?: { view: PartView; box: string };
  view?: PartView;
  toggle?: boolean;
  hint?: string;
}
export interface PartStep { part: Part; groups: readonly PartGroup[] }

export const OUTFITS: Record<Outfit, { noun: string; path: string; pieces: readonly Part[]; measures: readonly MeasureDef[] }> = {
  JACKET: { noun: 'jacket', path: 'jacket', pieces: [], measures: JACKET_MEASURES },
  SUIT: { noun: 'suit', path: 'suit', pieces: ['trouser'], measures: SUIT_MEASURES },
  THREE_PIECE: { noun: 'three-piece suit', path: 'three-piece', pieces: ['trouser', 'waistcoat'], measures: THREE_PIECE_MEASURES },
};

const TROUSER_GROUPS = buildTrouserSteps(EMPTY_TROUSER_OPTIONS).flatMap((s) => s.groups) as readonly PartGroup[];
const trouser = (...keys: (keyof TrouserDesign)[]): PartGroup[] => keys.map((k) => TROUSER_GROUPS.find((g) => g.key === k) as PartGroup);

/** The steps a suit adds after the jacket's: the trousers in two steps, and the waistcoat in one. */
export const PART_STEPS: Record<string, PartStep> = {
  trousers: { part: 'trouser', groups: trouser('fit', 'rise', 'pleats', 'pleatDir', 'hem', 'fly') },
  trouserDetails: { part: 'trouser', groups: trouser('waist', 'closure', 'braces', 'frontPocket', 'backPocket', 'backPocketStyle', 'coin') },
  waistcoat: { part: 'waistcoat', groups: [...WAISTCOAT_FRONT, ...WAISTCOAT_DETAILS, WAISTCOAT_BACK] as readonly PartGroup[] },
};
const STEP_TITLES: Record<string, string> = { trousers: 'Trousers', trouserDetails: 'Trouser details', waistcoat: 'Waistcoat' };

/** The jacket's steps with the suit's extra steps put in before the measurements. */
export function outfitSteps(jacket: readonly Step[], outfit: Outfit): readonly Step[] {
  const pieces = OUTFITS[outfit].pieces;
  const extra: Step[] = Object.entries(PART_STEPS).filter(([, s]) => pieces.includes(s.part))
    .map(([id]) => ({ id, title: STEP_TITLES[id], view: 'front', groups: [] }));
  const at = jacket.findIndex((s) => s.id === 'measurements');
  return extra.length ? [...jacket.slice(0, at), ...extra, ...jacket.slice(at)] : jacket;
}

/** The extra pieces as the customer has designed them. */
export interface Parts { trouser: TrouserDesign; waistcoat: WaistcoatDesign }
export const DEFAULT_PARTS: Parts = {
  // Ordinary trousers to start from, the same as the trouser studio: belt loops, flat front, plain hem.
  trouser: { ...DEFAULT_TROUSER },
  waistcoat: { ...DEFAULT_WAISTCOAT },
};

export const partValue = (parts: Parts, part: Part, key: string): string => (parts[part] as unknown as Record<string, string>)[key] ?? '';

/** The pieces with one choice changed, made consistent by that piece's own rules. */
export function withPart(parts: Parts, part: Part, key: string, id: string): Parts {
  return part === 'trouser'
    ? { ...parts, trouser: normaliseTrouser({ ...parts.trouser, [key]: id }) }
    : { ...parts, waistcoat: normaliseWaistcoat({ ...parts.waistcoat, [key]: id }) };
}

export function partBlocked(parts: Parts, part: Part, key: string, id: string): string | null {
  return part === 'trouser'
    ? trouserBlockedReason(parts.trouser, key as keyof TrouserDesign, id)
    : waistcoatBlockedReason(parts.waistcoat, key as keyof WaistcoatDesign, id);
}

export function partNotes(parts: Parts, part: Part, key: string): string[] {
  return part === 'trouser' ? trouserGroupNotes(parts.trouser, key as keyof TrouserDesign) : waistcoatGroupNotes(parts.waistcoat, key as keyof WaistcoatDesign);
}

/** Groups that only apply to some designs: a pleat's direction, a back pocket's style. */
export function partShown(parts: Parts, part: Part, group: PartGroup): boolean {
  if (part === 'trouser' && group.key === 'pleatDir') return parts.trouser.pleats !== 'flat';
  if (part === 'trouser' && group.key === 'backPocketStyle') return parts.trouser.backPocket !== 'none';
  return group.choices.length > 0;
}

/** Each piece drawn in the suit's own cloth, buttons, thread and lining. */
export function trousersOf(parts: Parts, jacket: JacketDesign): TrouserDesign {
  return { ...parts.trouser, fabric: jacket.fabric, buttons: jacket.buttons, thread: jacket.thread };
}
export function waistcoatOf(parts: Parts, jacket: JacketDesign): WaistcoatDesign {
  return { ...parts.waistcoat, fabric: jacket.fabric, buttons: jacket.buttons, thread: jacket.thread, lining: jacket.lining };
}
export const trouserStock = (o: DesignOptions): TrouserOptions => ({ source: o.source, fabrics: o.fabrics, buttons: o.buttons, making: null, brands: o.brands });
export const waistcoatStock = (o: DesignOptions): WaistcoatOptions => ({ source: o.source, fabrics: o.fabrics, linings: o.linings, buttons: o.buttons, making: null, brands: o.brands });

const PREFIX: Record<Part, string> = { trouser: 'trouser', waistcoat: 'waistcoat' };
const NAME: Record<Part, string> = { trouser: 'Trousers', waistcoat: 'Waistcoat' };

/**
 * The extra pieces' choices as an order stores them, beside the jacket's: "trouserFit", named "Trousers: Leg".
 * Cloth, buttons, thread and lining are not repeated: the whole suit takes the jacket's.
 */
export function partOptions(parts: Parts, outfit: Outfit): { key: string; name: string; value: string; label: string }[] {
  return Object.values(PART_STEPS).filter((s) => OUTFITS[outfit].pieces.includes(s.part)).flatMap((s) => s.groups
    .filter((g) => partShown(parts, s.part, g))
    .map((g) => {
      const value = partValue(parts, s.part, g.key);
      return {
        key: PREFIX[s.part] + g.key[0].toUpperCase() + g.key.slice(1), name: `${NAME[s.part]}: ${g.title}`, value,
        label: g.toggle ? (value === 'yes' ? 'Yes' : 'No') : g.choices.find((c) => c.id === value)?.label ?? value,
      };
    }));
}

/** The extra pieces of a suit the customer ordered, read back from the order. */
export function partsFromOrder(item: OrderItem): Parts {
  const read = (part: Part, defaults: object): Record<string, string> => {
    const design: Record<string, string> = { ...(defaults as Record<string, string>) };
    for (const o of item.options) {
      const key = unprefixed(o.key, PREFIX[part]);
      if (key && key in defaults) {
        design[key] = o.value;
      }
    }
    return design;
  };
  return { trouser: sanitiseTrouser(read('trouser', DEFAULT_PARTS.trouser)), waistcoat: sanitiseWaistcoat(read('waistcoat', DEFAULT_PARTS.waistcoat)) };
}

/** Pieces read from a saved draft: only choices the studio knows are kept. */
export function sanitiseParts(stored: unknown): Parts {
  const record = (stored && typeof stored === 'object' ? stored : {}) as Record<string, unknown>;
  const of = (value: unknown, defaults: object) => ({ ...defaults, ...(value && typeof value === 'object' ? value : {}) }) as Record<string, unknown>;
  return { trouser: sanitiseTrouser(of(record['trouser'], DEFAULT_PARTS.trouser)), waistcoat: sanitiseWaistcoat(of(record['waistcoat'], DEFAULT_PARTS.waistcoat)) };
}

/** One line for the review: what was chosen for a piece. */
export function partSummary(parts: Parts, part: Part): string {
  const label = (key: string) => Object.values(PART_STEPS).flatMap((s) => (s.part === part ? s.groups : []))
    .find((g) => g.key === key)?.choices.find((c) => c.id === partValue(parts, part, key))?.label ?? '';
  if (part === 'waistcoat') {
    const w = parts.waistcoat;
    return [label('closure'), `${label('bottom').toLowerCase()} bottom`, label('lapel').toLowerCase(), `${label('pockets').toLowerCase()} pockets`, w.back === 'lining' ? 'lining back' : 'cloth back'].join(', ');
  }
  const t = parts.trouser;
  return [
    label('fit'), label('rise').toLowerCase(), t.pleats === 'flat' ? 'flat front' : `${label('pleats').toLowerCase()}, ${label('pleatDir').toLowerCase()}`,
    label('waist').toLowerCase(), `${label('closure').toLowerCase()} closure`, t.braces === 'yes' ? 'brace buttons' : '',
    `${label('frontPocket').toLowerCase()} pockets`, t.backPocket === 'none' ? 'no back pockets' : `${label('backPocket').toLowerCase()} back`,
    t.coin === 'yes' ? 'coin pocket' : '', label('hem').toLowerCase(), `${label('fly').toLowerCase()} fly`,
  ].filter(Boolean).join(', ');
}
