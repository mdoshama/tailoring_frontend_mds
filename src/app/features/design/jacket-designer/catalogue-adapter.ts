import { photoTone } from '../../../core/media/photo-tone';
import { bookName } from '../../../core/config/book';
import { usd } from '../../../core/config/money';
import { PublicButton, PublicCatalogue, PublicFabric } from '../../../core/api/catalogue.service';
import { ButtonOption, Cloth, DesignOptions, EMPTY_OPTIONS, Lining, Making, SAMPLE_OPTIONS, Weave } from './jacket-options';

const WEAVES: Record<string, Weave> = {
  SOLID: 'solid', TWILL: 'twill', PINSTRIPE: 'pinstripe', CHALK_STRIPE: 'chalkstripe', HERRINGBONE: 'herringbone',
  WINDOWPANE: 'windowpane', BIRDSEYE: 'birdseye', FLECK: 'fleck', LINEN: 'linen',
  POPLIN: 'poplin', OXFORD: 'oxford', PINPOINT: 'oxford', ROYAL_OXFORD: 'oxford', END_ON_END: 'endonend', BENGAL_STRIPE: 'bengal', GINGHAM: 'gingham',
};
/** How the catalogue's weave is named to customers. */
const WEAVE_NAMES: Record<string, string> = {
  SOLID: 'Plain', TWILL: 'Twill', PINSTRIPE: 'Pinstripe', CHALK_STRIPE: 'Chalk stripe', HERRINGBONE: 'Herringbone', WINDOWPANE: 'Windowpane',
  BIRDSEYE: 'Birdseye', FLECK: 'Fleck', LINEN: 'Linen', POPLIN: 'Poplin', OXFORD: 'Oxford', PINPOINT: 'Pinpoint oxford', ROYAL_OXFORD: 'Royal oxford',
  END_ON_END: 'End-on-end', BENGAL_STRIPE: 'Bengal stripe', GINGHAM: 'Gingham',
};
const LINING_PATTERNS: Record<string, Lining['pattern']> = { SOLID: 'solid', STRIPE: 'stripe', DOT: 'dot' };

const WORSTED = [1.3, 1.3, 0.55] as const;
const SHIRTING = [1.6, 1.6, 0.3] as const;
const FLANNEL = [0.85, 0.85, 0.95] as const;
const TWEED = [0.6, 0.6, 1.25] as const;
const LINEN = [0.03, 0.9, 1.1] as const;

const GRAIN: Record<Weave, Cloth['grain']> = {
  solid: WORSTED, twill: WORSTED, pinstripe: WORSTED, birdseye: WORSTED,
  chalkstripe: FLANNEL, herringbone: FLANNEL, windowpane: FLANNEL, fleck: TWEED, linen: LINEN,
  poplin: SHIRTING, oxford: SHIRTING, endonend: SHIRTING, bengal: SHIRTING, gingham: SHIRTING,
};

const CONSTRUCTIONS: Record<string, string> = { FULL_CANVAS: 'full', HALF_CANVAS: 'half', FUSED: 'fused' };

const LABELS: Record<string, string> = {
  CUPRO: 'Cupro (Bemberg)', VISCOSE: 'Viscose', SILK: 'Silk', ACETATE: 'Acetate', POLYESTER: 'Polyester', COTTON: 'Cotton',
  STANDARD: 'Standard', PREMIUM: 'Premium', LUXURY: 'Luxury',
  HORN: 'Horn', COROZO: 'Corozo', MOTHER_OF_PEARL: 'Mother-of-pearl', BONE: 'Bone', BRASS: 'Brass', METAL: 'Metal', RESIN: 'Resin',
};


/** The line under a button's number: what is known of it, then its price. */
export function buttonMeta(material: string, b: PublicButton): string {
  const about = [material, b.finish, b.sizeLigne ? `${b.sizeLigne}L` : ''].filter(Boolean).join(', ');
  return [about, b.pricePerSet > 0 ? usd(b.pricePerSet) + ' per set' : 'Included'].filter(Boolean).join(' · ');
}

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

const SEASONS: Record<string, string> = { ALL_SEASON: 'All seasons', SPRING_SUMMER: 'Spring and summer', AUTUMN_WINTER: 'Autumn and winter', SUMMER: 'High summer' };

