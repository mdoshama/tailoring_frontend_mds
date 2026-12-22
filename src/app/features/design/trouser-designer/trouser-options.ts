import { ButtonOption, Choice, Cloth, SAMPLE_OPTIONS, THREAD_COLOURS, TONAL } from '../jacket-designer/jacket-options';
import { Camera } from '../jacket-designer/render/jacket-renderer';

/**
 * The trouser designer's option model.
 * Stock (suitings and suit buttons) always comes from the admin catalogue in production: trousers are cut from
 * the same cloths as jackets, so a customer can order a pair to match. The SAMPLE_* lists exist only for development.
 */
export type TrouserView = 'front' | 'side' | 'back';

export interface TrouserDesign {
  fabric: string;
  /** How the leg is cut: slim, tapered, classic (straight) or wide. */
  fit: string;
  /** Where the waistband sits: mid (on the hip bones) or high (at the natural waist). */
  rise: string;
  /** Front: flat, one pleat or two pleats each side. */
  pleats: string;
  /** Which way a pleat opens: forward (towards the fly) or reverse (towards the pockets). */
  pleatDir: string;
  /** What holds the trousers up: belt loops, side adjusters with a buckle, or side tabs with a button. */
  waist: string;
  /** How the waistband fastens: plain (edge to edge) or with an extended tab. */
  closure: string;
  /** Buttons inside the waistband for braces: 'yes' or 'no'. */
  braces: string;
  frontPocket: string;
  backPocket: string;
  backPocketStyle: string;
  /** A small coin pocket under the waistband: 'yes' or 'no'. */
  coin: string;
  hem: string;
  fly: string;
  buttons: string;
  /** Buttonhole thread: 'tonal' (matched to the cloth) or any colour the customer chose, as "#rrggbb". */
  thread: string;
  /** Lined at the front to the knee: 'yes' or 'no'. */
  lining: string;
  /** How many pairs of this design, as text ('1' to '20'). */
  quantity: string;
}

export const MAX_QUANTITY = 20;

/** Stock fields start empty: the first item of the shop's own collection is offered until the customer chooses. */
export const DEFAULT_TROUSER: TrouserDesign = {
  fabric: '', fit: 'tapered', rise: 'mid', pleats: 'flat', pleatDir: 'reverse',
  waist: 'loops', closure: 'plain', braces: 'no',
  frontPocket: 'slant', backPocket: 'two', backPocketStyle: 'button', coin: 'no',
  hem: 'plain', fly: 'zip', buttons: '', thread: 'tonal', lining: 'yes', quantity: '1',
};

/** Keys whose values are ids of catalogue items. */
export const TROUSER_STOCK_KEYS = ['fabric', 'buttons'] as const;
export type TrouserStockKey = (typeof TROUSER_STOCK_KEYS)[number];

/** How a group's choices are pictured: a crop (an SVG viewBox) of the trousers drawn with that choice. */
export interface TrouserPicture { view: TrouserView; box: string }

export interface TrouserGroup {
  key: keyof TrouserDesign;
  title: string;
  choices: readonly Choice[];
  /** Picture each choice instead of describing it in words. */
  picture?: TrouserPicture;
  /** The side of the trousers this choice is seen on. */
  view?: TrouserView;
  /** An on/off switch: choices are 'no' and 'yes'. */
  toggle?: boolean;
  hint?: string;
}
export interface TrouserStep { id: string; title: string; view: TrouserView; groups: readonly TrouserGroup[] }

/** The shop's charge to make one pair, and the cloth it uses. */
/** `extraClothMetres` is the part of `clothMetres` added for the customer's size. */
export interface TrouserMaking { makingPrice: number; clothMetres: number; extraClothMetres?: number }

/** Everything the trouser designer can offer. */
export interface TrouserOptions {
  source: 'live' | 'sample' | 'empty';
  fabrics: readonly Cloth[];
  buttons: readonly ButtonOption[];
  making: TrouserMaking | null;
  brands: readonly { id: string; name: string }[];
}

