import { ButtonOption, Choice, Cloth, MONO_FONTS, THREAD_COLOURS, TONAL } from '../jacket-designer/jacket-options';
import { Camera } from '../jacket-designer/render/jacket-renderer';

/**
 * The shirt designer's option model.
 * Stock (shirtings and shirt buttons) always comes from the admin catalogue in production.
 * The SAMPLE_* lists below exist only for development.
 */
export type ShirtView = 'front' | 'back' | 'side';

export interface ShirtDesign {
  fabric: string;
  fit: string;
  collar: string;
  /** How the collar and cuffs are made up: crisp (stiff interlining) or soft. */
  collarFeel: string;
  sleeve: string;
  cuff: string;
  front: string;
  pocket: string;
  back: string;
  hem: string;
  buttons: string;
  /** Buttonhole thread: 'tonal' (matched to the cloth) or any colour the customer chose, as "#rrggbb". */
  thread: string;
  /** White collar and cuffs on a coloured shirt: 'yes' or 'no'. */
  contrast: string;
  monogram: string;
  monoFont: string;
  monoThread: string;
  monoPlace: string;
  /** How many shirts of this design, as text ('1' to '20'). */
  quantity: string;
}

export const SHIRT_MONOGRAM_MAX = 5;
export const MAX_QUANTITY = 20;
const NAVY = '#1c2a4a';

/** Stock fields start empty: the first item of the shop's own collection is offered until the customer chooses. */
export const DEFAULT_SHIRT: ShirtDesign = {
  fabric: '', fit: 'tailored', collar: 'spread', collarFeel: 'crisp', sleeve: 'long', cuff: 'barrel1',
  front: 'placket', pocket: 'none', back: 'side', hem: 'rounded',
  buttons: '', thread: 'tonal', contrast: 'no',
  monogram: '', monoFont: 'block', monoThread: NAVY, monoPlace: 'cuff', quantity: '1',
};

/** Keys whose values are ids of catalogue items. */
export const SHIRT_STOCK_KEYS = ['fabric', 'buttons'] as const;
export type ShirtStockKey = (typeof SHIRT_STOCK_KEYS)[number];

/** How a group's choices are pictured: a crop (an SVG viewBox) of the shirt drawn with that choice. */
export interface ShirtPicture { view: ShirtView; box: string }

export interface ShirtGroup {
  key: keyof ShirtDesign;
  title: string;
  choices: readonly Choice[];
  /** Picture each choice instead of describing it in words. */
  picture?: ShirtPicture;
  /** The side of the shirt this choice is seen on. */
  view?: ShirtView;
  /** An on/off switch: choices are 'no' and 'yes'. */
  toggle?: boolean;
  hint?: string;
}
export interface ShirtStep { id: string; title: string; view: ShirtView; groups: readonly ShirtGroup[] }

/** The shop's charge to make one shirt, and the cloth it uses. */
/** `extraClothMetres` is the part of `clothMetres` added for the customer's size. */
export interface ShirtMaking { makingPrice: number; clothMetres: number; extraClothMetres?: number }

/** Everything the shirt designer can offer. */
export interface ShirtOptions {
  source: 'live' | 'sample' | 'empty';
  fabrics: readonly Cloth[];
  buttons: readonly ButtonOption[];
  making: ShirtMaking | null;
  brands: readonly { id: string; name: string }[];
}

const GRAIN = [1.6, 1.6, 0.3] as const;
const WHITE = '#fbfbf9';
const shirting = (id: string, label: string, note: string, base: string, accent: string, pattern: Cloth['pattern']): Cloth => ({
  id, label, note, base, accent, edge: '#8d949c', pattern, grain: GRAIN, swatch: base, use: 'SHIRTING',
  brand: 'Sample shirtings', brandId: 'sample', spec: [note], patternName: note,
});

export const SAMPLE_SHIRTINGS: readonly Cloth[] = [
  shirting('white-poplin', 'White poplin', 'Poplin', '#f4f4f1', '#e9e9e5', 'poplin'),
  shirting('sky-poplin', 'Sky blue poplin', 'Poplin', '#bcd3ec', '#afc8e4', 'poplin'),
  shirting('blue-oxford', 'Blue oxford', 'Oxford', '#7f9fcb', WHITE, 'oxford'),
  shirting('pink-end-on-end', 'Pink end-on-end', 'End-on-end', '#e2a3b4', WHITE, 'endonend'),
  shirting('blue-bengal', 'Blue Bengal stripe', 'Bengal stripe', '#3f6fb5', WHITE, 'bengal'),
  shirting('navy-gingham', 'Navy gingham', 'Gingham', '#2f4270', WHITE, 'gingham'),
  shirting('white-twill', 'White twill', 'Twill', '#f2f2ee', '#e2e2dc', 'twill'),
  shirting('blue-herringbone', 'Blue herringbone', 'Herringbone', '#a9c0de', '#c6d6ea', 'herringbone'),
  shirting('ecru-linen', 'Ecru linen', 'Linen', '#e4dcc8', '#d3c9b0', 'linen'),
];

