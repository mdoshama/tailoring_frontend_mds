import { PublicCatalogue } from '../../../core/api/catalogue.service';
import { usd } from '../../../core/config/money';
import { toCloth } from '../jacket-designer/catalogue-adapter';
import { ButtonOption } from '../jacket-designer/jacket-options';
import { EMPTY_SHIRT_OPTIONS, SAMPLE_SHIRT_OPTIONS, ShirtMaking, ShirtOptions } from './shirt-options';

const HEX = /^#[0-9a-fA-F]{6}$/;
const safeHex = (value: string | null | undefined, fallback: string): string => (value && HEX.test(value) ? value : fallback);
const MATERIALS: Record<string, string> = {
  HORN: 'Horn', COROZO: 'Corozo', MOTHER_OF_PEARL: 'Mother-of-pearl', BONE: 'Bone', BRASS: 'Brass', METAL: 'Metal', RESIN: 'Resin',
};

/**
 * Turns the shop's live stock into shirt designer choices: shirtings, shirt buttons and the shirt making price.
 * With no published shirting, production shows an empty collection; only development falls back to samples.
 */
export function toShirtOptions(catalogue: PublicCatalogue | null, allowSamples = false): ShirtOptions {
  const fabrics = (catalogue?.fabrics ?? []).filter((f) => f.use === 'SHIRTING').map(toCloth);
  if (fabrics.length === 0) {
    return allowSamples ? SAMPLE_SHIRT_OPTIONS : EMPTY_SHIRT_OPTIONS;
  }
  const c = catalogue as PublicCatalogue;
  const buttons: ButtonOption[] = c.buttons
    .filter((b) => b.garment === 'SHIRT')
    .map((b) => {
      const base = safeHex(b.baseColour, '#f1efe9');
      const material = MATERIALS[b.material] ?? b.material;
      return {
        id: b.id,
        label: b.name,
        swatch: b.thumbUrl ? `center / cover no-repeat url("${b.thumbUrl}"), ${base}` : base,
        base,
        rim: safeHex(b.rimColour, '#cfccc2'),
        thumb: b.thumbUrl ?? undefined,
        photo: b.imageUrl ?? b.thumbUrl ?? undefined,
        kind: b.material,
        material,
        hint: b.description ?? undefined,
        pricePerSet: b.pricePerSet,
        meta: `${[material, b.finish].filter(Boolean).join(', ')}, ${b.sizeLigne}L · ${b.pricePerSet > 0 ? usd(b.pricePerSet) + ' per set' : 'Included'}`,
      };
    });
  const rule = (c.making ?? []).find((m) => m.garment === 'SHIRT' && m.construction === 'STANDARD');
  const making: ShirtMaking | null = rule ? { makingPrice: rule.makingPrice, clothMetres: rule.clothMetres } : null;
  return {
    source: 'live',
    fabrics,
    buttons,
    making,
    brands: c.brands.filter((b) => fabrics.some((f) => f.brandId === b.id)).map((b) => ({ id: b.id, name: b.name })),
  };
}
