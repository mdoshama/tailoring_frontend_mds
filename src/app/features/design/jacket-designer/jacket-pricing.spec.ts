import { DEFAULT_DESIGN, DesignOptions, EMPTY_OPTIONS } from './jacket-options';
import { lengthCost, priceJacket } from './jacket-pricing';

const OPTIONS: DesignOptions = {
  ...EMPTY_OPTIONS,
  source: 'live',
  fabrics: [{ id: 'f1', label: 'Navy', note: '', base: '#222', accent: '#333', edge: '#111', pattern: 'solid', grain: [1, 1, 1], pricePerMetre: 5000 }],
  linings: [{ id: 'l1', label: 'Cupro', base: '#123', accent: '#123', pattern: 'solid', pricePerMetre: 800 }],
  buttons: [{ id: 'b1', label: 'Horn', rim: '#000', pricePerSet: 1200 }],
  making: [
    { construction: 'half', makingPrice: 20000, clothMetres: 1.8, liningMetres: 1.5 },
    { construction: 'full', makingPrice: 28000, clothMetres: 1.8, liningMetres: 1.5 },
  ],
};
const DESIGN = { ...DEFAULT_DESIGN, fabric: 'f1', lining: 'l1', buttons: 'b1' };

describe('priceJacket', () => {
  it('adds cloth, lining, buttons and making from the shop figures', () => {
    const q = priceJacket(DESIGN, OPTIONS);
    // 5000 × 1.8 + 800 × 1.5 + 1200 + 20000
    expect(q.total).toBe(9000 + 1200 + 1200 + 20000);
    expect(q.missing).toEqual([]);
  });

  it('changes with the construction', () => {
    const half = priceJacket(DESIGN, OPTIONS).total as number;
    const full = priceJacket({ ...DESIGN, construction: 'full' }, OPTIONS).total as number;
    expect(full - half).toBe(8000);
  });

  it('includes piping in any colour', () => {
    const base = priceJacket(DESIGN, OPTIONS).total;
    expect(priceJacket({ ...DESIGN, piping: '#c9a23f' }, OPTIONS).total).toBe(base);
    expect(priceJacket({ ...DESIGN, piping: '#8a2433' }, OPTIONS).total).toBe(base);
  });

  it('includes thread in any colour, and the monogram', () => {
    const base = priceJacket(DESIGN, OPTIONS).total as number;
    expect(priceJacket({ ...DESIGN, thread: '#8a2433', monogram: 'NS', monoThread: '#123456' }, OPTIONS).total).toBe(base);
  });

  it('keeps an included item on the bill at zero', () => {
    const options: DesignOptions = { ...OPTIONS, buttons: [{ id: 'b1', label: 'Resin', rim: '#000', pricePerSet: 0 }] };
    const q = priceJacket(DESIGN, options);
    expect(q.lines.find((l) => l.label === 'Buttons')?.amount).toBe(0);
    expect(q.total).toBe(9000 + 1200 + 20000);
  });

  it('prices a design when the shop lists no linings or buttons', () => {
    const q = priceJacket({ ...DESIGN, lining: '', buttons: '' }, { ...OPTIONS, linings: [], buttons: [] });
    expect(q.total).toBe(9000 + 20000);
  });

  it('gives a total with lining and buttons left unchosen: matched to the cloth, no charge, nothing missing', () => {
    const q = priceJacket({ ...DESIGN, lining: '', buttons: '' }, OPTIONS);
    expect(q.missing).toEqual([]);
    expect(q.lines.map((l) => l.label)).toEqual(['Cloth, 1.8 m', 'Making']);
    expect(q.total).toBe(9000 + 20000);
  });

  it('still reports a chosen lining or button set the shop has not priced', () => {
    const options: DesignOptions = { ...OPTIONS, linings: [{ ...OPTIONS.linings[0], pricePerMetre: undefined }], buttons: [{ id: 'b1', label: 'Horn', rim: '#000' }] };
    expect(priceJacket(DESIGN, options).missing).toEqual(['lining price', 'button price']);
  });

  it('rounds cloth to the cent exactly as the server does (half up)', () => {
    // 33.33 × 1.5 = 49.995; 61.99 × 1.75 = 108.4825
    expect(lengthCost(33.33, 1.5)).toBe(50);
    expect(lengthCost(61.99, 1.75)).toBe(108.48);
    expect(lengthCost(95, 1.8)).toBe(171);
  });

  it('gives no total when the shop has not priced something', () => {
    const q = priceJacket({ ...DESIGN, construction: 'fused' }, OPTIONS);
    expect(q.total).toBeNull();
    expect(q.missing).toContain('making price');
    expect(priceJacket({ ...DESIGN, fabric: 'gone' }, OPTIONS).missing).toContain('cloth price');
  });
});

describe('priceJacket with the canvas priced on its own', () => {
  const cloth = { id: 'c', label: 'Navy', note: '', base: '#000000', accent: '#000000', edge: '#000000', pattern: 'solid', grain: [1, 1, 1], pricePerMetre: 100 } as unknown as DesignOptions['fabrics'][number];
  const options = (making: DesignOptions['making']): DesignOptions => ({ source: 'live', fabrics: [cloth], linings: [], buttons: [], making, brands: [] });
  const design = { ...DEFAULT_DESIGN, fabric: 'c', construction: 'half' };

  it('shows making and canvas as two lines that add up to the making charge', () => {
    const quote = priceJacket(design, options([{ construction: 'half', makingPrice: 550, canvasPrice: 150, clothMetres: 2.25, liningMetres: 1.5 }]));
    expect(quote.lines).toEqual([{ label: 'Cloth, 2.25 m', amount: 225 }, { label: 'Making', amount: 400 }, { label: 'Half canvas', amount: 150 }]);
    expect(quote.total).toBe(775);
  });

  it('keeps an included canvas on the bill at nothing', () => {
    const quote = priceJacket({ ...design, construction: 'fused' }, options([{ construction: 'fused', makingPrice: 400, canvasPrice: 0, clothMetres: 2.25, liningMetres: 1.5 }]));
    expect(quote.lines.map((l) => l.label)).toEqual(['Cloth, 2.25 m', 'Making', 'Fused']);
    expect(quote.total).toBe(625);
  });

  it('charges the extra cloth a larger size takes and says so', () => {
    const quote = priceJacket(design, options([{ construction: 'half', makingPrice: 550, canvasPrice: 150, clothMetres: 2.5, extraClothMetres: 0.25, liningMetres: 1.5 }]));
    expect(quote.lines[0]).toEqual({ label: 'Cloth, 2.5 m (0.25 m extra for size)', amount: 250 });
    expect(quote.total).toBe(800);
  });
});
