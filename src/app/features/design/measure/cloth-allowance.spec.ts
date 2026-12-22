import { Body, clothAllowance, clothLabel, clothWithAllowance, sized } from './cloth-allowance';

/** height, weight, chest, waist, hip, trouser waist, seat */
const body = (...v: (number | null)[]): Body => ({ heightCm: v[0], weightKg: v[1], chestCm: v[2], waistCm: v[3], hipCm: v[4], trouserWaistCm: v[5], seatCm: v[6] });
const extra = (garment: Parameters<typeof clothAllowance>[0], b: Body) => clothAllowance(garment, b).extraMetres;

/** The same cases are checked on the server in ClothAllowanceTest.java: the two sums must agree. */
describe('clothAllowance', () => {
  it('adds nothing for a regular size', () => {
    const regular = body(178, 78, 102, 90, 100, 88, 100);
    for (const g of ['JACKET', 'SHIRT', 'TROUSER', 'WAISTCOAT', 'SUIT', 'THREE_PIECE'] as const) {
      expect(extra(g, regular)).toBe(0);
    }
    expect(extra('JACKET', {})).toBe(0);
  });

  it('adds for a large chest on the jacket and shirt, not on the trousers', () => {
    const large = body(178, null, 120, 104, 104, 100, 104);
    expect(extra('JACKET', large)).toBe(0.25);
    expect(extra('SHIRT', large)).toBe(0.25);
    expect(extra('WAISTCOAT', large)).toBe(0.1);
    expect(extra('TROUSER', large)).toBe(0);
    expect(extra('SUIT', large)).toBe(0.25);
    expect(extra('THREE_PIECE', large)).toBe(0.35);
    expect(clothAllowance('JACKET', large).reasons).toEqual(['chest 120 cm']);
  });

  it('has inclusive limits', () => {
    expect(extra('JACKET', body(null, null, 116.9, null, null, null, null))).toBe(0);
    expect(extra('JACKET', body(null, null, 117, null, null, null, null))).toBe(0.25);
    expect(extra('JACKET', body(null, null, 132, null, null, null, null))).toBe(0.5);
    expect(extra('TROUSER', body(null, null, null, null, null, 111.9, 100))).toBe(0);
    expect(extra('TROUSER', body(null, null, null, null, null, 100, 112))).toBe(0.25);
    expect(extra('TROUSER', body(null, null, null, null, null, 127, 120))).toBe(0.5);
    expect(extra('SHIRT', body(189.9, null, 100, null, null, null, null))).toBe(0);
    expect(extra('SHIRT', body(190, null, 100, null, null, null, null))).toBe(0.25);
    expect(extra('SHIRT', body(200, null, 100, null, null, null, null))).toBe(0.5);
  });

  it('counts a waist larger than the chest', () => {
    const result = clothAllowance('JACKET', body(175, null, 110, 124, null, null, null));
    expect(result.extraMetres).toBe(0.25);
    expect(result.reasons).toEqual(['waist 124 cm']);
  });

  it('adds for height on every piece', () => {
    const tall = body(193, 85, 104, 90, 100, 88, null);
    expect(extra('JACKET', tall)).toBe(0.25);
    expect(extra('TROUSER', tall)).toBe(0.25);
    expect(extra('SUIT', tall)).toBe(0.5);
    expect(extra('THREE_PIECE', tall)).toBe(0.6);
    expect(clothAllowance('SUIT', tall).reasons).toEqual(['height 193 cm']);
  });

  it("takes a suit's seat from the jacket's hip", () => {
    const b = body(180, null, 108, 100, 118, 104, null);
    expect(extra('SUIT', b)).toBe(0.25);
    expect(clothAllowance('SUIT', b).reasons).toEqual(['seat 118 cm']);
  });

  it('uses height and weight when there are no measurements', () => {
    expect(extra('JACKET', body(175, 80, null, null, null, null, null))).toBe(0);
    expect(extra('JACKET', body(175, 105, null, null, null, null, null))).toBe(0.25);
    expect(extra('JACKET', body(175, 115, null, null, null, null, null))).toBe(0.5);
    expect(extra('SUIT', body(175, 115, null, null, null, null, null))).toBe(1);
    expect(clothAllowance('SUIT', body(175, 105, null, null, null, null, null)).reasons[0]).toMatch(/^build/);
    expect(extra('JACKET', body(200, 120, null, null, null, null, null))).toBe(0.75);
    expect(extra('JACKET', body(200, 119.9, null, null, null, null, null))).toBe(0.5);
  });

  it('ignores weight once the girth is known', () => {
    expect(extra('JACKET', body(175, 115, 108, 100, null, null, null))).toBe(0);
  });

  it('takes at most three steps for a piece', () => {
    expect(extra('JACKET', body(205, null, 140, null, null, null, null))).toBe(0.75);
    expect(extra('WAISTCOAT', body(205, null, 140, null, null, null, null))).toBe(0.3);
  });

  it('adds the allowance to the cloth and names it on the bill', () => {
    const large = clothAllowance('SUIT', body(193, null, 120, null, 100, 90, null));
    expect(clothWithAllowance(3.5, large)).toBe(4.25);
    const rule = sized({ clothMetres: 1.5, makingPrice: 100 }, clothAllowance('TROUSER', body(193, null, null, null, null, 90, 100)));
    expect(rule.clothMetres).toBe(1.75);
    expect(clothLabel(rule)).toBe('Cloth, 1.75 m (0.25 m extra for size)');
    expect(clothLabel(sized({ clothMetres: 2.25 }, clothAllowance('JACKET', {})))).toBe('Cloth, 2.25 m');
  });
});