const SAMPLE_BUTTONS: readonly ButtonOption[] = [
  { id: 'pearl-white', label: 'White mother-of-pearl', swatch: '#f1efe9', base: '#f1efe9', rim: '#cfccc2', kind: 'MOTHER_OF_PEARL', pricePerSet: 0 },
  { id: 'pearl-smoke', label: 'Smoked mother-of-pearl', swatch: '#6f7078', base: '#6f7078', rim: '#44454c', kind: 'MOTHER_OF_PEARL', pricePerSet: 0 },
  { id: 'navy', label: 'Navy', swatch: '#1c2742', base: '#1c2742', rim: '#0d1426', kind: 'RESIN', pricePerSet: 0 },
];

/** Development only. Never shown as stock in production. */
export const SAMPLE_SHIRT_OPTIONS: ShirtOptions = {
  source: 'sample', fabrics: SAMPLE_SHIRTINGS, buttons: SAMPLE_BUTTONS, making: null, brands: [{ id: 'sample', name: 'Sample shirtings' }],
};

/** Nothing to offer: the shop has not published any shirting yet. */
export const EMPTY_SHIRT_OPTIONS: ShirtOptions = { source: 'empty', fabrics: [], buttons: [], making: null, brands: [] };

/** Crops of the drawing used to picture each choice. */
const WHOLE: ShirtPicture = { view: 'front', box: '78 62 444 530' };
const COLLAR: ShirtPicture = { view: 'front', box: '218 58 164 164' };
/** The cuff of the sleeve on the viewer's right. */
const CUFF: ShirtPicture = { view: 'front', box: '422 466 92 92' };
const FRONT: ShirtPicture = { view: 'front', box: '236 112 128 128' };
const POCKET: ShirtPicture = { view: 'front', box: '306 216 122 122' };
const BACK: ShirtPicture = { view: 'back', box: '116 76 368 368' };
const HEM: ShirtPicture = { view: 'front', box: '160 330 280 280' };

const ON_OFF: readonly Choice[] = [{ id: 'no', label: 'Off' }, { id: 'yes', label: 'On' }];

export const SHIRT_FITS: readonly Choice[] = [
  { id: 'slim', label: 'Slim', hint: 'Close through the chest and waist, with a narrower sleeve.' },
  { id: 'tailored', label: 'Tailored', hint: 'Shaped at the waist with room to move. Our usual cut.' },
  { id: 'classic', label: 'Classic', hint: 'Straight and generous through the body.' },
];

export const MONO_PLACES: readonly Choice[] = [
  { id: 'cuff', label: 'Left cuff', hint: 'On the cuff of your left sleeve. The usual place in America.' },
  { id: 'chest', label: 'Chest', hint: 'On the left chest, or on the pocket if the shirt has one. The usual place in Europe.' },
  { id: 'waist', label: 'Waist', hint: 'Low on the left front, hidden when a jacket is buttoned.' },
];

