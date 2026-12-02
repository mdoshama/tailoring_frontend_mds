/**
 * The jacket designer's option model.
 * Stock (cloth, lining, buttons, threads) always comes from the admin catalogue in production.
 * The SAMPLE_* lists below exist only for development and the home-page drawings.
 */
export type View = 'front' | 'side' | 'back' | 'inside';

export interface JacketDesign {
  house: string;
  fabric: string;
  closure: string;
  construction: string;
  length: string;
  lapel: string;
  lapelWidth: string;
  gorge: string;
  pocket: string;
  pocketSlant: string;
  ticket: string;
  breast: string;
  sleeveButtons: string;
  cuff: string;
  vents: string;
  buttons: string;
  thread: string;
  lining: string;
  monogram: string;
  monoFont: string;
  monoThread: string;
  /** The colour of the piping along the lining and of the inside pocket edges. */
  piping: string;
  /** Decorative hand stitching, each 'yes' or 'no'. Off by default: the jacket starts clean. */
  lapelStitch: string;
  pocketStitch: string;
  cuffStitch: string;
}

/** Stock fields start empty: the first item of the shop's own collection is offered until the customer chooses. */
export const DEFAULT_DESIGN: JacketDesign = {
  house: 'classic', fabric: '', closure: 'sb2', construction: 'half', length: 'regular',
  lapel: 'notch', lapelWidth: 'classic', gorge: 'classic',
  pocket: 'flap', pocketSlant: 'straight', ticket: 'no', breast: 'welt',
  sleeveButtons: '4', cuff: 'working', vents: 'side',
  buttons: '', thread: 'tonal', lining: '', monogram: '', monoFont: 'script', monoThread: '', piping: 'ivory',
  lapelStitch: 'no', pocketStitch: 'no', cuffStitch: 'no',
};

/**
 * Piping colours. "Match the lining" has no colour of its own: it takes the chosen lining's.
 * The ids are stored on orders, so keep them when changing a colour or a name.
 */
export const PIPING: readonly Choice[] = [
  { id: 'ivory', label: 'Ivory', swatch: '#efe9dc' },
  { id: 'match', label: 'Match the lining' },
  { id: 'white', label: 'White', swatch: '#f7f7f5' },
  { id: 'cream', label: 'Cream', swatch: '#e6d9b8' },
  { id: 'champagne', label: 'Champagne', swatch: '#d8c39a' },
  { id: 'gold', label: 'Gold', swatch: '#b8923a' },
  { id: 'mustard', label: 'Mustard', swatch: '#c79a1e' },
  { id: 'yellow', label: 'Yellow', swatch: '#e3c23c' },
  { id: 'orange', label: 'Orange', swatch: '#d2691e' },
  { id: 'rust', label: 'Rust', swatch: '#a14a22' },
  { id: 'red', label: 'Red', swatch: '#a3242b' },
  { id: 'burgundy', label: 'Burgundy', swatch: '#6b1f2a' },
  { id: 'wine', label: 'Wine', swatch: '#4f1522' },
  { id: 'pink', label: 'Pink', swatch: '#d98aa0' },
  { id: 'fuchsia', label: 'Fuchsia', swatch: '#b0336f' },
  { id: 'purple', label: 'Purple', swatch: '#5b2a6e' },
  { id: 'lilac', label: 'Lilac', swatch: '#a892c4' },
  { id: 'sky', label: 'Sky blue', swatch: '#7fa8c9' },
  { id: 'royal', label: 'Royal blue', swatch: '#1f47a8' },
  { id: 'navy', label: 'Navy', swatch: '#1c2a4a' },
  { id: 'teal', label: 'Teal', swatch: '#1f6f73' },
  { id: 'turquoise', label: 'Turquoise', swatch: '#3fa9a3' },
  { id: 'emerald', label: 'Emerald', swatch: '#1f7a4d' },
  { id: 'green', label: 'Bottle green', swatch: '#1f4d3a' },
  { id: 'olive', label: 'Olive', swatch: '#6b6a2f' },
  { id: 'sage', label: 'Sage', swatch: '#9aa88a' },
  { id: 'tan', label: 'Tan', swatch: '#b08a5a' },
  { id: 'brown', label: 'Brown', swatch: '#5a3a24' },
  { id: 'chocolate', label: 'Chocolate', swatch: '#3a2418' },
  { id: 'silver', label: 'Silver grey', swatch: '#b9bcc2' },
  { id: 'grey', label: 'Mid grey', swatch: '#7c7f86' },
  { id: 'charcoal', label: 'Charcoal', swatch: '#3a3c42' },
  { id: 'black', label: 'Black', swatch: '#1b1b1d' },
];

