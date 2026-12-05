import { PublicCatalogue } from '../../../core/api/catalogue.service';
import { OrderItem } from '../../../core/api/order.service';
import { toTrouserOptions } from './trouser-catalogue';
import { buildTrouserGeometry } from './trouser-geometry';
import { DEFAULT_TROUSER, EMPTY_TROUSER_OPTIONS, SAMPLE_TROUSER_OPTIONS, TrouserDesign, TrouserOptions, TrouserView, buildTrouserSteps, trouserCount } from './trouser-options';
import { sanitiseTrouser, trouserFromOrder } from './trouser-order';
import { priceOneTrouser, priceTrouser } from './trouser-pricing';
import { normaliseTrouser, trouserBlockedReason, trouserGroupNotes } from './trouser-rules';

const design = (over: Partial<TrouserDesign> = {}): TrouserDesign => ({ ...DEFAULT_TROUSER, ...over });
const VIEWS: readonly TrouserView[] = ['front', 'side', 'back'];

describe('trouser rules', () => {
  it('allows the default design', () => {
    const d = design();
    for (const group of buildTrouserSteps(EMPTY_TROUSER_OPTIONS).flatMap((s) => s.groups)) {
      expect(trouserBlockedReason(d, group.key, d[group.key])).toBeNull();
    }
    expect(normaliseTrouser(d)).toEqual(d);
  });

  it('keeps two pleats and a deep turn-up off the slim fit', () => {
    const slim = design({ fit: 'slim' });
    expect(trouserBlockedReason(slim, 'pleats', 'two')).toContain('slim');
    expect(trouserBlockedReason(slim, 'hem', 'turnup5')).toContain('slim');
    expect(trouserBlockedReason(slim, 'pleats', 'one')).toBeNull();
    expect(normaliseTrouser(design({ fit: 'slim', pleats: 'two', hem: 'turnup5' }))).toMatchObject({ pleats: 'one', hem: 'turnup4' });
  });

  it('cuts a frogmouth pocket on a flat front only', () => {
    expect(trouserBlockedReason(design({ pleats: 'one' }), 'frontPocket', 'frog')).toContain('flat front');
    expect(trouserBlockedReason(design(), 'frontPocket', 'frog')).toBeNull();
    expect(normaliseTrouser(design({ pleats: 'one', frontPocket: 'frog' })).frontPocket).toBe('slant');
  });

  it('offers brace buttons only without belt loops', () => {
    expect(trouserBlockedReason(design({ waist: 'loops' }), 'braces', 'yes')).toContain('belt');
    expect(trouserBlockedReason(design({ waist: 'adjusters' }), 'braces', 'yes')).toBeNull();
    expect(normaliseTrouser(design({ waist: 'loops', braces: 'yes' })).braces).toBe('no');
    expect(trouserGroupNotes(design({ waist: 'loops' }), 'braces')).toHaveLength(1);
  });
});

describe('trouser price', () => {
  const options: TrouserOptions = {
    source: 'live', brands: [], making: { makingPrice: 180, clothMetres: 1.4 },
    fabrics: [{ ...SAMPLE_TROUSER_OPTIONS.fabrics[0], id: 'cloth', pricePerMetre: 95 }],
    buttons: [{ id: 'horn', label: 'Horn', base: '#333333', rim: '#111111', pricePerSet: 12 }],
  };
  const d = design({ fabric: 'cloth', buttons: 'horn' });

  it('adds cloth, buttons and making for one pair', () => {
    const quote = priceTrouser(d, options);
    expect(quote.lines).toEqual([{ label: 'Cloth, 1.4 m', amount: 133 }, { label: 'Buttons', amount: 12 }, { label: 'Making', amount: 180 }]);
    expect(quote.total).toBe(325);
  });

  it('multiplies every line for several pairs alike', () => {
    const quote = priceTrouser({ ...d, quantity: '3' }, options);
    expect(quote.total).toBe(975);
    expect(quote.lines[0]).toEqual({ label: 'Cloth, 1.4 m x 3', amount: 399 });
    expect(priceOneTrouser({ ...d, quantity: '3' }, options)).toBe(325);
  });

  it('gives no total until the shop has set a making price', () => {
    const quote = priceTrouser(d, { ...options, making: null });
    expect(quote.total).toBeNull();
    expect(quote.missing).toContain('making price');
  });

  it('keeps the number of pairs between 1 and 20', () => {
    expect(trouserCount(design({ quantity: '0' }))).toBe(1);
    expect(trouserCount(design({ quantity: '99' }))).toBe(20);
    expect(trouserCount(design({ quantity: 'abc' }))).toBe(1);
  });
});

