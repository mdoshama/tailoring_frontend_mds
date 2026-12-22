import { ButtonOption, Choice, Cloth, Lining, SAMPLE_OPTIONS, THREAD_COLOURS, TONAL } from '../jacket-designer/jacket-options';
import { Camera } from '../jacket-designer/render/jacket-renderer';

/**
 * The waistcoat designer's option model.
 * Stock (suitings, linings and suit buttons) always comes from the admin catalogue in production.
 * The SAMPLE_* lists exist only for development.
 */
export type WaistcoatView = 'front' | 'back';

export interface WaistcoatDesign {
  fabric: string;
  /** Front and how many buttons: single-breasted with five or six, or double-breasted with six. */
  closure: string;
  /** How the fronts end: in points, or straight across. */
  bottom: string;
  lapel: string;
  pockets: string;
  /** What the back is cut from: the lining, or the same cloth as the front. Both have an adjuster. */
  back: string;
  lining: string;
  buttons: string;
  /** Buttonhole thread: 'tonal' (matched to the cloth) or any colour the customer chose, as "#rrggbb". */
  thread: string;
}

/** Stock fields start empty: the first item of the shop's own collection is offered until the customer chooses. */
export const DEFAULT_WAISTCOAT: WaistcoatDesign = {
  fabric: '', closure: 'sb5', bottom: 'points', lapel: 'none', pockets: 'two', back: 'lining', lining: '', buttons: '', thread: 'tonal',
};

/** Keys whose values are ids of catalogue items. */
export const WAISTCOAT_STOCK_KEYS = ['fabric', 'lining', 'buttons'] as const;
export type WaistcoatStockKey = (typeof WAISTCOAT_STOCK_KEYS)[number];

/** How a group's choices are pictured: a crop (an SVG viewBox) of the waistcoat drawn with that choice. */
export interface WaistcoatPicture { view: WaistcoatView; box: string }

export interface WaistcoatGroup {
  key: keyof WaistcoatDesign;
  title: string;
  choices: readonly Choice[];
  picture?: WaistcoatPicture;
  view?: WaistcoatView;
  toggle?: boolean;
  hint?: string;
}
export interface WaistcoatStep { id: string; title: string; view: WaistcoatView; groups: readonly WaistcoatGroup[] }

/** The shop's charge to make one waistcoat, and the cloth and lining it uses. */
/** `extraClothMetres` is the part of `clothMetres` added for the customer's size. */
export interface WaistcoatMaking { makingPrice: number; clothMetres: number; liningMetres: number; extraClothMetres?: number }

/** Everything the waistcoat designer can offer. */
export interface WaistcoatOptions {
  source: 'live' | 'sample' | 'empty';
  fabrics: readonly Cloth[];
  linings: readonly Lining[];
  buttons: readonly ButtonOption[];
  making: WaistcoatMaking | null;
  brands: readonly { id: string; name: string }[];
}

/** Development only. Never shown as stock in production. */
export const SAMPLE_WAISTCOAT_OPTIONS: WaistcoatOptions = {
  source: 'sample', fabrics: SAMPLE_OPTIONS.fabrics, linings: SAMPLE_OPTIONS.linings, buttons: SAMPLE_OPTIONS.buttons, making: null, brands: SAMPLE_OPTIONS.brands,
};

/** Nothing to offer: the shop has not published any suiting yet. */
export const EMPTY_WAISTCOAT_OPTIONS: WaistcoatOptions = { source: 'empty', fabrics: [], linings: [], buttons: [], making: null, brands: [] };

/** Crops of the drawing used to picture each choice. */
const WHOLE: WaistcoatPicture = { view: 'front', box: '160 70 280 390' };
const BOTTOM: WaistcoatPicture = { view: 'front', box: '205 268 190 190' };
const NECK: WaistcoatPicture = { view: 'front', box: '200 76 200 200' };
const BACK: WaistcoatPicture = { view: 'back', box: '160 70 280 390' };

export const WAISTCOAT_FRONT: readonly WaistcoatGroup[] = [
  { key: 'closure', title: 'Front', picture: WHOLE, choices: [
    { id: 'sb5', label: 'Five buttons', hint: 'Single-breasted, five buttons. The classic, and right under any jacket.' },
    { id: 'sb6', label: 'Six buttons', hint: 'Single-breasted, six buttons. Fastens higher, so more shows above the jacket.' },
    { id: 'db6', label: 'Double-breasted', hint: 'Six buttons in two rows, with a low sweeping line. The dressier front.' } ] },
  { key: 'bottom', title: 'Bottom', picture: BOTTOM, choices: [
    { id: 'points', label: 'Points', hint: 'The fronts end in two points, which lengthens the body. The usual single-breasted finish.' },
    { id: 'straight', label: 'Straight', hint: 'Cut level across. Clean and modern, and the finish for a double-breasted front.' } ] },
];
export const WAISTCOAT_DETAILS: readonly WaistcoatGroup[] = [
  { key: 'lapel', title: 'Lapels', picture: NECK, choices: [
    { id: 'none', label: 'No lapels', hint: 'A clean neckline. The usual waistcoat under a jacket.' },
    { id: 'notch', label: 'Notch', hint: 'A small step lapel. A touch of the jacket\'s own lapel.' },
    { id: 'peak', label: 'Peak', hint: 'Pointed lapels. Dressy, and good on a double-breasted front.' },
    { id: 'shawl', label: 'Shawl', hint: 'One smooth curve. For evening and weddings.' } ] },
  { key: 'pockets', title: 'Pockets', picture: WHOLE, choices: [
    { id: 'two', label: 'Two', hint: 'Two welt pockets at the waist. The standard.' },
    { id: 'four', label: 'Four', hint: 'Two more at the chest: the traditional watch-pocket front.' },
    { id: 'none', label: 'None', hint: 'The cleanest front.' } ] },
];
export const WAISTCOAT_BACK: WaistcoatGroup = {
  key: 'back', title: 'Back', view: 'back', picture: BACK, choices: [
    { id: 'lining', label: 'Lining', hint: 'A smooth lining back with an adjuster strap. Light under a jacket: the standard.' },
    { id: 'cloth', label: 'Same cloth', hint: 'The back in the same cloth as the front, with an adjuster. Warmer, and made to be seen without a jacket.' } ],
};

/** The journey. Cloth, measurements and the review have their own layouts; the rest are groups of choices. */
export const buildWaistcoatSteps = (o: WaistcoatOptions): readonly WaistcoatStep[] => [
  { id: 'fabric', title: 'Cloth', view: 'front', groups: [] },
  { id: 'front', title: 'Front', view: 'front', groups: WAISTCOAT_FRONT },
  { id: 'details', title: 'Lapels', view: 'front', groups: WAISTCOAT_DETAILS },
  { id: 'back', title: 'Back', view: 'back', groups: [WAISTCOAT_BACK, { key: 'lining', title: 'Lining', view: 'back', choices: o.linings }] },
  { id: 'buttons', title: 'Buttons', view: 'front', groups: [
    { key: 'buttons', title: 'Buttons', choices: o.buttons },
    { key: 'thread', title: 'Buttonhole thread', choices: [TONAL, ...THREAD_COLOURS] } ] },
  { id: 'measurements', title: 'Measurements', view: 'front', groups: [] },
  { id: 'summary', title: 'Review', view: 'front', groups: [] },
];

const box = (x: number, y: number, h: number): Camera => ({ x, y, w: (h * 444) / 628, h });

/** The waistcoat fills the picture: it is a short garment, so the whole of it is shown closer than a jacket. */
export const WAISTCOAT_WHOLE: Camera = box(138, 54, 458);