/** The colour to draw the piping in, given the lining it sits on. */
export function pipingColour(id: string, liningBase: string): string {
  return PIPING.find((p) => p.id === id)?.swatch ?? liningBase;
}

/** A style of lettering for the monogram. `upper` styles are sewn in capitals. */
export interface MonoFont extends Choice { family: string; italic?: boolean; upper?: boolean }

/**
 * Monogram lettering. These use typefaces already on the customer's device, so no font files are loaded;
 * each lists fallbacks, and a device without the first one draws the next. The ids are stored on orders.
 */
export const MONO_FONTS: readonly MonoFont[] = [
  { id: 'script', label: 'Script', family: "'Snell Roundhand', 'Brush Script MT', 'Segoe Script', 'Apple Chancery', cursive" },
  { id: 'serif', label: 'Serif', family: "Georgia, 'Times New Roman', serif" },
  { id: 'italic', label: 'Italic', family: "Georgia, 'Times New Roman', serif", italic: true },
  { id: 'classic', label: 'Classic', family: "Didot, 'Bodoni 72', 'Bodoni MT', 'Playfair Display', Georgia, serif" },
  { id: 'block', label: 'Block capitals', family: "-apple-system, 'Helvetica Neue', Arial, sans-serif", upper: true },
  { id: 'engraved', label: 'Engraved capitals', family: "Copperplate, 'Copperplate Gothic Light', Palatino, 'Palatino Linotype', serif", upper: true },
  { id: 'modern', label: 'Modern', family: "'Avenir Next', Avenir, 'Century Gothic', 'Segoe UI', sans-serif" },
  { id: 'typewriter', label: 'Typewriter', family: "'American Typewriter', 'Courier New', Courier, monospace" },
];

/** The monogram as it is sewn: the text (in capitals where the lettering calls for it) and its typeface. */
export function monoLettering(d: JacketDesign): { text: string; family: string; italic: boolean } {
  const font = MONO_FONTS.find((f) => f.id === d.monoFont) ?? MONO_FONTS[0];
  return { text: font.upper ? d.monogram.toUpperCase() : d.monogram, family: font.family, italic: !!font.italic };
}

/** Keys whose values are ids of catalogue items. */
export const STOCK_KEYS = ['fabric', 'lining', 'buttons', 'thread', 'monoThread'] as const;
export type StockKey = (typeof STOCK_KEYS)[number];

/** `meta` is a short factual line (spec and price) shown with the choice. */
export interface Choice { id: string; label: string; swatch?: string; hint?: string; meta?: string; price?: number }
/** How a group's choices are pictured: a crop of the real jacket drawing, or swatches. */
export interface Picture { view: View; box: string }
export interface Group { key: keyof JacketDesign; title: string; choices: readonly Choice[]; view?: View; picture?: Picture; /** An on/off switch: choices are 'no' and 'yes'. */ toggle?: boolean; hint?: string }
export interface Step { id: string; title: string; view: View; groups: readonly Group[] }

export type Weave = 'solid' | 'twill' | 'pinstripe' | 'chalkstripe' | 'herringbone' | 'windowpane' | 'birdseye' | 'fleck' | 'linen';

