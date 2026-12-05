import { PublicCatalogue } from '../../../core/api/catalogue.service';
import { OrderItem } from '../../../core/api/order.service';
import { toWaistcoatOptions } from './waistcoat-catalogue';
import { buildWaistcoatGeometry } from './waistcoat-geometry';
import { DEFAULT_WAISTCOAT, EMPTY_WAISTCOAT_OPTIONS, SAMPLE_WAISTCOAT_OPTIONS, WaistcoatDesign, WaistcoatOptions, buildWaistcoatSteps } from './waistcoat-options';
import { sanitiseWaistcoat, unprefixed, waistcoatFromOrder } from './waistcoat-order';
import { priceWaistcoat } from './waistcoat-pricing';
import { normaliseWaistcoat, waistcoatBlockedReason, waistcoatGroupNotes } from './waistcoat-rules';

const design = (over: Partial<WaistcoatDesign> = {}): WaistcoatDesign => ({ ...DEFAULT_WAISTCOAT, ...over });

describe('waistcoat rules', () => {
  it('cuts a double-breasted waistcoat straight across', () => {
    const db = design({ closure: 'db6' });
    expect(waistcoatBlockedReason(db, 'bottom', 'points')).toContain('double-breasted');
    expect(waistcoatBlockedReason(db, 'bottom', 'straight')).toBeNull();
    expect(waistcoatBlockedReason(design(), 'bottom', 'points')).toBeNull();
    expect(normaliseWaistcoat(db).bottom).toBe('straight');
    expect(waistcoatGroupNotes(db, 'bottom')).toHaveLength(1);
    expect(normaliseWaistcoat(design())).toEqual(design());
  });
});

describe('waistcoat price', () => {
  const options: WaistcoatOptions = {
    source: 'live', brands: [], making: { makingPrice: 150, clothMetres: 0.8, liningMetres: 0.6 },
    fabrics: [{ ...SAMPLE_WAISTCOAT_OPTIONS.fabrics[0], id: 'cloth', pricePerMetre: 100 }],
    linings: [{ ...SAMPLE_WAISTCOAT_OPTIONS.linings[0], id: 'silk', pricePerMetre: 30 }],
    buttons: [{ id: 'horn', label: 'Horn', base: '#333333', rim: '#111111', pricePerSet: 10 }],
  };
  const d = design({ fabric: 'cloth', lining: 'silk', buttons: 'horn' });

  it('adds cloth, lining, buttons and making', () => {
    const quote = priceWaistcoat(d, options);
    expect(quote.lines).toEqual([
      { label: 'Cloth, 0.8 m', amount: 80 }, { label: 'Lining, 0.6 m', amount: 18 }, { label: 'Buttons', amount: 10 }, { label: 'Making', amount: 150 },
    ]);
    expect(quote.total).toBe(258);
  });

  it('gives no total until the shop has set a making price', () => {
    expect(priceWaistcoat(d, { ...options, making: null }).total).toBeNull();
  });
});

describe('waistcoat catalogue', () => {
  it('is empty in production with nothing published, and falls back to samples only in development', () => {
    expect(toWaistcoatOptions(null)).toBe(EMPTY_WAISTCOAT_OPTIONS);
    expect(toWaistcoatOptions(null, true)).toBe(SAMPLE_WAISTCOAT_OPTIONS);
    expect(toWaistcoatOptions({ currency: 'USD', brands: [], fabrics: [], linings: [], buttons: [] } as unknown as PublicCatalogue)).toBe(EMPTY_WAISTCOAT_OPTIONS);
  });
});

describe('waistcoat from an order', () => {
  it('keeps known choices and drops anything else', () => {
    expect(sanitiseWaistcoat({ closure: 'db6', bottom: 'points', lapel: 'cape', lining: 'x<y', fabric: 'f-1' }))
      .toMatchObject({ closure: 'db6', bottom: 'straight', lapel: 'none', lining: '', fabric: 'f-1' });
  });

  it('reads its own order, and its part of a three-piece suit', () => {
    const own = { options: [{ key: 'closure', value: 'sb6' }, { key: 'lapel', value: 'shawl' }, { key: 'fabric', value: 'f-1' }] } as unknown as OrderItem;
    expect(waistcoatFromOrder(own)).toMatchObject({ closure: 'sb6', lapel: 'shawl', fabric: 'f-1' });
    // In a suit, "lapel" and "closure" are the jacket's; the waistcoat's are prefixed.
    const suit = { options: [{ key: 'lapel', value: 'peak' }, { key: 'closure', value: 'sb2' }, { key: 'waistcoatLapel', value: 'notch' }, { key: 'waistcoatClosure', value: 'db6' }] } as unknown as OrderItem;
    expect(waistcoatFromOrder(suit, 'waistcoat')).toMatchObject({ lapel: 'notch', closure: 'db6', bottom: 'straight' });
    expect(unprefixed('waistcoatLapel', 'waistcoat')).toBe('lapel');
    expect(unprefixed('lapel', 'waistcoat')).toBeNull();
    expect(unprefixed('waistcoat', 'waistcoat')).toBeNull();
  });
});

describe('waistcoat geometry', () => {
  const numbers = (path: string) => (path.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

  it('draws every choice inside the picture, front and back', () => {
    for (const group of buildWaistcoatSteps(EMPTY_WAISTCOAT_OPTIONS).flatMap((s) => s.groups).filter((g) => g.picture)) {
      for (const choice of group.choices) {
        const d = normaliseWaistcoat(design({ [group.key]: choice.id }));
        for (const view of ['front', 'back'] as const) {
          const geo = buildWaistcoatGeometry(d, view);
          const all = [...geo.panels.map((p) => p.d), ...geo.pieces.map((p) => p.d), geo.seams].join(' ');
          expect(all).not.toContain('NaN');
          expect(Math.max(...numbers(all))).toBeLessThan(600);
          expect(Math.min(...numbers(all))).toBeGreaterThan(-30);
        }
      }
    }
  });

  it('sews on five, six, or two rows of three buttons', () => {
    const buttons = (closure: string) => buildWaistcoatGeometry(normaliseWaistcoat(design({ closure })), 'front').buttons;
    expect(buttons('sb5')).toHaveLength(5);
    expect(buttons('sb6')).toHaveLength(6);
    expect(buttons('db6')).toHaveLength(6);
    expect(new Set(buttons('db6').map((b) => b.x)).size).toBe(2);
    expect(new Set(buttons('sb5').map((b) => b.x)).size).toBe(1);
  });

  it('adds lapels and pockets as pieces on the fronts', () => {
    const pieces = (over: Partial<WaistcoatDesign>) => buildWaistcoatGeometry(design(over), 'front').pieces.length;
    expect(pieces({ pockets: 'none', lapel: 'none' })).toBe(0);
    expect(pieces({ pockets: 'two', lapel: 'none' })).toBe(1);
    expect(pieces({ pockets: 'none', lapel: 'peak' })).toBe(2);
  });

  it('cuts the back from the lining unless the same cloth is asked for, and always fits an adjuster', () => {
    const back = (b: string) => buildWaistcoatGeometry(design({ back: b }), 'back');
    expect(back('lining').panels[0].lining).toBe(true);
    expect(back('cloth').panels[0].lining).toBe(false);
    expect(back('cloth').pieces.some((p) => p.metal)).toBe(true);
  });
});
