import { Cloth, TOILE, TOILE_SHIRTING, clothToDraw, runningLow, soldOut } from '../jacket-designer/jacket-options';
import { shelve } from './cloth-shop';

const cloth = (id: string, label: string, brandId: string, brand: string, price: number | undefined, extra: Partial<Cloth> = {}): Cloth => ({
  id, label, note: '', base: '#222222', accent: '#333333', edge: '#111111', pattern: 'solid', grain: [1, 1, 0.3], brandId, brand, pricePerMetre: price, ...extra,
});
const CLOTHS = [
  cloth('a', 'Navy Herringbone', 'h', 'Holland & Sherry', 180, { composition: '100% wool', colourName: 'Navy' }),
  cloth('b', 'Grey Flannel', 'v', 'Vitale Barberis Canonico', 120, { composition: '100% wool', colourName: 'Mid grey' }),
  cloth('c', 'Cream Linen', 'h', 'Holland & Sherry', undefined, { composition: '100% linen' }),
];
const ids = (list: Cloth[]) => list.map((c) => c.id).join('');

describe('the cloth shelf', () => {
  it('keeps the shop\'s own order when nothing is asked', () => {
    expect(ids(shelve(CLOTHS, '', '', 'featured'))).toBe('abc');
  });

  it('finds cloths by name, brand, colour or composition, every word needed', () => {
    expect(ids(shelve(CLOTHS, 'navy', '', 'featured'))).toBe('a');
    expect(ids(shelve(CLOTHS, 'holland', '', 'featured'))).toBe('ac');
    expect(ids(shelve(CLOTHS, 'LINEN  cream', '', 'featured'))).toBe('c');
    expect(ids(shelve(CLOTHS, 'wool grey', '', 'featured'))).toBe('b');
    expect(shelve(CLOTHS, 'velvet', '', 'featured')).toEqual([]);
  });

  it('narrows to one brand', () => {
    expect(ids(shelve(CLOTHS, '', 'v', 'featured'))).toBe('b');
  });

  it('sorts by price with unpriced cloth last, and by name', () => {
    expect(ids(shelve(CLOTHS, '', '', 'low'))).toBe('bac');
    expect(ids(shelve(CLOTHS, '', '', 'high'))).toBe('abc');
    expect(ids(shelve(CLOTHS, '', '', 'name'))).toBe('cba');
  });

  it('puts cloth with too little left for this garment at the end, in the same order', () => {
    const stocked = [{ ...CLOTHS[0], stockMetres: 2 }, CLOTHS[1], { ...CLOTHS[2], stockMetres: 0 }];
    expect(ids(shelve(stocked, '', '', 'featured', 1.8))).toBe('abc');
    expect(ids(shelve(stocked, '', '', 'featured', 3.5))).toBe('bac');
  });
});

describe('stock', () => {
  it('is sold out only when tracked and short of what the garment takes', () => {
    expect(soldOut({}, 3.5)).toBe(false);
    expect(soldOut({ stockMetres: 4 }, 3.5)).toBe(false);
    expect(soldOut({ stockMetres: 3 }, 3.5)).toBe(true);
    expect(soldOut({ stockMetres: 0 }, null)).toBe(true);
    expect(soldOut({ stockMetres: 0.5 }, null)).toBe(false);
  });

  it('runs low when there is enough for this garment but not for two', () => {
    expect(runningLow({ stockMetres: 5 }, 3.5)).toBe(true);
    expect(runningLow({ stockMetres: 8 }, 3.5)).toBe(false);
    expect(runningLow({ stockMetres: 3 }, 3.5)).toBe(false);
    expect(runningLow({}, 3.5)).toBe(false);
  });
});

describe('the cloth a design is drawn in', () => {
  it('is plain calico until the customer chooses one, never a cloth from the collection', () => {
    expect(clothToDraw(CLOTHS, '')).toBe(TOILE);
    expect(clothToDraw(CLOTHS, '', TOILE_SHIRTING)).toBe(TOILE_SHIRTING);
  });

  it('is the chosen cloth, and nothing at all when that cloth has gone', () => {
    expect(clothToDraw(CLOTHS, 'b')?.label).toBe('Grey Flannel');
    expect(clothToDraw(CLOTHS, 'zz')).toBeUndefined();
  });
});

import { buttonToDraw, liningToDraw } from '../jacket-designer/jacket-options';

describe('lining and buttons before the customer chooses them', () => {
  const navy = CLOTHS[0];
  const linings = [{ id: 'l1', label: 'Burgundy', base: '#6b1f2a', accent: '#6b1f2a', pattern: 'solid' as const }];
  const buttons = [{ id: 'b1', label: 'Horn', base: '#3b2a20', rim: '#241811' }];

  it('are drawn in the colour of the cloth, never the first of the collection', () => {
    expect(liningToDraw(linings, '', navy)).toMatchObject({ id: '', base: navy.base, pattern: 'solid' });
    expect(buttonToDraw(buttons, '', navy)).toMatchObject({ id: '', base: navy.base, rim: navy.edge });
  });

  it('are plain calico on a garment with no cloth yet', () => {
    expect(liningToDraw(linings, '', TOILE)?.base).toBe(TOILE.base);
    expect(buttonToDraw(buttons, '', TOILE)?.base).toBe(TOILE.base);
  });

  it('are the chosen ones once chosen, and nothing when a chosen one has gone', () => {
    expect(liningToDraw(linings, 'l1', navy)?.label).toBe('Burgundy');
    expect(buttonToDraw(buttons, 'b1', navy)?.label).toBe('Horn');
    expect(liningToDraw(linings, 'gone', navy)).toBeUndefined();
    expect(buttonToDraw(buttons, 'gone', navy)).toBeUndefined();
  });
});
