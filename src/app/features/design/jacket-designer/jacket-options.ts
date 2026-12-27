/**
 * The jacket designer's option model.
 * Stock (cloth, lining, buttons) always comes from the admin catalogue in production.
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
  /** Buttonhole thread: 'tonal' (matched to the cloth) or any colour the customer chose, as "#rrggbb". */
  thread: string;
  lining: string;
  monogram: string;
  monoFont: string;
  /** Monogram thread: any colour the customer chose, as "#rrggbb". */
  monoThread: string;
  /** Piping along the lining and round the inside pockets: 'match' (cut from the lining) or any colour the customer chose, as "#rrggbb". */
  piping: string;
  /** Decorative hand stitching, each 'yes' or 'no'. Off by default: the jacket starts clean. */
  lapelStitch: string;
  pocketStitch: string;
  cuffStitch: string;
}

/** A colour as the studio stores it. */
export const HEX_COLOUR = /^#[0-9a-f]{6}$/;
const GOLD = '#c9a23f';

/** A colour typed, picked or read from storage, as "#rrggbb" in lower case; null when it is not a colour. */
export function cleanColour(value: unknown): string | null {
  const colour = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return HEX_COLOUR.test(colour) ? colour : null;
}

/** Stock fields start empty: the first item of the shop's own collection is offered until the customer chooses. */
export const DEFAULT_DESIGN: JacketDesign = {
  house: 'classic', fabric: '', closure: 'sb2', construction: 'half', length: 'regular',
  lapel: 'notch', lapelWidth: 'classic', gorge: 'classic',
  pocket: 'flap', pocketSlant: 'straight', ticket: 'no', breast: 'welt',
  sleeveButtons: '4', cuff: 'working', vents: 'side',
  buttons: '', thread: 'tonal', lining: '', monogram: '', monoFont: 'script', monoThread: GOLD, piping: 'match',
  lapelStitch: 'no', pocketStitch: 'no', cuffStitch: 'no',
};

/**
 * Thread colours offered as quick picks for the buttonholes and the monogram. The customer may also choose
 * any other colour. Either way the order stores the colour itself ("#rrggbb"), so this list can change freely.
 * The server keeps the same names (ThreadColour.java) to describe a colour to the workshop.
 */
export const THREAD_COLOURS: readonly Choice[] = ([
  ['Ivory', '#efe9dc'], ['White', '#f7f7f5'], ['Cream', '#e6d9b8'], ['Champagne', '#d8c39a'],
  ['Gold', '#c9a23f'], ['Mustard', '#c79a1e'], ['Yellow', '#e3c23c'], ['Orange', '#d2691e'],
  ['Rust', '#a14a22'], ['Red', '#a3242b'], ['Burgundy', '#6b1f2a'], ['Wine', '#4f1522'],
  ['Pink', '#d98aa0'], ['Fuchsia', '#b0336f'], ['Purple', '#5b2a6e'], ['Lilac', '#a892c4'],
  ['Sky blue', '#7fa8c9'], ['Royal blue', '#1f47a8'], ['Navy', '#1c2a4a'], ['Teal', '#1f6f73'],
  ['Turquoise', '#3fa9a3'], ['Emerald', '#1f7a4d'], ['Bottle green', '#1f4d3a'], ['Olive', '#6b6a2f'],
  ['Sage', '#9aa88a'], ['Tan', '#b08a5a'], ['Brown', '#5a3a24'], ['Chocolate', '#3a2418'],
  ['Silver grey', '#b9bcc2'], ['Mid grey', '#7c7f86'], ['Charcoal', '#3a3c42'], ['Black', '#1b1b1d'],
] as const).map(([label, hex]) => ({ id: hex, label, swatch: hex }));

/** What to call a thread colour: its name when it is one of ours, otherwise the colour's own code. */
export function threadName(value: string): string {
  if (value === TONAL.id) {
    return TONAL.label;
  }
  return THREAD_COLOURS.find((c) => c.id === value)?.label ?? (HEX_COLOUR.test(value) ? `Custom colour ${value.toUpperCase()}` : '');
}

/** The colour to sew a thread in: the customer's own, or `fallback` when none was chosen. */
export function threadColour(value: string, fallback: string): string {
  return HEX_COLOUR.test(value) ? value : fallback;
}

/** The colour to draw the piping in: the customer's own, or the lining's when it matches the lining. */
export function pipingColour(value: string, liningBase: string): string {
  return HEX_COLOUR.test(value) ? value : liningBase;
}

