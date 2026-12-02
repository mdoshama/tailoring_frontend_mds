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

export type ResourceKey = 'fabrics' | 'brands' | 'linings' | 'buttons' | 'making' | 'trims' | 'measurements';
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
}

const opt = (...pairs: [string, string][]): Option[] => pairs.map(([value, label]) => ({ value, label }));

const WEAVES = opt(
  ['SOLID', 'Plain / solid'], ['TWILL', 'Twill'], ['PINSTRIPE', 'Pinstripe'], ['CHALK_STRIPE', 'Chalk stripe'],
  ['HERRINGBONE', 'Herringbone'], ['WINDOWPANE', 'Windowpane / check'], ['BIRDSEYE', 'Birdseye / pin-dot'],
  ['FLECK', 'Fleck / tweed'], ['LINEN', 'Linen'],
);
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
const CONSTRUCTIONS = opt(['FULL_CANVAS', 'Full canvas'], ['HALF_CANVAS', 'Half canvas'], ['FUSED', 'Fused']);
const TRIM_KINDS = opt(['BUTTONHOLE_THREAD', 'Buttonhole thread'], ['MONOGRAM_THREAD', 'Monogram thread']);
const BUTTON_USES = opt(['SUIT', 'Jackets and suits'], ['SHIRT', 'Shirts']);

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
  { key: 'sortOrder', label: 'Order in lists', type: 'number', min: 0, max: 100000, initial: 0, half: true, hint: 'Lower numbers appear first.' },
];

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
      { key: 'sortOrder', label: 'Order in lists', type: 'number', min: 0, max: 100000, initial: 0, half: true },
    ],
    primary: (i) => text(i, 'name'),
    secondary: (i) => text(i, 'origin'),
  },
  fabrics: {
    key: 'fabrics',
    title: 'Cloths',
    singular: 'cloth',
    intro: 'Each cloth in your books, by brand, with its photo, specification and price per metre.',
    fields: [
      { key: 'brandId', label: 'Brand', type: 'select', required: true, optionsFrom: 'brands' },
      { key: 'name', label: 'Cloth name', type: 'text', required: true, max: 120, half: true },
      { key: 'bunchCode', label: 'Bunch / book number', type: 'text', max: 60, half: true, hint: "The merchant's own reference." },
      { key: 'collection', label: 'Collection', type: 'text', max: 120, half: true },
      { key: 'composition', label: 'Composition', type: 'text', required: true, max: 160, placeholder: 'e.g. 100% wool', half: true },
      { key: 'weightGsm', label: 'Weight (grams per metre)', type: 'number', required: true, min: 100, max: 800, half: true, hint: '280 g is about 9 oz; 340 g about 11 oz.' },
      { key: 'superGrade', label: 'Super grade', type: 'number', min: 80, max: 250, half: true, hint: 'Wool only, e.g. 120. Leave blank otherwise.' },
      { key: 'weave', label: 'Weave / pattern', type: 'select', required: true, options: WEAVES, half: true, hint: 'Drawn on the jacket when there is no photo.' },
      { key: 'season', label: 'Season', type: 'select', required: true, options: SEASONS, half: true },
      { key: 'baseColour', label: 'Main colour', type: 'colour', required: true, initial: '#1e2942', half: true },
      { key: 'colourName', label: 'Colour name', type: 'text', max: 60, half: true, placeholder: 'e.g. Navy' },
      { key: 'pricePerMetre', label: 'Price per metre (USD)', type: 'money', required: true, min: 0, half: true },
      { key: 'imageId', label: 'Cloth photo', type: 'image', hint: 'A close, evenly lit, square crop of the cloth with no shadows or folds. The designer repeats this photo across the jacket.' },
      ...COMMON_TAIL,
    ],
    primary: (i) => text(i, 'name'),
    secondary: (i) => [text(i, 'brandName'), text(i, 'bunchCode'), text(i, 'composition')].filter(Boolean).join(' · '),
    price: (i) => money(i['pricePerMetre'], 'per metre'),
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
      { key: 'baseColour', label: 'Main colour', type: 'colour', required: true, initial: '#1b2540', half: true },
      { key: 'accentColour', label: 'Pattern colour', type: 'colour', half: true, hint: 'For stripes and dots only.' },
      { key: 'pricePerMetre', label: 'Price per metre (USD)', type: 'money', required: true, min: 0, half: true },
      { key: 'imageId', label: 'Lining photo', type: 'image', hint: 'Optional. The designer shows it inside the jacket.' },
      ...COMMON_TAIL,
    ],
    primary: (i) => text(i, 'name'),
    secondary: (i) => `${label(LINING_MATERIALS, i['material'])} · ${label(LINING_QUALITIES, i['quality'])}`,
    price: (i) => money(i['pricePerMetre'], 'per metre'),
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
      { key: 'baseColour', label: 'Main colour', type: 'colour', required: true, initial: '#3b2a20', half: true },
      { key: 'rimColour', label: 'Edge colour', type: 'colour', half: true, hint: 'Optional. A slightly darker shade of the main colour.' },
      { key: 'pricePerSet', label: 'Price per set (USD)', type: 'money', required: true, min: 0, half: true },
      { key: 'imageId', label: 'Button photo', type: 'image', hint: 'This exact photo is sewn onto the jacket picture. Take it straight on, the whole button in view, on a plain white or see-through background; the background is removed for you. Without a photo the button is drawn from its material and colours.' },
      ...COMMON_TAIL,
    ],
    primary: (i) => text(i, 'name'),
    secondary: (i) => `${label(BUTTON_MATERIALS, i['material'])} · ${i['sizeLigne']}L`,
    price: (i) => money(i['pricePerSet'], 'per set'),
  },
  making: {
    key: 'making',
    title: 'Making prices',
    singular: 'making price',
    intro: 'What you charge to make each garment, by construction, and how much cloth and lining it uses. The designer adds cloth, lining, buttons and trims to this to show the customer a price.',
    fields: [
      { key: 'garment', label: 'Garment', type: 'select', required: true, options: GARMENTS, initial: 'JACKET', half: true },
      { key: 'construction', label: 'Construction', type: 'select', required: true, options: CONSTRUCTIONS, half: true },
      { key: 'makingPrice', label: 'Making price (USD)', type: 'money', required: true, min: 0, half: true, hint: 'Labour and canvas, without cloth, lining or buttons.' },
      { key: 'clothMetres', label: 'Cloth used (metres)', type: 'number', step: 0.05, required: true, min: 0.1, max: 10, half: true, hint: 'At 150 cm width. e.g. 1.8 for a jacket.' },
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
  trims: {
    key: 'trims',
    title: 'Threads',
    singular: 'thread',
    intro: 'Buttonhole and monogram thread colours customers can choose.',
    fields: [
      { key: 'kind', label: 'Used for', type: 'select', required: true, options: TRIM_KINDS, half: true },
      { key: 'name', label: 'Colour name', type: 'text', required: true, max: 80, half: true },
      { key: 'colour', label: 'Colour', type: 'colour', required: true, initial: '#c9a23f', half: true },
      { key: 'price', label: 'Price (USD)', type: 'money', required: true, min: 0, initial: 0, half: true, hint: '0 if it is included.' },
      { key: 'active', label: 'Show to customers', type: 'checkbox', initial: false },
      { key: 'sortOrder', label: 'Order in lists', type: 'number', min: 0, max: 100000, initial: 0, half: true },
    ],
    primary: (i) => text(i, 'name'),
    secondary: (i) => label(TRIM_KINDS, i['kind']),
    price: (i) => money(i['price'], ''),
  },
};
