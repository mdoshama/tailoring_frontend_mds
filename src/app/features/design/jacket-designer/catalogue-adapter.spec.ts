import { PublicCatalogue } from '../../../core/api/catalogue.service';
import { toDesignOptions } from './catalogue-adapter';
import { EMPTY_OPTIONS, SAMPLE_OPTIONS } from './jacket-options';

const BASE: PublicCatalogue = {
  currency: 'USD',
  brands: [
    { id: 'b1', name: 'Mill One', origin: 'Biella' },
    { id: 'b2', name: 'Empty Brand', origin: null },
  ],
  fabrics: [
    {
      id: 'f1', brandId: 'b1', brandName: 'Mill One', name: 'Navy Sharkskin', bunchCode: 'A12', collection: null,
      composition: '100% wool', superGrade: 120, weightGsm: 280, weave: 'CHALK_STRIPE', baseColour: '#222c45',
      colourName: 'Navy', season: 'ALL_SEASON', pricePerMetre: 4500, imageUrl: '/api/v1/public/media/x', thumbUrl: '/api/v1/public/media/x/thumb',
      description: null,
    },
  ],
  linings: [],
  buttons: [],
};

describe('toDesignOptions', () => {
  it('shows an empty collection in production and samples only in development', () => {
    expect(toDesignOptions(null)).toBe(EMPTY_OPTIONS);
    expect(toDesignOptions({ ...BASE, fabrics: [] })).toBe(EMPTY_OPTIONS);
    expect(toDesignOptions(null, true)).toBe(SAMPLE_OPTIONS);
  });

  it('turns live cloth into designer choices with price, spec and photo', () => {
    const o = toDesignOptions(BASE);
    expect(o.source).toBe('live');
    const cloth = o.fabrics[0];
    expect(cloth.pattern).toBe('chalkstripe');
    expect(cloth.photo).toBe('/api/v1/public/media/x');
    expect(cloth.meta).toBe('$4,500 per metre');
    expect(cloth.spec).toContain('Super 120s');
    expect(cloth.spec).toContain('Book A12');
  });

  it('lists only brands that have cloth and never mixes sample stock into live stock', () => {
    const o = toDesignOptions(BASE);
    expect(o.brands.map((b) => b.id)).toEqual(['b1']);
    expect(o.linings).toEqual([]);
    expect(o.buttons).toEqual([]);
    expect(o.threads.map((t) => t.id)).toEqual(['tonal']);
  });

  it('reads jacket making prices and threads, and keeps shirt buttons out of the jacket', () => {
    const o = toDesignOptions({
      ...BASE,
      buttons: [{ id: 'k2', name: 'Shirt pearl', material: 'MOTHER_OF_PEARL', garment: 'SHIRT', baseColour: '#ffffff', rimColour: null, colourName: null, sizeLigne: 18, pricePerSet: 300, imageUrl: null, thumbUrl: null, description: null }],
      making: [
        { id: 'm1', garment: 'JACKET', construction: 'HALF_CANVAS', makingPrice: 20000, clothMetres: 1.8, liningMetres: 1.5, description: null },
        { id: 'm2', garment: 'TROUSER', construction: 'FUSED', makingPrice: 5000, clothMetres: 1.3, liningMetres: 0.5, description: null },
      ],
      trims: [
        { id: 't1', kind: 'BUTTONHOLE_THREAD', name: 'Gold', colour: '#c9a23f', price: 500 },
        { id: 't2', kind: 'MONOGRAM_THREAD', name: 'Silver', colour: '#c9ccd1', price: 0 },
      ],
    });
    expect(o.buttons).toEqual([]);
    expect(o.making).toEqual([{ construction: 'half', makingPrice: 20000, clothMetres: 1.8, liningMetres: 1.5 }]);
    expect(o.threads.map((t) => t.id)).toEqual(['tonal', 't1']);
    expect(o.monoThreads.map((t) => t.label)).toEqual(['Silver']);
  });

  it('ignores a malformed colour instead of passing it into the drawing', () => {
    const o = toDesignOptions({ ...BASE, fabrics: [{ ...BASE.fabrics[0], baseColour: 'red;}</style>' }] });
    expect(o.fabrics[0].base).toBe('#444444');
  });

  it('prices linings and buttons', () => {
    const o = toDesignOptions({
      ...BASE,
      linings: [{ id: 'l1', name: 'Bemberg Navy', material: 'CUPRO', quality: 'PREMIUM', pattern: 'SOLID', baseColour: '#1b2540', accentColour: null, colourName: null, pricePerMetre: 600, imageUrl: null, thumbUrl: null, description: null }],
      buttons: [{ id: 'k1', name: 'Dark horn', material: 'HORN', baseColour: '#3b2a20', rimColour: null, colourName: null, sizeLigne: 32, pricePerSet: 900, imageUrl: null, thumbUrl: null, description: null }],
    });
    expect(o.linings[0].meta).toBe('Cupro (Bemberg), Premium · $600 per metre');
    expect(o.buttons[0].meta).toBe('Horn, 32L · $900 per set');
    expect(o.buttons[0].base).toBe('#3b2a20');
  });
});
