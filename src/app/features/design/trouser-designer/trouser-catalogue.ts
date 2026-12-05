import { PublicCatalogue } from '../../../core/api/catalogue.service';
import { toDesignOptions } from '../jacket-designer/catalogue-adapter';
import { EMPTY_TROUSER_OPTIONS, SAMPLE_TROUSER_OPTIONS, TrouserMaking, TrouserOptions } from './trouser-options';

/**
 * Turns the shop's live stock into trouser designer choices. Trousers are cut from the same suitings and fastened
 * with the same buttons as jackets, so those lists are the jacket designer's; only the making price is the trouser's own.
 * With no published suiting, production shows an empty collection; only development falls back to samples.
 */
export function toTrouserOptions(catalogue: PublicCatalogue | null, allowSamples = false): TrouserOptions {
  const stock = toDesignOptions(catalogue, false);
  if (stock.source !== 'live' || stock.fabrics.length === 0) {
    return allowSamples ? SAMPLE_TROUSER_OPTIONS : EMPTY_TROUSER_OPTIONS;
  }
  const rule = (catalogue?.making ?? []).find((m) => m.garment === 'TROUSER' && m.construction === 'STANDARD');
  const making: TrouserMaking | null = rule ? { makingPrice: rule.makingPrice, clothMetres: rule.clothMetres } : null;
  return { source: 'live', fabrics: stock.fabrics, buttons: stock.buttons, making, brands: stock.brands };
}