/** What to call the piping: "Match the lining", or the colour's name or code. */
export function pipingName(value: string): string {
  return HEX_COLOUR.test(value) ? threadName(value) : MATCH_LINING.label;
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
export const STOCK_KEYS = ['fabric', 'lining', 'buttons'] as const;
export type StockKey = (typeof STOCK_KEYS)[number];

/** `meta` is a short factual line (spec and price) shown with the choice. */
export interface Choice { id: string; label: string; swatch?: string; hint?: string; meta?: string; price?: number }
/** How a group's choices are pictured: a crop of the real jacket drawing, or swatches. */
export interface Picture { view: View; box: string }
export interface Group { key: keyof JacketDesign; title: string; choices: readonly Choice[]; view?: View; picture?: Picture; /** An on/off switch: choices are 'no' and 'yes'. */ toggle?: boolean; hint?: string }
export interface Step { id: string; title: string; view: View; groups: readonly Group[] }

export type Weave = 'solid' | 'twill' | 'pinstripe' | 'chalkstripe' | 'herringbone' | 'windowpane' | 'birdseye' | 'fleck' | 'linen'
  // shirtings
  | 'poplin' | 'oxford' | 'endonend' | 'bengal' | 'gingham';

/** Metres the shop has free for new orders. Missing when the shop does not track it: it can always be ordered. */
export function soldOut(item: { stockMetres?: number }, metresNeeded: number | null | undefined): boolean {
  return item.stockMetres !== undefined && item.stockMetres < Math.max(metresNeeded ?? 0, 0.01);
}

/** Enough left for this garment, but not for two. */
export function runningLow(item: { stockMetres?: number }, metresNeeded: number | null | undefined): boolean {
  return item.stockMetres !== undefined && !soldOut(item, metresNeeded) && item.stockMetres < 2 * Math.max(metresNeeded ?? 0, 1);
}

export interface Cloth extends Choice {
  /** Metres free for new orders; missing when not tracked. */
  stockMetres?: number;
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
  /** What the cloth is cut for: a suiting or a shirting. */
  use?: 'SUITING' | 'SHIRTING';
  collection?: string;
  composition?: string;
  weight?: string;
  colourName?: string;
  patternName?: string;
  /** Specification lines (composition, weight, ...) for the cloth book. */
  spec?: readonly string[];
  pricePerMetre?: number;
  /** Not a cloth at all: the garment is drawn as a pencil sketch. */
  sketch?: boolean;
  /** The shop's own words about the cloth, shown on its page. */
  description?: string;
  /** Fineness: a Super number for wool, a yarn count for shirting. */
  grade?: string;
  season?: string;
  /** The mill's cloth book it comes from. */
  book?: string;
}
/**
 * Drawn before a cloth is chosen: the garment as a pencil sketch on paper, the way a tailor draws a design
 * before any cloth is cut. No cloth from the collection is ever put on a design for the customer.
 */
export const TOILE: Cloth = { id: '', label: 'No cloth chosen', note: '', base: '#f6f5f0', accent: '#eceae3', edge: '#6b6b70', pattern: 'solid', grain: [1.5, 1.5, 0.4], sketch: true };
export const TOILE_SHIRTING: Cloth = { ...TOILE, use: 'SHIRTING' };

/** The cloth to draw: the chosen one, or plain calico while none is chosen. Undefined when the chosen cloth has left the collection. */
export function clothToDraw(cloths: readonly Cloth[], id: string, blank: Cloth = TOILE): Cloth | undefined {
  return id ? cloths.find((c) => c.id === id) : blank;
}

export interface Lining extends Choice { base: string; accent: string; pattern: 'solid' | 'stripe' | 'dot'; photo?: string; thumb?: string; brand?: string; pricePerMetre?: number; stockMetres?: number }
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
/** The shop's charge to make a jacket with one construction, and the cloth it uses. */
/**
 * `makingPrice` is the whole making charge for this construction; `canvasPrice` is the canvas's share of it, when the
 * shop prices the canvas on its own. `extraClothMetres` is the part of `clothMetres` added for the customer's size.
 */
export interface Making { construction: string; makingPrice: number; clothMetres: number; liningMetres: number; canvasPrice?: number; extraClothMetres?: number }

/** Everything the designer can offer. */
export interface DesignOptions {
  source: 'live' | 'sample' | 'empty';
  fabrics: readonly Cloth[];
  linings: readonly Lining[];
  buttons: readonly ButtonOption[];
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

/** "Tonal": buttonholes sewn in a thread matched to the cloth. */
export const TONAL: Choice = { id: 'tonal', label: 'Matched to cloth' };

/** Piping cut from the lining itself: the default. Piping in any other colour is included in the price too. */
export const MATCH_LINING: Choice = { id: 'match', label: 'Match the lining' };

/** Development and home-page drawings only. Never shown as stock in production. */
export const SAMPLE_OPTIONS: DesignOptions = {
  source: 'sample',
  fabrics: FABRICS,
  linings: LININGS,
  buttons: BUTTONS,
  making: [],
  brands: [{ id: 'sample', name: 'Sample cloths' }],
};

/** Nothing to offer: the shop has not published any cloth yet. */
export const EMPTY_OPTIONS: DesignOptions = {
  source: 'empty', fabrics: [], linings: [], buttons: [], making: [], brands: [],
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
    { key: 'thread', title: 'Buttonhole thread', choices: [TONAL, ...THREAD_COLOURS] } ] },
  { id: 'lining', title: 'Lining', view: 'inside', groups: [
    { key: 'lining', title: 'Lining', view: 'inside', choices: o.linings },
    { key: 'piping', title: 'Piping', view: 'inside', choices: [MATCH_LINING, ...THREAD_COLOURS], hint: 'The narrow edging where the lining meets the cloth, and round the inside pockets. Any colour is included in the price.' },
    { key: 'monoThread', title: 'Monogram thread', view: 'inside', choices: THREAD_COLOURS },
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

/**
 * Lining and buttons are never chosen for the customer either. Until they choose, each is drawn in the colour
 * of the cloth, and that is what the workshop makes: matched to the cloth. A chosen one that has left the collection
 * finds nothing, and the caller draws its own neutral stand-in.
 */
export function liningToDraw(linings: readonly Lining[], id: string, cloth: Cloth): Lining | undefined {
  return id ? linings.find((l) => l.id === id) : { id: '', label: '', base: cloth.base, accent: cloth.base, pattern: 'solid' };
}

export function buttonToDraw(buttons: readonly ButtonOption[], id: string, cloth: Cloth): ButtonOption | undefined {
  return id ? buttons.find((b) => b.id === id) : { id: '', label: '', base: cloth.base, rim: cloth.edge };
}