/** A cloth from the shop's catalogue as the studio draws and describes it. */
export function toCloth(f: PublicFabric): Cloth {
  // A cloth with a photo takes its colour from the photo once that is known: the colour typed in for it is only a
  // guide, and everything drawn to match the cloth must match what the customer sees.
  const base = photoTone(f.thumbUrl ?? f.imageUrl) ?? safeHex(f.baseColour, '#444444');
  const pattern = WEAVES[f.weave ?? ''] ?? 'solid';
  const shirting = f.use === 'SHIRTING';
  // On a shirting the second yarn is white, as in an oxford or a stripe; on a suiting it is a tone of the ground.
  const accent = shirting && pattern !== 'poplin' && pattern !== 'twill' && pattern !== 'herringbone' && pattern !== 'linen' && pattern !== 'solid'
    ? mix(base, 255, 0.88)
    : isDark(base) ? mix(base, 255, shirting ? 0.14 : 0.4) : mix(base, 0, shirting ? 0.1 : 0.28);
  const spec = [
    f.composition ?? '',
    f.weightGsm ? `${f.weightGsm} g/m` : '',
    f.superGrade ? `Super ${f.superGrade}s` : '',
    f.yarnCount ? `Yarn ${f.yarnCount}` : '',
    f.collection ?? '',
    f.bunchCode ? bookName(f.bunchCode) : '',
  ].filter(Boolean);
  return {
    id: f.id,
    label: f.name,
    note: f.composition ?? '',
    swatch: base,
    base,
    // Stripes and weaves need contrast with the ground: lighter on dark cloth, darker on light cloth.
    accent,
    edge: mix(base, 0, shirting ? 0.3 : 0.45),
    pattern,
    grain: shirting ? SHIRTING : GRAIN[pattern],
    photo: f.imageUrl ?? undefined,
    thumb: f.thumbUrl ?? undefined,
    brandId: f.brandId,
    brand: f.brandName,
    use: shirting ? 'SHIRTING' : 'SUITING',
    collection: f.collection ?? undefined,
    composition: f.composition ?? undefined,
    weight: f.weightGsm ? `${f.weightGsm} g/m` : undefined,
    colourName: f.colourName ?? undefined,
    patternName: f.weave ? WEAVE_NAMES[f.weave] ?? 'Plain' : undefined,
    spec,
    pricePerMetre: f.pricePerMetre,
    stockMetres: typeof f.stockMetres === 'number' ? f.stockMetres : undefined,
    description: f.description?.trim() || undefined,
    grade: f.superGrade ? `Super ${f.superGrade}s` : f.yarnCount ? `Yarn count ${f.yarnCount}` : undefined,
    season: f.season ? SEASONS[f.season] : undefined,
    book: f.bunchCode ?? undefined,
    meta: `${usd(f.pricePerMetre)} per metre`,
  };
}

/**
 * Turns the shop's live stock into designer choices.
 * With no published cloth, production shows an empty collection; only development falls back to samples.
 */
export function toDesignOptions(catalogue: PublicCatalogue | null, allowSamples = false, garment: 'JACKET' | 'SUIT' | 'THREE_PIECE' = 'JACKET'): DesignOptions {
  // A jacket is cut from suitings; shirtings belong to the shirt designer.
  const fabrics = (catalogue?.fabrics ?? []).filter((f) => f.use !== 'SHIRTING').map(toCloth);
  if (fabrics.length === 0) {
    return allowSamples ? SAMPLE_OPTIONS : EMPTY_OPTIONS;
  }
  const c = catalogue as PublicCatalogue;
  const linings: Lining[] = c.linings.map((l) => {
    // Like cloth, a lining with a photo is drawn in the photo's own colour.
    const base = photoTone(l.thumbUrl ?? l.imageUrl) ?? safeHex(l.baseColour, '#333333');
    return {
      id: l.id,
      label: l.name,
      swatch: l.thumbUrl ? `center / cover no-repeat url("${l.thumbUrl}"), ${base}` : base,
      base,
      accent: safeHex(l.accentColour, base),
      pattern: LINING_PATTERNS[l.pattern ?? ''] ?? 'solid',
      photo: l.imageUrl ?? undefined,
      thumb: l.thumbUrl ?? undefined,
      brand: l.brand ?? undefined,
      hint: l.description ?? undefined,
      pricePerMetre: l.pricePerMetre,
      stockMetres: typeof l.stockMetres === 'number' ? l.stockMetres : undefined,
      meta: [
        [l.material ? LABELS[l.material] ?? l.material : '', l.quality ? LABELS[l.quality] ?? l.quality : ''].filter(Boolean).join(', '),
        l.pricePerMetre > 0 ? usd(l.pricePerMetre) + ' per metre' : 'Included',
      ].filter(Boolean).join(' · '),
    };
  });
  const buttons: ButtonOption[] = c.buttons
    .filter((b) => (b.garment ?? 'SUIT') === 'SUIT')
    .map((b) => {
      const base = safeHex(b.baseColour, '#333333');
      const material = b.material ? LABELS[b.material] ?? b.material : '';
      return {
        id: b.id,
        label: b.name,
        swatch: b.thumbUrl ? `center / cover no-repeat url("${b.thumbUrl}"), ${base}` : base,
        base,
        rim: safeHex(b.rimColour, mix(base, 0, 0.45)),
        thumb: b.thumbUrl ?? undefined,
        photo: b.imageUrl ?? b.thumbUrl ?? undefined,
        kind: b.material ?? undefined,
        material: material || undefined,
        hint: b.description ?? undefined,
        pricePerSet: b.pricePerSet,
        meta: buttonMeta(material, b),
      };
    });
  const making: Making[] = (c.making ?? [])
    .filter((m) => m.garment === garment && CONSTRUCTIONS[m.construction])
    .map((m) => ({
      construction: CONSTRUCTIONS[m.construction], makingPrice: m.makingPrice, clothMetres: m.clothMetres, liningMetres: m.liningMetres,
      ...(typeof m.canvasPrice === 'number' ? { canvasPrice: m.canvasPrice } : {}),
    }));
  return {
    source: 'live',
    fabrics,
    linings,
    buttons,
    making,
    brands: c.brands.filter((b) => fabrics.some((f) => f.brandId === b.id)).map((b) => ({ id: b.id, name: b.name })),
  };
}
