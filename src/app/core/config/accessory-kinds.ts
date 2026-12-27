/**
 * The kinds of accessory the shop sells, in the order it shows them. Each kind has its own page
 * (/accessories/ties, /accessories/cufflinks ...). The ids are the server's categories.
 */
export interface AccessoryKind {
  /** The server's category: TIE, CUFFLINKS ... */
  id: string;
  /** The last part of the kind's address. */
  slug: string;
  /** The name of the page: "Ties". */
  label: string;
  /** One of them, in a sentence: "tie". */
  one: string;
  /** One line under the name, in menus and on cards. */
  blurb: string;
  /** The opening words of the kind's own page. */
  lede: string;
  /** A line drawing, as the path of a 48 by 48 picture. */
  icon: string;
}

export const ACCESSORY_KINDS: readonly AccessoryKind[] = [
  {
    id: 'TIE', slug: 'ties', label: 'Ties', one: 'tie', blurb: 'Silk, wool and knitted.',
    lede: 'Woven and printed silks, wool for the colder months and knitted ties for the weekend, chosen to sit well with our cloths.',
    icon: 'M19 6h10l-2 7h-6zM21 13l-5 20 8 9 8-9-5-20',
  },
  {
    id: 'BOW_TIE', slug: 'bow-ties', label: 'Bow ties', one: 'bow tie', blurb: 'For black tie and for fun.',
    lede: 'Self-tie and ready-tied bows, from black silk for the evening to colour and pattern for the day.',
    icon: 'M21 20h6v8h-6zM21 22L8 15v18l13-7M27 22l13-7v18l-13-7',
  },
  {
    id: 'POCKET_SQUARE', slug: 'pocket-squares', label: 'Pocket squares', one: 'pocket square', blurb: 'The last touch on a jacket.',
    lede: 'Linen, cotton and silk squares with hand-rolled edges. A plain white one goes with everything.',
    icon: 'M10 22h28v18H10zM14 22l5-10 5 7 5-9 5 12',
  },
  {
    id: 'CUFFLINKS', slug: 'cufflinks', label: 'Cufflinks', one: 'pair of cufflinks', blurb: 'For a double-cuff shirt.',
    lede: 'Cufflinks for the double cuffs we make: plain metal, enamel and stone, sold as a pair.',
    icon: 'M8 18a8 8 0 1 0 16 0a8 8 0 1 0-16 0M24 30a8 8 0 1 0 16 0a8 8 0 1 0-16 0M13 18a3 3 0 1 0 6 0a3 3 0 1 0-6 0M29 30a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
  },
  {
    id: 'SCARF', slug: 'scarves', label: 'Scarves', one: 'scarf', blurb: 'Wool, cashmere and silk.',
    lede: 'Scarves in wool, cashmere and silk, to wear over a coat or under a jacket collar.',
    icon: 'M14 7h10v28H14zM24 12h10v28H24zM16 35v5M19 35v5M22 35v5M26 40v4M29 40v4M32 40v4M14 13h10M24 18h10',
  },
  {
    id: 'BELT', slug: 'belts', label: 'Belts', one: 'belt', blurb: 'Leather, to match your shoes.',
    lede: 'Leather belts in the widths that suit tailored trousers. Match the colour to your shoes.',
    icon: 'M4 19h40v10H4zM28 16h10v16H28zM33 24h-9M10 24h.01M16 24h.01',
  },
  {
    id: 'BRACES', slug: 'braces', label: 'Braces', one: 'pair of braces', blurb: 'Trousers that hang as cut.',
    lede: 'Button-on braces keep trousers hanging the way they were cut. Ask us to add brace buttons to yours.',
    icon: 'M14 6l10 18L34 6M24 24v18M12 6h4M32 6h4M21 42h6M24 31h.01',
  },
  {
    id: 'SOCKS', slug: 'socks', label: 'Socks', one: 'pair of socks', blurb: 'Fine cotton and wool.',
    lede: 'Over-the-calf and mid-calf socks in fine cotton and wool, in colours that work with a suit.',
    icon: 'M18 6h12v20l8 8a5 5 0 0 1-7 7L18 30zM18 12h12',
  },
  {
    id: 'OTHER', slug: 'more', label: 'More', one: 'piece', blurb: 'Everything else we keep.',
    lede: 'The other things we keep in the shop: collar stays, tie clips, garment care and gifts.',
    icon: 'M24 8l4 12 12 4-12 4-4 12-4-12-12-4 12-4z',
  },
];

export function kindBySlug(slug: string | undefined): AccessoryKind | null {
  return ACCESSORY_KINDS.find((k) => k.slug === slug) ?? null;
}

/** The kind an accessory belongs to. One the shop does not know yet goes under "More". */
export function kindOf(category: string): AccessoryKind {
  return ACCESSORY_KINDS.find((k) => k.id === category) ?? ACCESSORY_KINDS[ACCESSORY_KINDS.length - 1];
}

/** What a kind's shelf holds right now. */
export interface KindShelf<T> {
  kind: AccessoryKind;
  items: T[];
  /** The lowest price on the shelf, or null when it is empty. */
  from: number | null;
  /** A photo to stand for the kind: the first one on its shelf. */
  photo: string | null;
}

interface Shelved { category: string; price: number; imageUrl: string | null; thumbUrl: string | null }

/** Every kind with what it holds, in the shop's order. A kind with nothing is still listed, so its page can say so. */
export function shelveAccessories<T extends Shelved>(all: readonly T[]): KindShelf<T>[] {
  return ACCESSORY_KINDS.map((kind) => {
    const items = all.filter((a) => kindOf(a.category) === kind);
    const shown = items.find((a) => a.thumbUrl ?? a.imageUrl);
    return { kind, items, from: items.length ? Math.min(...items.map((a) => a.price)) : null, photo: shown ? (shown.thumbUrl ?? shown.imageUrl) : null };
  });
}

export type AccessorySort = 'shop' | 'low' | 'high' | 'name';

/** A kind's shelf in the order the customer asked for. "shop" is the shop's own order. */
export function sortAccessories<T extends { name: string; price: number }>(items: readonly T[], sort: AccessorySort): T[] {
  const out = [...items];
  if (sort === 'low') out.sort((a, b) => a.price - b.price);
  if (sort === 'high') out.sort((a, b) => b.price - a.price);
  if (sort === 'name') out.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}
