import { usd } from '../../../core/config/money';
import { PublicCatalogue, PublicFabric } from '../../../core/api/catalogue.service';
import { ButtonOption, Cloth, DesignOptions, EMPTY_OPTIONS, Lining, Making, SAMPLE_OPTIONS, TONAL, Thread, Weave } from './jacket-options';

const WEAVES: Record<string, Weave> = {
  SOLID: 'solid', TWILL: 'twill', PINSTRIPE: 'pinstripe', CHALK_STRIPE: 'chalkstripe', HERRINGBONE: 'herringbone',
  WINDOWPANE: 'windowpane', BIRDSEYE: 'birdseye', FLECK: 'fleck', LINEN: 'linen',
};
const LINING_PATTERNS: Record<string, Lining['pattern']> = { SOLID: 'solid', STRIPE: 'stripe', DOT: 'dot' };

const WORSTED = [1.3, 1.3, 0.55] as const;
const FLANNEL = [0.85, 0.85, 0.95] as const;
const TWEED = [0.6, 0.6, 1.25] as const;
const LINEN = [0.03, 0.9, 1.1] as const;

const GRAIN: Record<Weave, Cloth['grain']> = {
  solid: WORSTED, twill: WORSTED, pinstripe: WORSTED, birdseye: WORSTED,
  chalkstripe: FLANNEL, herringbone: FLANNEL, windowpane: FLANNEL, fleck: TWEED, linen: LINEN,
};

const PATTERN_NAMES: Record<Weave, string> = {
  solid: 'Plain', twill: 'Twill', pinstripe: 'Pinstripe', chalkstripe: 'Chalk stripe', herringbone: 'Herringbone',
  windowpane: 'Windowpane', birdseye: 'Birdseye', fleck: 'Fleck', linen: 'Linen',
};
const CONSTRUCTIONS: Record<string, string> = { FULL_CANVAS: 'full', HALF_CANVAS: 'half', FUSED: 'fused' };

const LABELS: Record<string, string> = {
  CUPRO: 'Cupro (Bemberg)', VISCOSE: 'Viscose', SILK: 'Silk', ACETATE: 'Acetate', POLYESTER: 'Polyester', COTTON: 'Cotton',
  STANDARD: 'Standard', PREMIUM: 'Premium', LUXURY: 'Luxury',
  HORN: 'Horn', COROZO: 'Corozo', MOTHER_OF_PEARL: 'Mother-of-pearl', BONE: 'Bone', BRASS: 'Brass', METAL: 'Metal', RESIN: 'Resin',
};


const HEX = /^#[0-9a-fA-F]{6}$/;
const safeHex = (value: string | null | undefined, fallback: string): string => (value && HEX.test(value) ? value : fallback);

function channels(hex: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
}

function mix(hex: string, target: number, amount: number): string {
  return `#${channels(hex)
    .map((c) => Math.round(c + (target - c) * amount).toString(16).padStart(2, '0'))
    .join('')}`;
}