export interface Cloth extends Choice {
  note: string; base: string; accent: string; edge: string; pattern: Weave;
  /** Surface grain: [frequency x, frequency y, strength]. */
  grain: readonly [number, number, number];
  /** Evening cloth: lapels are faced in satin. */
  satin?: boolean;
  /** Real cloth photo from the catalogue; drawn in place of the generated weave. */
  photo?: string;
  thumb?: string;
  brandId?: string;
  brand?: string;
  collection?: string;
  composition?: string;
  weight?: string;
  colourName?: string;
  patternName?: string;
  /** Specification lines (composition, weight, ...) for the cloth book. */
  spec?: readonly string[];
  pricePerMetre?: number;
}
export interface Lining extends Choice { base: string; accent: string; pattern: 'solid' | 'stripe' | 'dot'; photo?: string; thumb?: string; brand?: string; pricePerMetre?: number }
export interface ButtonOption extends Choice {
  rim: string;
  /** Plain colour used to draw the button; `swatch` may be a photo for the chip. */
  base?: string;
  thumb?: string;
  /** The shop's photo of the button. When there is one, the jacket is drawn with it. */
  photo?: string;
  material?: string;
  /** The catalogue's material code (HORN, COROZO, ...), which decides how a button with no photo is drawn. */
  kind?: string;
  pricePerSet?: number;
}
export interface Thread extends Choice { colour: string }

/** The shop's charge to make a jacket with one construction, and the cloth it uses. */
export interface Making { construction: string; makingPrice: number; clothMetres: number; liningMetres: number }

/** Everything the designer can offer. */
export interface DesignOptions {
  source: 'live' | 'sample' | 'empty';
  fabrics: readonly Cloth[];
  linings: readonly Lining[];
  buttons: readonly ButtonOption[];
  /** Buttonhole threads; "tonal" (matched to the cloth) is always offered first. */
  threads: readonly Thread[];
  monoThreads: readonly Thread[];
  making: readonly Making[];
  brands: readonly { id: string; name: string }[];
}

const WORSTED = [1.3, 1.3, 0.55] as const;
const FLANNEL = [0.85, 0.85, 0.95] as const;
const TWEED = [0.6, 0.6, 1.25] as const;
const LINEN = [0.03, 0.9, 1.1] as const;

const cloth = (id: string, label: string, note: string, base: string, accent: string, edge: string, pattern: Weave, grain: Cloth['grain']): Cloth =>
  ({ id, label, note, base, accent, edge, pattern, grain, swatch: base, brand: 'Sample cloths', brandId: 'sample', spec: [note] });
const lining = (id: string, label: string, base: string, accent: string, pattern: Lining['pattern']): Lining =>
  ({ id, label, base, accent, pattern, swatch: base });
const colour = (id: string, label: string, swatch: string): Choice => ({ id, label, swatch });

export const FABRICS: readonly Cloth[] = [
  cloth('navy-twill', 'Navy twill', 'Worsted wool', '#1e2942', '#2b3958', '#0e1524', 'twill', WORSTED),
  cloth('charcoal-twill', 'Charcoal twill', 'Worsted wool', '#34363b', '#42454b', '#17181b', 'twill', WORSTED),
  cloth('charcoal-pinstripe', 'Charcoal pinstripe', 'Worsted wool', '#2c2e33', '#9a9ea6', '#131417', 'pinstripe', WORSTED),
  cloth('navy-chalkstripe', 'Navy chalk stripe', 'Wool flannel', '#222c45', '#c9ccd4', '#10172a', 'chalkstripe', FLANNEL),
  cloth('grey-flannel', 'Mid-grey flannel', 'Wool flannel', '#7b7e83', '#85888d', '#4f5256', 'solid', FLANNEL),
  cloth('grey-birdseye', 'Light grey birdseye', 'Worsted wool', '#a4a8ae', '#80848b', '#696d73', 'birdseye', WORSTED),
  cloth('navy-herringbone', 'Navy herringbone', 'Wool', '#222d4a', '#39496f', '#101829', 'herringbone', FLANNEL),
  cloth('brown-herringbone', 'Brown herringbone', 'Wool tweed', '#5f4a38', '#7d6650', '#3a2c20', 'herringbone', TWEED),
  cloth('olive-fleck', 'Olive fleck tweed', 'Wool tweed', '#5a5c43', '#6b6d52', '#393b2a', 'fleck', TWEED),
  cloth('brown-windowpane', 'Brown windowpane', 'Wool', '#6a5340', '#a88e72', '#443424', 'windowpane', FLANNEL),
  cloth('sand-linen', 'Sand linen', 'Linen', '#cdbf9f', '#b3a482', '#8c8166', 'linen', LINEN),
  { ...cloth('black-barathea', 'Black barathea', 'Evening wool', '#17181a', '#1f2023', '#3a3c40', 'solid', WORSTED), satin: true },
];

