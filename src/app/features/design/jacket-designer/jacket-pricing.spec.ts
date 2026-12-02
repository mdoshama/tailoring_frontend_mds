import { DEFAULT_DESIGN, DesignOptions, EMPTY_OPTIONS, TONAL } from './jacket-options';
import { lengthCost, priceJacket } from './jacket-pricing';

const OPTIONS: DesignOptions = {
  ...EMPTY_OPTIONS,
  source: 'live',
  fabrics: [{ id: 'f1', label: 'Navy', note: '', base: '#222', accent: '#333', edge: '#111', pattern: 'solid', grain: [1, 1, 1], pricePerMetre: 5000 }],
  linings: [{ id: 'l1', label: 'Cupro', base: '#123', accent: '#123', pattern: 'solid', pricePerMetre: 800 }],
  buttons: [{ id: 'b1', label: 'Horn', rim: '#000', pricePerSet: 1200 }],
  threads: [TONAL, { id: 'gold', label: 'Gold', colour: '#c9a23f', price: 400 }],
  monoThreads: [{ id: 'm1', label: 'Silver', colour: '#ccc', price: 300 }],
  making: [
    { construction: 'half', makingPrice: 20000, clothMetres: 1.8, liningMetres: 1.5 },
    { construction: 'full', makingPrice: 28000, clothMetres: 1.8, liningMetres: 1.5 },
  ],
};
const DESIGN = { ...DEFAULT_DESIGN, fabric: 'f1', lining: 'l1', buttons: 'b1', monoThread: 'm1' };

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

  it('charges threads and a monogram only when chosen', () => {
    const base = priceJacket(DESIGN, OPTIONS).total as number;
    expect(priceJacket({ ...DESIGN, thread: 'gold' }, OPTIONS).total).toBe(base + 400);
    expect(priceJacket({ ...DESIGN, monogram: 'NS' }, OPTIONS).total).toBe(base + 300);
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
