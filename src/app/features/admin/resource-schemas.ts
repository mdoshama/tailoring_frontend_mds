import { usd } from '../../core/config/money';

/**
 * What staff can manage, described as data. One generic manager screen renders any of these,
 * so adding a field (or a new kind of stock) is a change here, not a new page.
 * The server validates everything again; these rules just give faster feedback.
 */
export type FieldType = 'text' | 'textarea' | 'number' | 'money' | 'select' | 'colour' | 'checkbox' | 'image';

export interface Option {
  value: string;
  label: string;
}

export interface Field {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  max?: number;
  min?: number;
  options?: readonly Option[];
  /** Options come from another list (the brands), loaded with the page. */
  optionsFrom?: 'brands';
  hint?: string;
  placeholder?: string;
  /** Show beside the previous field on wide screens. */
  half?: boolean;
  initial?: string | number | boolean;
  /** Input step for numbers; 1 when omitted. */
  step?: number;
}

export type ResourceKey = 'fabrics' | 'brands' | 'linings' | 'buttons' | 'making' | 'measurements' | 'home';
export type Item = Record<string, unknown>;

export interface ResourceSchema {
  key: ResourceKey;
  title: string;
  singular: string;
  intro: string;
  fields: readonly Field[];
  primary: (item: Item) => string;
  secondary: (item: Item) => string;
  /** Price line for the list, if the item has one. */
  price?: (item: Item) => string | null;
  /**
   * Set when many of these can be added at once, one per photo. `code` is the field a book number read
   * from the file name goes into, when the item has one.
   */
  bulk?: { code?: string };
  /** Stock line for the list, if the item's stock is tracked. `low` marks it for attention. */
  stock?: (item: Item) => { text: string; low: boolean } | null;
}

const opt = (...pairs: [string, string][]): Option[] => pairs.map(([value, label]) => ({ value, label }));

const WEAVES = opt(
  ['SOLID', 'Plain / solid'], ['TWILL', 'Twill'], ['PINSTRIPE', 'Pinstripe'], ['CHALK_STRIPE', 'Chalk stripe'],
  ['HERRINGBONE', 'Herringbone'], ['WINDOWPANE', 'Windowpane / check'], ['BIRDSEYE', 'Birdseye / pin-dot'],
  ['FLECK', 'Fleck / tweed'], ['LINEN', 'Linen'],
  ['POPLIN', 'Shirting: poplin / broadcloth'], ['OXFORD', 'Shirting: oxford'], ['PINPOINT', 'Shirting: pinpoint oxford'],
  ['ROYAL_OXFORD', 'Shirting: royal oxford'], ['END_ON_END', 'Shirting: end-on-end'], ['BENGAL_STRIPE', 'Shirting: Bengal stripe'],
  ['GINGHAM', 'Shirting: gingham'],
);
const CLOTH_USES = opt(['SUITING', 'Suiting: jackets, suits, trousers, waistcoats'], ['SHIRTING', 'Shirting: shirts']);
const SEASONS = opt(['ALL_SEASON', 'All seasons'], ['SPRING_SUMMER', 'Spring / summer'], ['AUTUMN_WINTER', 'Autumn / winter'], ['SUMMER', 'High summer']);
const LINING_MATERIALS = opt(
  ['CUPRO', 'Cupro (Bemberg)'], ['VISCOSE', 'Viscose (ermazine)'], ['SILK', 'Silk'], ['ACETATE', 'Acetate'],
  ['POLYESTER', 'Polyester'], ['COTTON', 'Cotton'],
);
const LINING_QUALITIES = opt(['STANDARD', 'Standard'], ['PREMIUM', 'Premium'], ['LUXURY', 'Luxury']);
const LINING_PATTERNS = opt(['SOLID', 'Plain'], ['STRIPE', 'Stripe'], ['DOT', 'Dot']);
const BUTTON_MATERIALS = opt(
  ['HORN', 'Horn'], ['COROZO', 'Corozo (tagua nut)'], ['MOTHER_OF_PEARL', 'Mother-of-pearl'], ['BONE', 'Bone'],
  ['BRASS', 'Brass'], ['METAL', 'Other metal'], ['RESIN', 'Resin'],
);