function isDark(hex: string): boolean {
  const [r, g, b] = channels(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.45;
}

function toCloth(f: PublicFabric): Cloth {
  const base = safeHex(f.baseColour, '#444444');
  const pattern = WEAVES[f.weave] ?? 'solid';
  const spec = [
    f.composition,
    `${f.weightGsm} g/m`,
    f.superGrade ? `Super ${f.superGrade}s` : '',
    f.collection ?? '',
    f.bunchCode ? `Book ${f.bunchCode}` : '',
  ].filter(Boolean);
  return {
    id: f.id,
    label: f.name,
    note: f.composition,
    swatch: base,
    base,
    // Stripes and weaves need contrast with the ground: lighter on dark cloth, darker on light cloth.
    accent: isDark(base) ? mix(base, 255, 0.4) : mix(base, 0, 0.28),
    edge: mix(base, 0, 0.45),
    pattern,
    grain: GRAIN[pattern],
    photo: f.imageUrl ?? undefined,
    thumb: f.thumbUrl ?? undefined,
    brandId: f.brandId,
    brand: f.brandName,
    collection: f.collection ?? undefined,
    composition: f.composition,
    weight: `${f.weightGsm} g/m`,
    colourName: f.colourName ?? undefined,
    patternName: PATTERN_NAMES[pattern],
    spec,
    pricePerMetre: f.pricePerMetre,
    meta: `${usd(f.pricePerMetre)} per metre`,
  };
}

/**
 * Turns the shop's live stock into designer choices.
 * With no published cloth, production shows an empty collection; only development falls back to samples.
 */
export function toDesignOptions(catalogue: PublicCatalogue | null, allowSamples = false): DesignOptions {
  const fabrics = (catalogue?.fabrics ?? []).map(toCloth);
  if (fabrics.length === 0) {
    return allowSamples ? SAMPLE_OPTIONS : EMPTY_OPTIONS;
  }
  const c = catalogue as PublicCatalogue;
  const linings: Lining[] = c.linings.map((l) => {
    const base = safeHex(l.baseColour, '#333333');
    return {
      id: l.id,
      label: l.name,
      swatch: l.thumbUrl ? `center / cover no-repeat url("${l.thumbUrl}"), ${base}` : base,
      base,
      accent: safeHex(l.accentColour, base),
      pattern: LINING_PATTERNS[l.pattern] ?? 'solid',
      photo: l.imageUrl ?? undefined,
      thumb: l.thumbUrl ?? undefined,
      brand: l.brand ?? undefined,
      hint: l.description ?? undefined,
      pricePerMetre: l.pricePerMetre,
      meta: `${LABELS[l.material] ?? l.material}, ${LABELS[l.quality] ?? l.quality} · ${l.pricePerMetre > 0 ? usd(l.pricePerMetre) + ' per metre' : 'Included'}`,
    };
  });
  const buttons: ButtonOption[] = c.buttons
    .filter((b) => (b.garment ?? 'SUIT') === 'SUIT')
    .map((b) => {
      const base = safeHex(b.baseColour, '#333333');
      const material = LABELS[b.material] ?? b.material;
      return {
        id: b.id,
        label: b.name,
        swatch: b.thumbUrl ? `center / cover no-repeat url("${b.thumbUrl}"), ${base}` : base,
        base,
        rim: safeHex(b.rimColour, mix(base, 0, 0.45)),
        thumb: b.thumbUrl ?? undefined,
        photo: b.imageUrl ?? b.thumbUrl ?? undefined,
        kind: b.material,
        material,
        hint: b.description ?? undefined,
        pricePerSet: b.pricePerSet,
        meta: `${[material, b.finish].filter(Boolean).join(', ')}, ${b.sizeLigne}L · ${b.pricePerSet > 0 ? usd(b.pricePerSet) + ' per set' : 'Included'}`,
      };
    });
  const trims = c.trims ?? [];
  const toThread = (t: (typeof trims)[number]): Thread => ({
    id: t.id, label: t.name, colour: safeHex(t.colour, '#cccccc'), swatch: safeHex(t.colour, '#cccccc'), price: t.price,
    meta: t.price ? usd(t.price) : undefined,
  });
  const making: Making[] = (c.making ?? [])
    .filter((m) => m.garment === 'JACKET' && CONSTRUCTIONS[m.construction])
    .map((m) => ({ construction: CONSTRUCTIONS[m.construction], makingPrice: m.makingPrice, clothMetres: m.clothMetres, liningMetres: m.liningMetres }));
  return {
    source: 'live',
    fabrics,
    linings,
    buttons,
    threads: [TONAL, ...trims.filter((t) => t.kind === 'BUTTONHOLE_THREAD').map(toThread)],
    monoThreads: trims.filter((t) => t.kind === 'MONOGRAM_THREAD').map(toThread),
    making,
    brands: c.brands.filter((b) => fabrics.some((f) => f.brandId === b.id)).map((b) => ({ id: b.id, name: b.name })),
  };
}