export const LININGS: readonly Lining[] = [
  lining('navy', 'Navy', '#1b2540', '#1b2540', 'solid'),
  lining('burgundy', 'Burgundy', '#6a1f2b', '#6a1f2b', 'solid'),
  lining('ivory', 'Ivory', '#ece6d6', '#ece6d6', 'solid'),
  lining('bottle-green', 'Bottle green', '#1f4a3a', '#1f4a3a', 'solid'),
  lining('purple', 'Royal purple', '#4a2a6b', '#4a2a6b', 'solid'),
  lining('black', 'Black', '#141414', '#141414', 'solid'),
  lining('sky-stripe', 'Sky stripe', '#cfe0f2', '#7fa3cf', 'stripe'),
  lining('gold-dot', 'Gold dot', '#7a5a1e', '#d9b65a', 'dot'),
  lining('burgundy-dot', 'Burgundy dot', '#5c1a25', '#d8a3ab', 'dot'),
];

export const BUTTONS: readonly ButtonOption[] = [
  { ...colour('horn-dark', 'Dark horn', '#3b2a20'), rim: '#1e140e' },
  { ...colour('horn-light', 'Light horn', '#b89a72'), rim: '#8a7150' },
  { ...colour('navy', 'Navy corozo', '#1c2742'), rim: '#0d1426' },
  { ...colour('black', 'Black', '#1b1b1b'), rim: '#4a4a4a' },
  { ...colour('pearl', 'Mother-of-pearl', '#ecebe6'), rim: '#b9b7ae' },
  { ...colour('brass', 'Brass', '#b8963e'), rim: '#8a6d24' },
];

/** "Tonal": buttonholes sewn in a thread matched to the cloth. Always available and never charged. */
export const TONAL: Thread = { id: 'tonal', label: 'Matched to cloth', colour: '', price: 0 };

const thread = (id: string, label: string, colour: string): Thread => ({ id, label, colour, swatch: colour });
const SAMPLE_THREADS: readonly Thread[] = [
  TONAL, thread('white', 'White', '#f2f2f2'), thread('navy', 'Navy', '#2a3d7c'),
  thread('burgundy', 'Burgundy', '#8a2433'), thread('gold', 'Gold', '#c9a23f'),
];
const SAMPLE_MONO: readonly Thread[] = [
  thread('gold', 'Gold', '#d0aa4a'), thread('silver', 'Silver', '#c9ccd1'), thread('white', 'White', '#f4f4f4'),
  thread('navy', 'Navy', '#2a3d7c'), thread('burgundy', 'Burgundy', '#8a2433'),
];

/** Development and home-page drawings only. Never shown as stock in production. */
export const SAMPLE_OPTIONS: DesignOptions = {
  source: 'sample',
  fabrics: FABRICS,
  linings: LININGS,
  buttons: BUTTONS,
  threads: SAMPLE_THREADS,
  monoThreads: SAMPLE_MONO,
  making: [],
  brands: [{ id: 'sample', name: 'Sample cloths' }],
};

/** Nothing to offer: the shop has not published any cloth yet. */
export const EMPTY_OPTIONS: DesignOptions = {
  source: 'empty', fabrics: [], linings: [], buttons: [], threads: [TONAL], monoThreads: [], making: [], brands: [],
};

/** Crops of the drawing (viewBox) used to picture each choice. The full drawing is "100 66 400 524". */
const FULL: Picture = { view: 'front', box: '100 66 400 524' };
const CHEST: Picture = { view: 'front', box: '200 210 200 200' };
const LAPEL: Picture = { view: 'front', box: '268 76 180 180' };
const HIP: Picture = { view: 'front', box: '296 330 150 150' };
const BREAST: Picture = { view: 'front', box: '330 214 110 110' };
const CUFF: Picture = { view: 'front', box: '384 430 96 96' };
const VENT: Picture = { view: 'back', box: '120 380 360 220' };

