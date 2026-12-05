import { PublicCatalogue } from '../../../core/api/catalogue.service';
import { toDesignOptions } from '../jacket-designer/catalogue-adapter';
import { EMPTY_WAISTCOAT_OPTIONS, SAMPLE_WAISTCOAT_OPTIONS, WaistcoatMaking, WaistcoatOptions } from './waistcoat-options';

/**
 * Turns the shop's live stock into waistcoat designer choices. A waistcoat is cut from the same suitings, lined
 * with the same linings and fastened with the same buttons as a jacket; only the making price is its own.
 * With no published suiting, production shows an empty collection; only development falls back to samples.
 */
export function toWaistcoatOptions(catalogue: PublicCatalogue | null, allowSamples = false): WaistcoatOptions {
  const stock = toDesignOptions(catalogue, false);
  if (stock.source !== 'live' || stock.fabrics.length === 0) {
    return allowSamples ? SAMPLE_WAISTCOAT_OPTIONS : EMPTY_WAISTCOAT_OPTIONS;
  }
  const rule = (catalogue?.making ?? []).find((m) => m.garment === 'WAISTCOAT' && m.construction === 'STANDARD');
  const making: WaistcoatMaking | null = rule ? { makingPrice: rule.makingPrice, clothMetres: rule.clothMetres, liningMetres: rule.liningMetres } : null;
  return { source: 'live', fabrics: stock.fabrics, linings: stock.linings, buttons: stock.buttons, making, brands: stock.brands };
}
