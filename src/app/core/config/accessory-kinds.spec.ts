import { ACCESSORY_KINDS, kindBySlug, kindOf, shelveAccessories, sortAccessories } from './accessory-kinds';

const item = (name: string, category: string, price: number, photo: string | null = null) => ({ name, category, price, imageUrl: photo, thumbUrl: null });

describe('accessory kinds', () => {
  it('gives every kind its own address', () => {
    const slugs = ACCESSORY_KINDS.map((k) => k.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    slugs.forEach((s) => expect(s).toMatch(/^[a-z-]+$/));
    expect(kindBySlug('cufflinks')?.id).toBe('CUFFLINKS');
    expect(kindBySlug('nothing')).toBeNull();
  });

  it('puts a kind it does not know under More', () => {
    expect(kindOf('TIE').slug).toBe('ties');
    expect(kindOf('HAT').slug).toBe('more');
  });

  it('shelves by kind, with the lowest price and a photo', () => {
    const shelves = shelveAccessories([item('A', 'TIE', 90), item('B', 'TIE', 60, 'b.jpg'), item('C', 'HAT', 20)]);
    const ties = shelves.find((s) => s.kind.id === 'TIE')!;
    expect(ties.items.map((a) => a.name)).toEqual(['A', 'B']);
    expect(ties.from).toBe(60);
    expect(ties.photo).toBe('b.jpg');
    expect(shelves.find((s) => s.kind.id === 'OTHER')!.items).toHaveLength(1);
    const scarves = shelves.find((s) => s.kind.id === 'SCARF')!;
    expect(scarves.items).toEqual([]);
    expect(scarves.from).toBeNull();
    expect(shelves).toHaveLength(ACCESSORY_KINDS.length);
  });

  it('sorts without changing the shelf it was given', () => {
    const shelf = [item('Navy', 'TIE', 90), item('Burgundy', 'TIE', 60), item('Grey', 'TIE', 120)];
    expect(sortAccessories(shelf, 'low').map((a) => a.price)).toEqual([60, 90, 120]);
    expect(sortAccessories(shelf, 'high').map((a) => a.price)).toEqual([120, 90, 60]);
    expect(sortAccessories(shelf, 'name').map((a) => a.name)).toEqual(['Burgundy', 'Grey', 'Navy']);
    expect(sortAccessories(shelf, 'shop')).toEqual(shelf);
    expect(shelf[0].name).toBe('Navy');
  });
});