/** Development only. Never shown as stock in production. */
export const SAMPLE_TROUSER_OPTIONS: TrouserOptions = {
  source: 'sample', fabrics: SAMPLE_OPTIONS.fabrics, buttons: SAMPLE_OPTIONS.buttons, making: null, brands: SAMPLE_OPTIONS.brands,
};

/** Nothing to offer: the shop has not published any suiting yet. */
export const EMPTY_TROUSER_OPTIONS: TrouserOptions = { source: 'empty', fabrics: [], buttons: [], making: null, brands: [] };

/** Crops of the drawing used to picture each choice. */
const WHOLE: TrouserPicture = { view: 'front', box: '110 18 380 570' };
const TOP: TrouserPicture = { view: 'front', box: '160 22 280 280' };
const WAIST: TrouserPicture = { view: 'side', box: '212 22 176 176' };
const CLOSURE: TrouserPicture = { view: 'front', box: '230 28 140 140' };
const POCKET: TrouserPicture = { view: 'side', box: '205 28 190 190' };
const SEAT: TrouserPicture = { view: 'back', box: '170 28 260 260' };
const HEM: TrouserPicture = { view: 'front', box: '140 418 190 190' };

const ON_OFF: readonly Choice[] = [{ id: 'no', label: 'Off' }, { id: 'yes', label: 'On' }];

export const TROUSER_FITS: readonly Choice[] = [
  { id: 'slim', label: 'Slim', hint: 'Close through the thigh with a narrow bottom. Best with a flat front.' },
  { id: 'tapered', label: 'Tapered', hint: 'Room in the thigh, narrowing below the knee. Our usual cut.' },
  { id: 'classic', label: 'Classic', hint: 'Straight from the thigh to the shoe. Timeless under a jacket.' },
  { id: 'wide', label: 'Wide', hint: 'A full leg that hangs from the hip. Best with pleats and turn-ups.' },
];

