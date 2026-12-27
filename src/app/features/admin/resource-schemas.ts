import { bookName } from '../../core/config/book';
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
  /** A detail most items do not need: kept under "More details" on the form. */
  advanced?: boolean;
  /**
   * The book the item comes from. Books already in the list are offered as you type, and choosing one fills in
   * what the rest of that book has (description, price and so on) wherever the form is still empty.
   */
  book?: boolean;
}

export type ResourceKey = 'fabrics' | 'brands' | 'linings' | 'buttons' | 'accessories' | 'measurements' | 'home';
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

const ACCESSORY_KINDS = opt(
  ['TIE', 'Tie'], ['BOW_TIE', 'Bow tie'], ['POCKET_SQUARE', 'Pocket square'], ['CUFFLINKS', 'Cufflinks'], ['BELT', 'Belt'],
  ['BRACES', 'Braces'], ['SOCKS', 'Socks'], ['SCARF', 'Scarf'], ['OTHER', 'Other'],
);

const GARMENTS = opt(['JACKET', 'Jacket'], ['SUIT', 'Two-piece suit'], ['THREE_PIECE', 'Three-piece suit'], ['TROUSER', 'Trouser'], ['WAISTCOAT', 'Waistcoat'], ['SHIRT', 'Shirt']);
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