const GARMENTS = opt(['JACKET', 'Jacket'], ['SUIT', 'Two-piece suit'], ['THREE_PIECE', 'Three-piece suit'], ['TROUSER', 'Trouser'], ['WAISTCOAT', 'Waistcoat'], ['SHIRT', 'Shirt']);
const CONSTRUCTIONS = opt(['FULL_CANVAS', 'Full canvas'], ['HALF_CANVAS', 'Half canvas'], ['FUSED', 'Fused'], ['STANDARD', 'Standard (shirts, trousers, waistcoats)']);
const BUTTON_USES = opt(['SUIT', 'Jackets, suits, trousers and waistcoats'], ['SHIRT', 'Shirts']);

const HOME_LAYOUTS = opt(['SLIDE', 'Sliding banner (several at the top)'], ['HERO', 'Opening picture'], ['FULL', 'Wide picture'], ['SPLIT', 'Picture beside words'], ['TILE', 'Tile (two side by side)']);
const HOME_TEXT = opt(['DARK', 'Dark words'], ['LIGHT', 'White words']);
/** A home page button can only open a page of this site. */
const HOME_LINKS = opt(
  ['/design/suit', 'Suit designer'], ['/design/three-piece', 'Three-piece designer'], ['/design/jacket', 'Jacket designer'],
  ['/design/shirt', 'Shirt designer'], ['/design/trouser', 'Trouser designer'], ['/design/waistcoat', 'Waistcoat designer'],
  ['/contact', 'Contact and fittings'], ['/faq', 'Questions and answers'],
);

const label = (options: readonly Option[], value: unknown): string =>
  options.find((o) => o.value === value)?.label ?? String(value ?? '');
const text = (item: Item, key: string): string => (typeof item[key] === 'string' ? (item[key] as string) : '');
const money = (value: unknown, unit: string): string | null => {
  const n = Number(value);
  if (!Number.isFinite(n)) {
    return null;
  }
  return `${usd(n)} ${unit}`;
};

const COMMON_TAIL: readonly Field[] = [
  { key: 'description', label: 'Notes shown to customers', type: 'textarea', max: 600, hint: 'Optional. Keep it factual.' },
  { key: 'active', label: 'Show to customers', type: 'checkbox', initial: false, hint: 'Leave off while you are still preparing the item.' },
];

/** Metres in stock. The server fills in what is free now; saving a different figure starts counting again from it. */
const stockField = (what: string): Field => ({
  key: 'stockMetres', label: 'Metres in stock', type: 'number', step: 0.1, min: 0, max: 100000, half: true,
  hint: `What is on the shelf now and not yet promised to an order. Every ${what} order placed after you save takes its metres off; a cancelled order gives them back. Leave empty if you do not track it: it can then always be ordered.`,
});

/** "12.5 m in stock", or a warning when it is nearly gone. Nothing when stock is not tracked. */
const stockLine = (item: Item, low: number): { text: string; low: boolean } | null => {
  const raw = item['stockMetres'];
  if (raw === null || raw === undefined || raw === '') {
    return null;
  }
  const m = Number(raw);
  if (!Number.isFinite(m)) {
    return null;
  }
  return m <= 0 ? { text: 'Out of stock', low: true } : { text: `${Number(m.toFixed(2))} m in stock`, low: m < low };
};