/** The journey. Cloth, measurements and the review have their own layouts; the rest are groups of choices. */
export const buildTrouserSteps = (o: TrouserOptions): readonly TrouserStep[] => [
  { id: 'fabric', title: 'Cloth', view: 'front', groups: [] },
  { id: 'fit', title: 'Fit', view: 'front', groups: [
    { key: 'fit', title: 'Leg', picture: WHOLE, choices: TROUSER_FITS },
    { key: 'rise', title: 'Rise', picture: WHOLE, choices: [
      { id: 'mid', label: 'Mid rise', hint: 'Sits on the hip bones. The modern, everyday height.' },
      { id: 'high', label: 'High rise', hint: 'Sits at your natural waist. Lengthens the leg, and the right height for pleats and braces.' } ] } ] },
  { id: 'front', title: 'Front', view: 'front', groups: [
    { key: 'pleats', title: 'Front', picture: TOP, choices: [
      { id: 'flat', label: 'Flat front', hint: 'No pleats: a clean, modern front.' },
      { id: 'one', label: 'One pleat', hint: 'A single pleat each side for room over the thigh.' },
      { id: 'two', label: 'Two pleats', hint: 'Two pleats each side. The most room, and the classic look.' } ] },
    { key: 'pleatDir', title: 'Pleat direction', picture: TOP, choices: [
      { id: 'reverse', label: 'Reverse', hint: 'Opens towards the pockets. The Italian way, and the usual one today.' },
      { id: 'forward', label: 'Forward', hint: 'Opens towards the fly. The English way: a flatter, cleaner front.' } ] } ] },
  { id: 'waist', title: 'Waistband', view: 'side', groups: [
    { key: 'waist', title: 'Fastening', view: 'side', picture: WAIST, choices: [
      { id: 'loops', label: 'Belt loops', hint: 'For a belt. Right for business and casual trousers.' },
      { id: 'adjusters', label: 'Side adjusters', hint: 'A strap and buckle at each hip. A clean waistband with no belt: the bespoke choice.' },
      { id: 'tabs', label: 'Side tabs', hint: 'A buttoned tab at each hip. As clean as adjusters, with a softer look.' } ] },
    { key: 'closure', title: 'Closure', view: 'front', picture: CLOSURE, choices: [
      { id: 'plain', label: 'Plain', hint: 'The waistband meets at the centre and fastens out of sight.' },
      { id: 'extended', label: 'Extended tab', hint: 'The waistband runs past the centre and buttons to one side. A tailor\'s detail.' } ] },
    { key: 'braces', title: 'Brace buttons', toggle: true, choices: ON_OFF, hint: 'Six buttons inside the waistband, for braces.' } ] },
  { id: 'pockets', title: 'Pockets', view: 'side', groups: [
    { key: 'frontPocket', title: 'Front pockets', view: 'side', picture: POCKET, choices: [
      { id: 'slant', label: 'Slanted', hint: 'Cut at an angle, so your hand slides in. The tailored standard.' },
      { id: 'seam', label: 'On the seam', hint: 'Hidden in the side seam. The cleanest line.' },
      { id: 'frog', label: 'Frogmouth', hint: 'Cut across the front, like jeans. Relaxed, and only on a flat front.' } ] },
    { key: 'backPocket', title: 'Back pockets', view: 'back', picture: SEAT, choices: [
      { id: 'two', label: 'Two', hint: 'One on each side.' },
      { id: 'one', label: 'One', hint: 'On the right only.' },
      { id: 'none', label: 'None', hint: 'The cleanest seat.' } ] },
    { key: 'backPocketStyle', title: 'Back pocket style', view: 'back', picture: SEAT, choices: [
      { id: 'button', label: 'Jetted, with button', hint: 'A narrow slit that buttons shut.' },
      { id: 'jetted', label: 'Jetted', hint: 'A narrow slit with no button. A little dressier.' } ] },
    { key: 'coin', title: 'Coin pocket', view: 'front', toggle: true, choices: ON_OFF, hint: 'A small pocket under the waistband on the right.' } ] },
  { id: 'hem', title: 'Hem', view: 'front', groups: [
    { key: 'hem', title: 'Hem', picture: HEM, choices: [
      { id: 'plain', label: 'Plain', hint: 'A clean hem. Sleek, and right for slim trousers.' },
      { id: 'turnup4', label: 'Turn-ups, 4 cm', hint: 'The classic turn-up. Its weight helps the leg hang straight.' },
      { id: 'turnup5', label: 'Turn-ups, 5 cm', hint: 'A deeper turn-up that makes more of a statement.' } ] },
    { key: 'fly', title: 'Fly', choices: [
      { id: 'zip', label: 'Zip', hint: 'Quick and flat. The usual choice.' },
      { id: 'button', label: 'Buttons', hint: 'The traditional fly, as on old bespoke trousers.' } ] } ] },
  { id: 'buttons', title: 'Buttons', view: 'back', groups: [
    { key: 'buttons', title: 'Buttons', choices: o.buttons },
    { key: 'thread', title: 'Buttonhole thread', choices: [TONAL, ...THREAD_COLOURS] },
    { key: 'lining', title: 'Lined to the knee', toggle: true, choices: ON_OFF, hint: 'A smooth lining inside the front of each leg, so wool does not catch on the knee.' } ] },
  { id: 'measurements', title: 'Measurements', view: 'front', groups: [] },
  { id: 'summary', title: 'Review', view: 'front', groups: [] },
];

const box = (x: number, y: number, h: number): Camera => ({ x, y, w: (h * 444) / 628, h });

/** Close-up views of the picture, so that a small change can be seen without hunting for it. */
export const TROUSER_CLOSE_UPS = {
  /** The waistband and the top of the trousers, from whichever side is showing. */
  top: box(176, 8, 350),
  hem: box(130, 378, 240),
} as const satisfies Record<string, Camera>;

/** The number of pairs as a whole number between 1 and the most allowed. */
export function trouserCount(d: TrouserDesign): number {
  const n = Math.floor(Number(d.quantity));
  return Number.isFinite(n) ? Math.min(MAX_QUANTITY, Math.max(1, n)) : 1;
}