describe('trouser catalogue', () => {
  const fabric = (id: string, use: 'SUITING' | 'SHIRTING') => ({
    id, name: id, brandId: 'b', brandName: 'Mill', bunchCode: null, composition: '100% wool', superGrade: null, yarnCount: null, use,
    weightGsm: 280, weave: 'TWILL', baseColour: '#223344', accentColour: null, season: 'ALL', pricePerMetre: 90, description: null, imageUrl: null, thumbUrl: null,
  });
  const catalogue = (fabrics: unknown[], making: unknown[]) => ({
    currency: 'USD', brands: [{ id: 'b', name: 'Mill' }], fabrics, linings: [], buttons: [], making, trims: [], measurements: [],
  }) as unknown as PublicCatalogue;

  it('offers suitings only, with the trouser making price', () => {
    const o = toTrouserOptions(catalogue([fabric('wool', 'SUITING'), fabric('poplin', 'SHIRTING')],
      [{ garment: 'JACKET', construction: 'FULL_CANVAS', makingPrice: 900, clothMetres: 1.8, liningMetres: 1.2 },
        { garment: 'TROUSER', construction: 'STANDARD', makingPrice: 180, clothMetres: 1.4, liningMetres: 0 }]));
    expect(o.source).toBe('live');
    expect(o.fabrics.map((f) => f.id)).toEqual(['wool']);
    expect(o.making).toEqual({ makingPrice: 180, clothMetres: 1.4 });
  });

  it('has no price until a trouser making price is switched on', () => {
    expect(toTrouserOptions(catalogue([fabric('wool', 'SUITING')], [])).making).toBeNull();
  });

  it('is empty in production with no suiting, and falls back to samples only in development', () => {
    const none = catalogue([fabric('poplin', 'SHIRTING')], []);
    expect(toTrouserOptions(none)).toBe(EMPTY_TROUSER_OPTIONS);
    expect(toTrouserOptions(none, true)).toBe(SAMPLE_TROUSER_OPTIONS);
    expect(toTrouserOptions(null)).toBe(EMPTY_TROUSER_OPTIONS);
  });
});

describe('trouser from an order', () => {
  it('keeps known choices and drops anything else', () => {
    const d = sanitiseTrouser({ fit: 'wide', rise: 'sky-high', fabric: 'abc-123', buttons: '<script>', thread: '#A1B2C3', quantity: '4', pleats: 'two' });
    expect(d).toMatchObject({ fit: 'wide', rise: 'mid', fabric: 'abc-123', buttons: '', thread: '#a1b2c3', quantity: '4', pleats: 'two' });
  });

  it('applies the cutting rules to a stored design', () => {
    expect(sanitiseTrouser({ fit: 'slim', pleats: 'two' }).pleats).toBe('one');
  });

  it('rebuilds the design from the options on an order', () => {
    const item = { options: [
      { key: 'fabric', name: 'Cloth', value: 'f-1', label: 'Grey flannel' }, { key: 'quantity', name: 'Quantity', value: '2', label: '2 pairs' },
      { key: 'waist', name: 'Waistband: Fastening', value: 'adjusters', label: 'Side adjusters' }, { key: 'hem', name: 'Hem', value: 'turnup4', label: 'Turn-ups, 4 cm' },
      { key: 'construction', name: 'Construction', value: 'STANDARD', label: 'Standard' },
    ] } as unknown as OrderItem;
    expect(trouserFromOrder(item)).toMatchObject({ fabric: 'f-1', quantity: '2', waist: 'adjusters', hem: 'turnup4', fit: 'tapered' });
  });
});