const ON_OFF: readonly Choice[] = [{ id: 'no', label: 'Off' }, { id: 'yes', label: 'On' }];

export const CONSTRUCTIONS: readonly Choice[] = [
  { id: 'full', label: 'Full canvas', hint: 'A floating canvas from shoulder to hem.' },
  { id: 'half', label: 'Half canvas', hint: 'Floating canvas in the chest and lapel; fused below.' },
  { id: 'fused', label: 'Fused', hint: 'An interlining bonded to the cloth throughout the front.' },
];

/** The journey. Fabric, structure, lining and summary have their own layouts; the rest are picture groups. */
export const buildSteps = (o: DesignOptions): readonly Step[] => [
  { id: 'fabric', title: 'Fabric', view: 'front', groups: [] },
  { id: 'style', title: 'Style', view: 'front', groups: [
    { key: 'house', title: 'Cut', picture: FULL, choices: [
      { id: 'classic', label: 'Classic', hint: 'Balanced shoulder, gentle waist.' },
      { id: 'british', label: 'British', hint: 'Structured shoulder, marked waist, longer skirt.' },
      { id: 'neapolitan', label: 'Neapolitan', hint: 'Soft natural shoulder, open quarters.' },
      { id: 'modern', label: 'Modern', hint: 'Trim waist, slightly shorter.' } ] },
    { key: 'closure', title: 'Fastening', picture: CHEST, choices: [
      { id: 'sb1', label: 'One button' }, { id: 'sb2', label: 'Two buttons' }, { id: 'sb3', label: 'Three buttons' }, { id: 'db6', label: 'Double-breasted' } ] },
    { key: 'length', title: 'Length', picture: FULL, choices: [{ id: 'short', label: 'Shorter' }, { id: 'regular', label: 'Regular' }, { id: 'long', label: 'Longer' }] } ] },
  { id: 'structure', title: 'Structure', view: 'front', groups: [{ key: 'construction', title: 'Construction', choices: CONSTRUCTIONS }] },
  { id: 'lapels', title: 'Lapels', view: 'front', groups: [
    { key: 'lapel', title: 'Shape', picture: LAPEL, choices: [{ id: 'notch', label: 'Notch' }, { id: 'peak', label: 'Peak' }, { id: 'shawl', label: 'Shawl' }] },
    { key: 'lapelWidth', title: 'Width', picture: LAPEL, choices: [{ id: 'slim', label: 'Narrow' }, { id: 'classic', label: 'Standard' }, { id: 'wide', label: 'Wide' }] },
    { key: 'gorge', title: 'Gorge height', picture: LAPEL, choices: [{ id: 'classic', label: 'Classic' }, { id: 'high', label: 'High' }] },
    { key: 'lapelStitch', title: 'Lapel stitching', toggle: true, view: 'front', choices: ON_OFF, hint: 'Hand pick stitching along the lapel and collar edge.' } ] },
  { id: 'pockets', title: 'Pockets', view: 'front', groups: [
    { key: 'pocket', title: 'Hip pockets', picture: HIP, choices: [{ id: 'flap', label: 'Flap' }, { id: 'jetted', label: 'Jetted' }, { id: 'patch', label: 'Patch' }] },
    { key: 'pocketSlant', title: 'Angle', picture: HIP, choices: [{ id: 'straight', label: 'Straight' }, { id: 'slanted', label: 'Slanted' }] },
    { key: 'ticket', title: 'Ticket pocket', picture: HIP, choices: [{ id: 'no', label: 'None' }, { id: 'yes', label: 'Ticket pocket' }] },
    { key: 'breast', title: 'Breast pocket', picture: BREAST, choices: [{ id: 'welt', label: 'Welt' }, { id: 'patch', label: 'Patch' }, { id: 'none', label: 'None' }] },
    { key: 'pocketStitch', title: 'Pocket stitching', toggle: true, view: 'front', choices: ON_OFF, hint: 'Hand pick stitching round flaps and patch pockets.' } ] },
  { id: 'sleeves', title: 'Sleeves & back', view: 'front', groups: [
    { key: 'cuff', title: 'Cuffs', picture: CUFF, choices: [
      { id: 'working', label: 'Surgeon cuffs', hint: 'Real buttonholes, cut by hand, and a vent that opens.' },
      { id: 'sham', label: 'False buttonholes', hint: 'Buttonholes stitched for show on a closed cuff. They do not open.' },
      { id: 'standard', label: 'Standard cuffs', hint: 'Buttons sewn on a closed cuff, with no buttonholes.' } ] },
    { key: 'sleeveButtons', title: 'Cuff buttons', picture: CUFF, choices: [{ id: '3', label: 'Three' }, { id: '4', label: 'Four' }] },
    { key: 'cuffStitch', title: 'Contrast sleeve buttonholes', toggle: true, view: 'front', choices: ON_OFF, hint: 'Sew the sleeve buttonholes in your buttonhole thread, so they stand out. Without this they match the cloth.' },
    { key: 'vents', title: 'Vents', view: 'back', picture: VENT, choices: [{ id: 'side', label: 'Double vent' }, { id: 'centre', label: 'Single vent' }, { id: 'none', label: 'No vent' }] } ] },
  { id: 'buttons', title: 'Buttons', view: 'front', groups: [
    { key: 'buttons', title: 'Buttons', choices: o.buttons },
    { key: 'thread', title: 'Buttonhole thread', choices: o.threads } ] },
  { id: 'lining', title: 'Lining', view: 'inside', groups: [
    { key: 'lining', title: 'Lining', view: 'inside', choices: o.linings },
    { key: 'piping', title: 'Piping', view: 'inside', choices: PIPING, hint: 'The narrow edging where the lining meets the cloth, and round the inside pockets.' },
    { key: 'monoThread', title: 'Monogram thread', view: 'inside', choices: o.monoThreads },
    { key: 'monoFont', title: 'Lettering', view: 'inside', choices: MONO_FONTS } ] },
  { id: 'measurements', title: 'Measurements', view: 'front', groups: [] },
  { id: 'summary', title: 'Summary', view: 'front', groups: [] },
];