/** The journey. Cloth, measurements and the review have their own layouts; the rest are groups of choices. */
export const buildShirtSteps = (o: ShirtOptions): readonly ShirtStep[] => [
  { id: 'fabric', title: 'Cloth', view: 'front', groups: [] },
  { id: 'fit', title: 'Fit', view: 'front', groups: [{ key: 'fit', title: 'Fit', picture: WHOLE, choices: SHIRT_FITS }] },
  { id: 'collar', title: 'Collar', view: 'front', groups: [
    { key: 'collar', title: 'Shape', picture: COLLAR, choices: [
      { id: 'spread', label: 'Spread', hint: 'Points set apart. The business collar: takes any tie, and sits well open.' },
      { id: 'cutaway', label: 'Cutaway', hint: 'Points swept wide, almost level. Bold, for a full tie knot.' },
      { id: 'point', label: 'Point', hint: 'Points close together. The classic American collar, for a small knot.' },
      { id: 'buttondown', label: 'Button-down', hint: 'Points buttoned to the shirt, with a soft roll. Relaxed.' },
      { id: 'club', label: 'Club', hint: 'Rounded points. A quiet, old-school detail.' },
      { id: 'band', label: 'Band', hint: 'A stand with no leaf. Worn open, never with a tie.' },
      { id: 'wing', label: 'Wing', hint: 'For a bow tie and a dinner jacket only.' } ] },
    { key: 'collarFeel', title: 'Collar and cuffs', choices: [
      { id: 'crisp', label: 'Crisp', hint: 'A firm interlining that stands smartly under a jacket.' },
      { id: 'soft', label: 'Soft', hint: 'A light interlining for an easy, natural collar.' } ] } ] },
  { id: 'cuffs', title: 'Sleeves', view: 'front', groups: [
    { key: 'sleeve', title: 'Sleeves', picture: WHOLE, choices: [{ id: 'long', label: 'Long' }, { id: 'short', label: 'Short' }] },
    { key: 'cuff', title: 'Cuffs', picture: CUFF, choices: [
      { id: 'barrel1', label: 'One button, rounded', hint: 'The everyday cuff: one button and a rounded corner.' },
      { id: 'barrel2', label: 'Two buttons, mitred', hint: 'A deeper cuff with an angled corner. A little dressier.' },
      { id: 'french', label: 'French (double)', hint: 'Folded back and fastened with your own cufflinks. The formal cuff.' },
      { id: 'cocktail', label: 'Cocktail', hint: 'A turn-back cuff that fastens with two buttons, no links needed.' } ] } ] },
  { id: 'front', title: 'Front', view: 'front', groups: [
    { key: 'front', title: 'Front', picture: FRONT, choices: [
      { id: 'placket', label: 'Standard placket', hint: 'A stitched band down the front. Right for any shirt.' },
      { id: 'plain', label: 'Plain front', hint: 'No band, only the buttons. Cleaner and a little dressier.' },
      { id: 'hidden', label: 'Hidden buttons', hint: 'The buttons are covered by a fly. For evening shirts.' } ] },
    { key: 'pocket', title: 'Chest pocket', picture: POCKET, choices: [
      { id: 'none', label: 'No pocket', hint: 'The smartest front.' },
      { id: 'one', label: 'One pocket', hint: 'On the left chest. More relaxed.' } ] } ] },
  { id: 'back', title: 'Back', view: 'back', groups: [
    { key: 'back', title: 'Back', view: 'back', picture: BACK, choices: [
      { id: 'side', label: 'Side pleats', hint: 'Two small pleats at the shoulders. Room to reach forward, and the dressy choice.' },
      { id: 'box', label: 'Box pleat', hint: 'One pleat down the centre. The most room, and the most relaxed.' },
      { id: 'darts', label: 'Darts', hint: 'Two long seams that draw the back in. For the closest fit.' },
      { id: 'plain', label: 'Plain', hint: 'No pleats: a clean, flat back.' } ] },
    { key: 'hem', title: 'Hem', view: 'front', picture: HEM, choices: [
      { id: 'rounded', label: 'Rounded tails', hint: 'Longer at front and back so it stays tucked in.' },
      { id: 'straight', label: 'Straight', hint: 'Cut level, to wear outside your trousers.' } ] } ] },
  { id: 'buttons', title: 'Buttons', view: 'front', groups: [
    { key: 'buttons', title: 'Buttons', choices: o.buttons },
    { key: 'thread', title: 'Buttonhole thread', choices: [TONAL, ...THREAD_COLOURS] },
    { key: 'contrast', title: 'White collar and cuffs', toggle: true, choices: ON_OFF, hint: 'Collar and cuffs in white on a coloured or striped shirt.' } ] },
  { id: 'monogram', title: 'Monogram', view: 'front', groups: [
    { key: 'monoPlace', title: 'Where', choices: MONO_PLACES },
    { key: 'monoThread', title: 'Monogram thread', choices: THREAD_COLOURS },
    { key: 'monoFont', title: 'Lettering', choices: MONO_FONTS } ] },
  { id: 'measurements', title: 'Measurements', view: 'front', groups: [] },
  { id: 'summary', title: 'Review', view: 'front', groups: [] },
];

const box = (x: number, y: number, h: number): Camera => ({ x, y, w: (h * 444) / 628, h });

/** Close-up views of the shirt picture, so that a small change can be seen without hunting for it. */
export const SHIRT_CLOSE_UPS = {
  /** The collar in the side view. */
  collarSide: box(232, 50, 200),
  collar: box(222, 46, 220),
  /** The cuff of the sleeve on the viewer's right: the wearer's left, where the monogram goes. */
  cuff: box(414, 426, 150),
  chest: box(307, 196, 170),
  waist: box(292, 360, 170),
  front: box(194, 110, 300),
} as const satisfies Record<string, Camera>;

/** The number of shirts as a whole number between 1 and the most allowed. */
export function shirtCount(d: ShirtDesign): number {
  const n = Math.floor(Number(d.quantity));
  return Number.isFinite(n) ? Math.min(MAX_QUANTITY, Math.max(1, n)) : 1;
}

/** The monogram as it is sewn: the text (in capitals where the lettering calls for it) and its typeface. */
export function shirtLettering(d: ShirtDesign): { text: string; family: string; italic: boolean } {
  const font = MONO_FONTS.find((f) => f.id === d.monoFont) ?? MONO_FONTS[0];
  return { text: font.upper ? d.monogram.toUpperCase() : d.monogram, family: font.family, italic: !!font.italic };
}