describe('trouser geometry', () => {
  const numbers = (path: string) => (path.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

  it('draws every choice inside the picture, in every view', () => {
    const steps = buildTrouserSteps(EMPTY_TROUSER_OPTIONS);
    for (const group of steps.flatMap((s) => s.groups).filter((g) => g.picture || g.toggle)) {
      for (const choice of group.choices) {
        const d = normaliseTrouser(design({ [group.key]: choice.id }));
        for (const view of VIEWS) {
          const geo = buildTrouserGeometry(d, view);
          const all = [...geo.panels.map((p) => p.d), ...geo.pieces.map((p) => p.d), geo.seams, geo.stitch].join(' ');
          expect(all).not.toContain('NaN');
          // Relative steps (h, v) are small; every absolute coordinate lies inside the 600 x 640 drawing.
          expect(Math.max(...numbers(all))).toBeLessThan(640);
          expect(Math.min(...numbers(all))).toBeGreaterThan(-70);
          expect(geo.volumes.length).toBe(geo.panels.length);
        }
      }
    }
  });

  it('sets a high rise higher than a mid rise', () => {
    const top = (rise: string) => Math.min(...buildTrouserGeometry(design({ rise }), 'front').pieces[0].d.match(/,(-?\d+(\.\d+)?)/g)!.map((t) => Number(t.slice(1))));
    expect(top('high')).toBeLessThan(top('mid'));
  });

  it('adds a seam for each pleat on each leg', () => {
    const lines = (pleats: string) => buildTrouserGeometry(design({ pleats, fit: 'classic' }), 'front').seams.split('M').length;
    expect(lines('one') - lines('flat')).toBe(2);
    expect(lines('two') - lines('flat')).toBe(4);
  });

  it('gives a plain hem its folded band and row of stitching on every view, and none under a turn-up', () => {
    const geo = (hem: string, view: TrouserView) => buildTrouserGeometry(design({ hem }), view);
    const rows = (hem: string, view: TrouserView) => geo(hem, view).stitch.split('M').length;
    // Front and back: a band on each leg, the same number of pieces as a pair of turn-ups, plus the stitching.
    expect(geo('plain', 'front').pieces.length).toBe(geo('turnup4', 'front').pieces.length);
    expect(rows('plain', 'front') - rows('turnup4', 'front')).toBe(2);
    expect(rows('plain', 'back') - rows('turnup4', 'back')).toBe(2);
    expect(geo('plain', 'side').pieces.length).toBe(geo('turnup5', 'side').pieces.length);
    expect(rows('plain', 'side') - rows('turnup5', 'side')).toBe(1);
  });

  it('shows what holds the trousers up', () => {
    const pieces = (waist: string, view: TrouserView) => buildTrouserGeometry(design({ waist }), view);
    expect(pieces('adjusters', 'side').pieces.some((p) => p.metal)).toBe(true);
    expect(pieces('loops', 'side').pieces.some((p) => p.metal)).toBe(false);
    expect(pieces('tabs', 'side').buttons).toHaveLength(1);
    expect(pieces('tabs', 'front').buttons).toHaveLength(2);
  });

  it('puts one back pocket on the right and buttons it when asked', () => {
    const back = (over: Partial<TrouserDesign>) => buildTrouserGeometry(design({ waist: 'loops', ...over }), 'back');
    expect(back({ backPocket: 'two', backPocketStyle: 'button' }).buttons).toHaveLength(2);
    expect(back({ backPocket: 'one', backPocketStyle: 'button' }).buttons.map((b) => b.x > 300)).toEqual([true]);
    expect(back({ backPocket: 'two', backPocketStyle: 'jetted' }).buttons).toHaveLength(0);
    expect(back({ backPocket: 'none' }).buttons).toHaveLength(0);
  });

  it('finishes each leg with a band: a deep one for a turn-up, a shallow one for a plain hem', () => {
    // Where the band at the bottom of the leg begins, from the first point of its outline.
    const top = (hem: string) => Number(/^M[\d.]+,([\d.]+)/.exec(buildTrouserGeometry(design({ hem }), 'front').pieces.at(-1)!.d)![1]);
    expect(top('turnup5')).toBeLessThan(top('turnup4'));
    expect(top('turnup4')).toBeLessThan(top('plain'));
    expect(top('plain')).toBeLessThan(568);
  });
});