const DESCRIPTION: Field = { key: 'description', label: 'Description', type: 'textarea', max: 600, hint: 'Shown to customers. Usually the same for the whole book: what it is, the quality, what it suits.' };
const SHOW: Field = { key: 'active', label: 'Show to customers', type: 'checkbox', initial: false, hint: 'Leave off while you are still preparing the item.' };
const bookField = (key: string, what: string): Field => ({
  key, label: 'Book', type: 'text', max: key === 'bunchCode' ? 60 : 120, half: true, book: true, placeholder: 'e.g. 12, or Spring 2026',
  hint: `The book or bunch this ${what} is in. Pick a book you have used before and its description and price are filled in for you.`,
});
/** A book and what it holds, for the line under an item's number in the list. */
const bookLine = (item: Item, bookKey: string, ...before: string[]): string =>
  [...before, text(item, bookKey) ? bookName(text(item, bookKey)) : '', text(item, 'description')].filter(Boolean).join(' · ');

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
    intro: 'Each cloth by its brand, number, book, description and price per metre. Cloths from one book usually share a description and a price: choose the book and they are filled in, or use "Add many from photos" for a whole book at once. Suitings are offered for suits, jackets, pants and waistcoats, shirtings for shirts.',
    fields: [
      { key: 'brandId', label: 'Brand', type: 'select', required: true, optionsFrom: 'brands', half: true },
      { key: 'use', label: 'Used for', type: 'select', required: true, options: CLOTH_USES, initial: 'SUITING', half: true, hint: 'Decides which designer offers this cloth.' },
      { key: 'name', label: 'Cloth number', type: 'text', required: true, max: 120, half: true, placeholder: 'e.g. 4521', hint: 'The number or name on the swatch. Each cloth of a brand needs its own.' },
      bookField('bunchCode', 'cloth'),
      DESCRIPTION,
      { key: 'pricePerMetre', label: 'Price per metre (USD)', type: 'money', required: true, min: 0, half: true },
      stockField('cloth'),
      { key: 'imageId', label: 'Cloth photo', type: 'image', required: true, hint: 'A close, evenly lit, square crop of the cloth with no shadows or folds. The designer repeats this photo across the garment and takes the cloth’s colour from it.' },
      SHOW,
      { key: 'composition', label: 'Composition', type: 'text', max: 160, placeholder: 'e.g. 100% wool', half: true, advanced: true },
      { key: 'weightGsm', label: 'Weight (grams per metre)', type: 'number', min: 60, max: 800, half: true, advanced: true, hint: 'Suiting: 280 g is about 9 oz. Shirting is usually 90 to 150 g.' },
      { key: 'collection', label: 'Collection', type: 'text', max: 120, half: true, advanced: true },
      { key: 'colourName', label: 'Colour name', type: 'text', max: 60, half: true, advanced: true, placeholder: 'e.g. Navy', hint: 'Customers can search by it.' },
      { key: 'superGrade', label: 'Super grade', type: 'number', min: 80, max: 250, half: true, advanced: true, hint: 'Wool suitings only, e.g. 120.' },
      { key: 'yarnCount', label: 'Yarn count', type: 'text', max: 20, half: true, advanced: true, placeholder: 'e.g. 100/2', hint: 'Shirtings only: yarn count and ply.' },
      { key: 'weave', label: 'Weave / pattern', type: 'select', options: WEAVES, half: true, advanced: true },
      { key: 'season', label: 'Season', type: 'select', options: SEASONS, half: true, advanced: true },
    ],
    primary: (i) => text(i, 'name'),
    secondary: (i) => bookLine(i, 'bunchCode', i['use'] === 'SHIRTING' ? 'Shirting' : '', text(i, 'brandName')),
    price: (i) => money(i['pricePerMetre'], 'per metre'),
    stock: (i) => stockLine(i, 5),
    bulk: {},
  },
  linings: {
    key: 'linings',
    title: 'Linings',
    singular: 'lining',
    intro: 'Each lining by its number, book, description and price per metre. A better lining simply has a higher price: the customer pays for the one they choose. Linings from one book usually share a description and a price: choose the book and they are filled in, or use "Add many from photos" for a whole book at once.',
    fields: [
      { key: 'name', label: 'Lining number', type: 'text', required: true, max: 120, half: true, placeholder: 'e.g. L-204', hint: 'The number or name on the swatch. Every lining needs its own.' },
      bookField('collection', 'lining'),
      DESCRIPTION,
      { key: 'pricePerMetre', label: 'Price per metre (USD)', type: 'money', required: true, min: 0, half: true, hint: '0 shows to customers as "Included".' },
      stockField('jacket, suit and waistcoat'),
      { key: 'imageId', label: 'Lining photo', type: 'image', hint: 'The designer shows it inside the jacket and takes the lining’s colour from it.' },
      { key: 'baseColour', label: 'Colour (only without a photo)', type: 'colour', half: true, hint: 'Leave it out when you add a photo.' },
      SHOW,
      { key: 'brand', label: 'Maker', type: 'text', max: 80, half: true, advanced: true, placeholder: 'e.g. Bemberg' },
      { key: 'material', label: 'Material', type: 'select', options: LINING_MATERIALS, half: true, advanced: true },
      { key: 'quality', label: 'Quality grade', type: 'select', options: LINING_QUALITIES, half: true, advanced: true },
      { key: 'colourName', label: 'Colour name', type: 'text', max: 60, half: true, advanced: true },
      { key: 'pattern', label: 'Pattern (only without a photo)', type: 'select', options: LINING_PATTERNS, half: true, advanced: true },
      { key: 'accentColour', label: 'Pattern colour (only without a photo)', type: 'colour', half: true, advanced: true, hint: 'For stripes and dots drawn without a photo.' },
    ],
    primary: (i) => text(i, 'name'),
    secondary: (i) => bookLine(i, 'collection'),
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
  accessories: {
    key: 'accessories',
    title: 'Accessories',
    singular: 'accessory',
    intro: 'Ties, pocket squares, cufflinks and anything else you sell ready-made. Each has a name, a kind, a price for one and a photo. Customers add them to their bag beside their garments.',
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true, max: 120, half: true, placeholder: 'e.g. Navy grenadine tie' },
      { key: 'category', label: 'Kind', type: 'select', required: true, options: ACCESSORY_KINDS, initial: 'TIE', half: true },
      { key: 'price', label: 'Price for one (USD)', type: 'money', required: true, min: 0, half: true },
      { key: 'brand', label: 'Brand or maker', type: 'text', max: 120, half: true },
      { key: 'imageId', label: 'Photo', type: 'image', hint: 'Shown large on the accessory page. A square photo on a plain, light background looks best.' },
      { key: 'description', label: 'Description', type: 'textarea', max: 1000, hint: 'Shown to customers: what it is, what it is made of, what it goes with.' },
      SHOW,
      { key: 'material', label: 'Material', type: 'text', max: 120, half: true, advanced: true, placeholder: 'e.g. 100% silk' },
      { key: 'colourName', label: 'Colour', type: 'text', max: 60, half: true, advanced: true },
    ],
    primary: (i) => text(i, 'name'),
    secondary: (i) => [label(ACCESSORY_KINDS, i['category']), text(i, 'brand'), text(i, 'colourName')].filter(Boolean).join(' · '),
    price: (i) => money(i['price'], 'each'),
  },
  buttons: {
    key: 'buttons',
    title: 'Buttons',
    singular: 'button',
    intro: 'Each button by its number, book, description and price per full set. Buttons from one book or card usually share a description and a price: choose the book and they are filled in, or use "Add many from photos".',
    fields: [
      { key: 'name', label: 'Button number', type: 'text', required: true, max: 120, half: true, placeholder: 'e.g. B-18', hint: 'The number or name on the card. Every button needs its own.' },
      bookField('collection', 'button'),
      DESCRIPTION,
      { key: 'garment', label: 'Used on', type: 'select', required: true, options: BUTTON_USES, initial: 'SUIT', half: true },
      { key: 'pricePerSet', label: 'Price per set (USD)', type: 'money', required: true, min: 0, half: true, hint: '0 shows to customers as "Included".' },
      { key: 'imageId', label: 'Button photo', type: 'image', hint: 'This exact photo is sewn onto the garment picture. Take it straight on, the whole button in view, on a plain white or see-through background; the background is removed for you.' },
      { key: 'baseColour', label: 'Colour (only without a photo)', type: 'colour', half: true, hint: 'Without a photo the button is drawn in this colour.' },
      SHOW,
      { key: 'material', label: 'Material', type: 'select', options: BUTTON_MATERIALS, half: true, advanced: true },
      { key: 'finish', label: 'Finish', type: 'text', max: 60, half: true, advanced: true, placeholder: 'e.g. Polished, matt' },
      { key: 'sizeLigne', label: 'Size (lignes)', type: 'number', min: 10, max: 60, half: true, advanced: true, hint: '32L is a typical jacket front, 24L a cuff. 40 lignes = 1 inch.' },
      { key: 'colourName', label: 'Colour name', type: 'text', max: 60, half: true, advanced: true },
      { key: 'rimColour', label: 'Edge colour (only without a photo)', type: 'colour', half: true, advanced: true, hint: 'Optional. A slightly darker shade.' },
    ],
    primary: (i) => text(i, 'name'),
    secondary: (i) => bookLine(i, 'collection', i['garment'] === 'SHIRT' ? 'Shirt' : ''),
    price: (i) => money(i['pricePerSet'], 'per set'),
    bulk: {},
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