export const SCHEMAS: Record<ResourceKey, ResourceSchema> = {
  brands: {
    key: 'brands',
    title: 'Fabric brands',
    singular: 'brand',
    intro: 'The mills and merchants whose cloth books you hold. Add a brand first, then its cloths.',
    fields: [
      { key: 'name', label: 'Brand name', type: 'text', required: true, max: 80 },
      { key: 'origin', label: 'Country or town', type: 'text', max: 80, placeholder: 'e.g. Biella, Italy' },
      { key: 'description', label: 'About the brand', type: 'textarea', max: 600 },
      { key: 'active', label: 'Show to customers', type: 'checkbox', initial: false },
    ],
    primary: (i) => text(i, 'name'),
    secondary: (i) => text(i, 'origin'),
  },
  fabrics: {
    key: 'fabrics',
    title: 'Cloths',
    singular: 'cloth',
    intro: 'Each cloth in your books, by brand, with its photo, specification and price per metre. Suitings are offered in the suit, jacket, trouser and waistcoat designers and shirtings in the shirt designer.',
    fields: [
      { key: 'brandId', label: 'Brand', type: 'select', required: true, optionsFrom: 'brands' },
      { key: 'use', label: 'Used for', type: 'select', required: true, options: CLOTH_USES, initial: 'SUITING', hint: 'Decides which designer offers this cloth.' },
      { key: 'name', label: 'Cloth name', type: 'text', required: true, max: 120, half: true },
      { key: 'bunchCode', label: 'Bunch / book number', type: 'text', max: 60, half: true, hint: "The merchant's own reference." },
      { key: 'collection', label: 'Collection', type: 'text', max: 120, half: true },
      { key: 'composition', label: 'Composition', type: 'text', required: true, max: 160, placeholder: 'e.g. 100% wool', half: true },
      { key: 'weightGsm', label: 'Weight (grams per metre)', type: 'number', required: true, min: 60, max: 800, half: true, hint: 'Suiting: 280 g is about 9 oz. Shirting is usually 90 to 150 g.' },
      { key: 'superGrade', label: 'Super grade', type: 'number', min: 80, max: 250, half: true, hint: 'Wool suitings only, e.g. 120. Leave blank otherwise.' },
      { key: 'yarnCount', label: 'Yarn count', type: 'text', max: 20, half: true, placeholder: 'e.g. 100/2', hint: 'Shirtings only: yarn count and ply. Leave blank otherwise.' },
      { key: 'weave', label: 'Weave / pattern', type: 'select', required: true, options: WEAVES, half: true, hint: 'Drawn on the garment when there is no photo.' },
      { key: 'season', label: 'Season', type: 'select', required: true, options: SEASONS, half: true },
      { key: 'colourName', label: 'Colour name', type: 'text', max: 60, half: true, placeholder: 'e.g. Navy', hint: 'Customers can search by it.' },
      { key: 'pricePerMetre', label: 'Price per metre (USD)', type: 'money', required: true, min: 0, half: true },
      stockField('cloth'),
      { key: 'imageId', label: 'Cloth photo', type: 'image', required: true, hint: 'A close, evenly lit, square crop of the cloth with no shadows or folds. The designer repeats this photo across the garment and takes the cloth’s colour from it.' },
      ...COMMON_TAIL,
    ],
    primary: (i) => text(i, 'name'),
    secondary: (i) => [i['use'] === 'SHIRTING' ? 'Shirting' : '', text(i, 'brandName'), text(i, 'bunchCode'), text(i, 'composition')].filter(Boolean).join(' · '),
    price: (i) => money(i['pricePerMetre'], 'per metre'),
    stock: (i) => stockLine(i, 5),
    bulk: { code: 'bunchCode' },
  },
  linings: {
    key: 'linings',
    title: 'Linings',
    singular: 'lining',
    intro: 'Jacket linings, graded by material and quality, priced per metre.',
    fields: [
      { key: 'name', label: 'Lining name', type: 'text', required: true, max: 120 },
      { key: 'brand', label: 'Brand', type: 'text', max: 80, half: true, placeholder: 'e.g. Bemberg' },
      { key: 'collection', label: 'Collection', type: 'text', max: 120, half: true },
      { key: 'material', label: 'Material', type: 'select', required: true, options: LINING_MATERIALS, half: true },
      { key: 'quality', label: 'Quality', type: 'select', required: true, options: LINING_QUALITIES, half: true },
      { key: 'pattern', label: 'Pattern', type: 'select', required: true, options: LINING_PATTERNS, half: true },
      { key: 'colourName', label: 'Colour name', type: 'text', max: 60, half: true },
      { key: 'pricePerMetre', label: 'Price per metre (USD)', type: 'money', required: true, min: 0, half: true },
      stockField('jacket, suit and waistcoat'),
      { key: 'imageId', label: 'Lining photo', type: 'image', hint: 'The designer shows it inside the jacket and takes the lining’s colour from it.' },
      { key: 'baseColour', label: 'Colour (only without a photo)', type: 'colour', half: true, hint: 'Leave it out when you add a photo.' },
      { key: 'accentColour', label: 'Pattern colour (only without a photo)', type: 'colour', half: true, hint: 'For stripes and dots drawn without a photo.' },
      ...COMMON_TAIL,
    ],
    primary: (i) => text(i, 'name'),
    secondary: (i) => `${label(LINING_MATERIALS, i['material'])} · ${label(LINING_QUALITIES, i['quality'])}`,
    price: (i) => money(i['pricePerMetre'], 'per metre'),
    stock: (i) => stockLine(i, 4),
    bulk: {},
  },
  home: {
    key: 'home',
    title: 'Home page',
    singular: 'section',
    intro: 'The customer home page, section by section. Each section has its words, up to two buttons and one photo. Sections appear in the order you give them; switch one on to publish it. While no section is switched on, the site shows its built-in home page.',
    fields: [
      { key: 'layout', label: 'Layout', type: 'select', required: true, options: HOME_LAYOUTS, initial: 'TILE', half: true, hint: 'Sliding banner: add two or more with neighbouring order numbers and they slide past one after another, full screen; each needs a photo. Opening picture: the first screen, full width. Wide picture: full width, further down. Picture beside words: half and half. Tile: two side by side.' },
      { key: 'textColour', label: 'Words over the photo', type: 'select', required: true, options: HOME_TEXT, initial: 'DARK', half: true, hint: 'Dark words for a pale photo, white words for a dark one.' },
      { key: 'eyebrow', label: 'Small line above the heading', type: 'text', max: 60, placeholder: 'e.g. New this season' },
      { key: 'title', label: 'Heading', type: 'text', required: true, max: 90, placeholder: 'e.g. The Suit' },
      { key: 'body', label: 'Line under the heading', type: 'textarea', max: 300 },
      { key: 'primaryLabel', label: 'Main button: words', type: 'text', max: 40, half: true, placeholder: 'e.g. Design yours' },
      { key: 'primaryLink', label: 'Main button: opens', type: 'select', options: HOME_LINKS, half: true },
      { key: 'secondaryLabel', label: 'Second button: words', type: 'text', max: 40, half: true, placeholder: 'e.g. Book a fitting' },
      { key: 'secondaryLink', label: 'Second button: opens', type: 'select', options: HOME_LINKS, half: true },
      { key: 'imageId', label: 'Photo', type: 'image', hint: 'JPEG or PNG, up to 8 MB. Use a large, sharp photo: at least 2000 pixels on its longer side. Landscape for sliding banners, the opening and wide pictures, portrait for a picture beside words. The words sit at the top, so keep the top of the photo calm. The photo is cropped to fill its space on every screen, so keep the subject near the middle.' },
      { key: 'imageAlt', label: 'What the photo shows', type: 'text', max: 160, placeholder: 'e.g. A navy suit on a tailor’s stand', hint: 'Read aloud to customers who cannot see the photo.' },
      { key: 'active', label: 'Show to customers', type: 'checkbox', initial: false, hint: 'Leave off while you are still preparing it. The opening picture needs a photo before it can be switched on.' },
      { key: 'sortOrder', label: 'Order on the page', type: 'number', min: 0, max: 100000, initial: 0, half: true, hint: 'Lower numbers come first. Use 10, 20, 30 so you can fit one in between later.' },
    ],
    primary: (i) => text(i, 'title'),
    secondary: (i) => `${label(HOME_LAYOUTS, i['layout'])} · position ${i['sortOrder']}`,
  },
  buttons: {
    key: 'buttons',
    title: 'Buttons',
    singular: 'button',
    intro: 'Button styles for the jacket, priced per full set.',
    fields: [
      { key: 'name', label: 'Button name', type: 'text', required: true, max: 120 },
      { key: 'material', label: 'Material', type: 'select', required: true, options: BUTTON_MATERIALS, half: true },
      { key: 'finish', label: 'Finish', type: 'text', max: 60, half: true, placeholder: 'e.g. Polished, matt' },
      { key: 'garment', label: 'Used on', type: 'select', required: true, options: BUTTON_USES, initial: 'SUIT', half: true },
      { key: 'sizeLigne', label: 'Size (lignes)', type: 'number', required: true, min: 10, max: 60, initial: 32, half: true, hint: '32L is a typical jacket front, 24L a cuff. 40 lignes = 1 inch.' },
      { key: 'colourName', label: 'Colour name', type: 'text', max: 60, half: true },
      { key: 'pricePerSet', label: 'Price per set (USD)', type: 'money', required: true, min: 0, half: true },
      { key: 'imageId', label: 'Button photo', type: 'image', hint: 'This exact photo is sewn onto the jacket picture. Take it straight on, the whole button in view, on a plain white or see-through background; the background is removed for you.' },
      { key: 'baseColour', label: 'Colour (only without a photo)', type: 'colour', half: true, hint: 'Without a photo the button is drawn from its material and this colour.' },
      { key: 'rimColour', label: 'Edge colour (only without a photo)', type: 'colour', half: true, hint: 'Optional. A slightly darker shade.' },
      ...COMMON_TAIL,
    ],
    primary: (i) => text(i, 'name'),
    secondary: (i) => `${label(BUTTON_MATERIALS, i['material'])} · ${i['sizeLigne']}L`,
    price: (i) => money(i['pricePerSet'], 'per set'),
    bulk: {},
  },
  making: {
    key: 'making',
    title: 'Making prices',
    singular: 'making price',
    intro: 'What you charge to make each garment, by construction, and how much cloth and lining it uses. The designer adds cloth, lining and buttons to this to show the customer a price. A shirt has one making price: choose Shirt and Standard, about 2 metres of cloth and 0 of lining. Shirts cannot be ordered until it is switched on.',
    fields: [
      { key: 'garment', label: 'Garment', type: 'select', required: true, options: GARMENTS, initial: 'JACKET', half: true },
      { key: 'construction', label: 'Construction', type: 'select', required: true, options: CONSTRUCTIONS, half: true },
      { key: 'makingPrice', label: 'Making price (USD)', type: 'money', required: true, min: 0, half: true, hint: 'Labour and canvas, without cloth, lining or buttons.' },
      { key: 'clothMetres', label: 'Cloth used (metres)', type: 'number', step: 0.05, required: true, min: 0.1, max: 10, half: true, hint: 'At 150 cm width. e.g. 1.8 for a jacket, 2 for a shirt.' },
      { key: 'liningMetres', label: 'Lining used (metres)', type: 'number', step: 0.05, required: true, min: 0, max: 10, half: true },
      ...COMMON_TAIL,
    ],
    primary: (i) => `${label(GARMENTS, i['garment'])} · ${label(CONSTRUCTIONS, i['construction'])}`,
    secondary: (i) => `${i['clothMetres']} m cloth · ${i['liningMetres']} m lining`,
    price: (i) => money(i['makingPrice'], 'making'),
  },
  measurements: {
    key: 'measurements',
    title: 'Measurement guide',
    singular: 'measurement',
    intro: 'The body measurements customers are asked for, garment by garment, with the instructions shown beside each one. Customers enter them in inches or centimetres; the limits below are in centimetres and catch typing mistakes.',
    fields: [
      { key: 'garment', label: 'Garment', type: 'select', required: true, options: GARMENTS, initial: 'JACKET', half: true },
      { key: 'code', label: 'Code', type: 'text', required: true, max: 40, half: true, placeholder: 'e.g. sleeve_length', hint: 'Lower-case letters and underscores. Orders store it, so do not change it once customers have ordered.' },
      { key: 'name', label: 'Name shown to customers', type: 'text', required: true, max: 80 },
      { key: 'instructions', label: 'How to take it', type: 'textarea', required: true, max: 600, hint: 'Plain steps: where the tape starts, where it ends, how tight.' },
      { key: 'tip', label: 'Tip', type: 'text', max: 300, placeholder: 'e.g. Ask someone to help.' },
      { key: 'minCm', label: 'Smallest sensible value (cm)', type: 'number', step: 0.5, required: true, min: 1, max: 400, half: true },
      { key: 'maxCm', label: 'Largest sensible value (cm)', type: 'number', step: 0.5, required: true, min: 1, max: 400, half: true },
      { key: 'imageId', label: 'Guide picture', type: 'image', hint: 'Optional. A photo or drawing showing where the tape goes. Without one, the built-in diagram is shown.' },
      { key: 'required', label: 'Customer must fill this in', type: 'checkbox', initial: true },
      { key: 'active', label: 'Show to customers', type: 'checkbox', initial: false, hint: 'Leave off while you are still preparing it.' },
      { key: 'sortOrder', label: 'Order in the guide', type: 'number', min: 0, max: 100000, initial: 0, half: true, hint: 'Lower numbers are asked first.' },
    ],
    primary: (i) => text(i, 'name'),
    secondary: (i) => `${label(GARMENTS, i['garment'])} · ${i['minCm']}–${i['maxCm']} cm${i['required'] ? '' : ' · optional'}`,
  },
};