/** Reference looks the drawing is tested against (sample cloth ids). */
export const PRESETS: readonly { name: string; design: Partial<JacketDesign> }[] = [
  { name: 'Navy two-button', design: { fabric: 'navy-twill' } },
  { name: 'Charcoal business', design: { fabric: 'charcoal-twill', pocket: 'jetted', vents: 'centre' } },
  { name: 'Double-breasted peak', design: { fabric: 'navy-chalkstripe', closure: 'db6', lapel: 'peak', lapelWidth: 'wide', house: 'british' } },
  { name: 'Neapolitan soft', design: { house: 'neapolitan', fabric: 'grey-birdseye', pocket: 'patch', buttons: 'horn-light', sleeveButtons: '3' } },
  { name: 'British structured', design: { house: 'british', fabric: 'charcoal-pinstripe', lapel: 'peak', ticket: 'yes', pocketSlant: 'slanted' } },
  { name: 'Linen summer', design: { house: 'neapolitan', fabric: 'sand-linen', pocket: 'patch', breast: 'patch', buttons: 'pearl', lining: 'ivory', sleeveButtons: '3' } },
  { name: 'Fleck tweed', design: { fabric: 'olive-fleck', closure: 'sb3', ticket: 'yes', buttons: 'horn-light', vents: 'centre' } },
  { name: 'Dinner jacket', design: { fabric: 'black-barathea', closure: 'sb1', lapel: 'shawl', pocket: 'jetted', buttons: 'black', vents: 'none', lining: 'black' } },
  { name: 'Herringbone patch', design: { fabric: 'brown-herringbone', pocket: 'patch', breast: 'patch' } },
  { name: 'Windowpane hacking', design: { fabric: 'brown-windowpane', pocketSlant: 'slanted', ticket: 'yes', house: 'british', buttons: 'horn-light' } },
];
