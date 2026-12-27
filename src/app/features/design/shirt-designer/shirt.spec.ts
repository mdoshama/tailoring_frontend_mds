import { describe, expect, it } from 'vitest';
import { PublicCatalogue } from '../../../core/api/catalogue.service';
import { OrderItem } from '../../../core/api/order.service';
import { toDesignOptions } from '../jacket-designer/catalogue-adapter';
import { toShirtOptions } from './shirt-catalogue';
import { buildShirtGeometry } from './shirt-geometry';
import { DEFAULT_SHIRT, EMPTY_SHIRT_OPTIONS, SAMPLE_SHIRT_OPTIONS, ShirtDesign, ShirtOptions, buildShirtSteps } from './shirt-options';
import { shirtFromOrder } from './shirt-order';
import { priceShirt } from './shirt-pricing';
import { normaliseShirt, shirtBlockedReason } from './shirt-rules';

const shirt = (d: Partial<ShirtDesign>): ShirtDesign => normaliseShirt({ ...DEFAULT_SHIRT, ...d });

describe('shirt rules', () => {
  it('makes a wing collar an evening shirt: French cuffs, long sleeves, no placket or pocket', () => {
    const d = shirt({ collar: 'wing', cuff: 'barrel1', sleeve: 'short', front: 'placket', pocket: 'one', collarFeel: 'soft' });
    expect(d).toMatchObject({ cuff: 'french', sleeve: 'long', front: 'plain', pocket: 'none', collarFeel: 'crisp' });
    expect(shirtBlockedReason(d, 'cuff', 'barrel2')).toMatch(/French cuffs/);
    expect(shirtBlockedReason(d, 'front', 'hidden')).toBeNull();
  });

  it('keeps a button-down collar soft, and a short sleeve free of a cuff monogram', () => {
    expect(shirt({ collar: 'buttondown', collarFeel: 'crisp' }).collarFeel).toBe('soft');
    expect(shirt({ sleeve: 'short', monoPlace: 'cuff' }).monoPlace).toBe('chest');
    expect(shirtBlockedReason(shirt({ sleeve: 'short' }), 'monoPlace', 'cuff')).toMatch(/no cuff/);
  });

  it('turns every combination of choices into a shirt that no rule blocks', () => {
    const groups = buildShirtSteps(EMPTY_SHIRT_OPTIONS).flatMap((s) => s.groups).filter((g) => ['collar', 'collarFeel', 'sleeve', 'cuff', 'front', 'pocket', 'monoPlace'].includes(g.key));
    const walk = (i: number, d: ShirtDesign): void => {
      if (i === groups.length) {
        const n = normaliseShirt(d);
        for (const g of groups) {
          expect(shirtBlockedReason(n, g.key, n[g.key]), `${JSON.stringify(n)} ${g.key}`).toBeNull();
        }
        return;
      }
      for (const c of groups[i].choices) walk(i + 1, { ...d, [groups[i].key]: c.id });
    };
    walk(0, DEFAULT_SHIRT);
  });
});

describe('shirt geometry', () => {
  const numbers = (path: string) => (path.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

  it('draws only finite numbers for every collar, cuff, front, back and hem', () => {
    for (const g of buildShirtSteps(EMPTY_SHIRT_OPTIONS).flatMap((s) => s.groups)) {
      for (const c of g.choices) {
        const geo = buildShirtGeometry(shirt({ [g.key]: c.id, monogram: 'NS' }));
        expect(JSON.stringify(geo), `${g.key}=${c.id}`).not.toMatch(/NaN|undefined|Infinity/);
        expect(numbers(geo.body).every((v) => v >= 0 && v <= 640)).toBe(true);
      }
    }
  });

  it('gives a short sleeve no cuff, and a hidden front only its collar button', () => {
    expect(buildShirtGeometry(shirt({ sleeve: 'short' })).cuff.band).toBe('');
    expect(buildShirtGeometry(shirt({ sleeve: 'long' })).cuff.band).not.toBe('');
    expect(buildShirtGeometry(shirt({ front: 'hidden' })).buttons).toHaveLength(1);
    expect(buildShirtGeometry(shirt({ front: 'placket' })).buttons.length).toBeGreaterThan(6);
    expect(buildShirtGeometry(shirt({ front: 'plain' })).placket).toBe('');
  });

  it('fastens each cuff as its style says: buttons, or a link for French cuffs', () => {
    expect(buildShirtGeometry(shirt({ cuff: 'barrel1' })).cuff.buttons).toHaveLength(1);
    expect(buildShirtGeometry(shirt({ cuff: 'barrel2' })).cuff.buttons).toHaveLength(2);
    const french = buildShirtGeometry(shirt({ cuff: 'french' })).cuff;
    expect(french.buttons).toHaveLength(0);
    expect(french.linkHoles).toHaveLength(1);
  });

  it('puts the monogram where it was asked for, and nowhere without one', () => {
    expect(buildShirtGeometry(shirt({})).monogram).toBeNull();
    const cuff = buildShirtGeometry(shirt({ monogram: 'NS', monoPlace: 'cuff' })).monogram;
    const chest = buildShirtGeometry(shirt({ monogram: 'NS', monoPlace: 'chest' })).monogram;
    const waist = buildShirtGeometry(shirt({ monogram: 'NS', monoPlace: 'waist' })).monogram;
    // the wearer's left is the viewer's right
    expect(cuff?.x).toBeGreaterThan(400);
    expect(chest?.x).toBeGreaterThan(300);
    expect(waist?.y).toBeGreaterThan(chest?.y ?? 0);
  });

  it('draws the pleats or darts that were chosen', () => {
    expect(buildShirtGeometry(shirt({ back: 'plain' })).back).toMatchObject({ pleats: '', darts: '' });
    expect(buildShirtGeometry(shirt({ back: 'box' })).back.pleats).not.toBe('');
    expect(buildShirtGeometry(shirt({ back: 'darts' })).back).toMatchObject({ pleats: '' });
    expect(buildShirtGeometry(shirt({ back: 'darts' })).back.darts).not.toBe('');
  });
});

describe('shirt pricing', () => {
  const OPTIONS: ShirtOptions = {
    source: 'live', brands: [],
    fabrics: [{ ...SAMPLE_SHIRT_OPTIONS.fabrics[0], id: 'f1', pricePerMetre: 33.33 }],
    buttons: [{ id: 'b1', label: 'Pearl', rim: '#ccc', pricePerSet: 12.5 }, { id: 'b2', label: 'Plain', rim: '#ccc', pricePerSet: 0 }],
    making: { makingPrice: 90, clothMetres: 2 },
  };
  const DESIGN = shirt({ fabric: 'f1', buttons: 'b1' });

  it('adds cloth, buttons and making for one shirt', () => {
    const q = priceShirt(DESIGN, OPTIONS);
    expect(q.lines.map((l) => l.label)).toEqual(['Cloth, 2 m', 'Buttons', 'Making']);
    expect(q.total).toBe(66.66 + 12.5 + 90);
  });

  it('multiplies every line for several shirts, exactly as the server does', () => {
    const q = priceShirt({ ...DESIGN, quantity: '3' }, OPTIONS);
    expect(q.lines.map((l) => l.label)).toEqual(['Cloth, 2 m x 3', 'Buttons x 3', 'Making x 3']);
    expect(q.lines.map((l) => l.amount)).toEqual([199.98, 37.5, 270]);
    expect(q.total).toBe(507.48);
  });

  it('includes threads and the monogram, and keeps free buttons on the bill at zero', () => {
    const base = priceShirt(DESIGN, OPTIONS).total;
    expect(priceShirt({ ...DESIGN, thread: '#a3242b', monogram: 'NS', contrast: 'yes', cuff: 'french' }, OPTIONS).total).toBe(base);
    expect(priceShirt({ ...DESIGN, buttons: 'b2' }, OPTIONS).lines.find((l) => l.label === 'Buttons')?.amount).toBe(0);
  });

  it('gives a total with the buttons left unchosen: matched to the cloth, no charge', () => {
    const q = priceShirt({ ...DESIGN, buttons: '' }, OPTIONS);
    expect(q.missing).toEqual([]);
    expect(q.total).toBe(66.66 + 90);
  });

  it('gives no total until the shop has set a shirt making price', () => {
    const q = priceShirt(DESIGN, { ...OPTIONS, making: null });
    expect(q.total).toBeNull();
    expect(q.missing).toContain('making price');
  });
});

describe('shirt catalogue and orders', () => {
  const fabric = (id: string, use: string | undefined, weave: string) => ({
    id, brandId: 'b1', brandName: 'Mill', name: id, bunchCode: null, collection: null, composition: '100% cotton', superGrade: null, yarnCount: '100/2', use,
    weightGsm: 110, weave, baseColour: '#7f9fcb', colourName: null, season: 'ALL_SEASON', pricePerMetre: 40, imageUrl: null, thumbUrl: null, description: null,
  });
  const button = (id: string, garment: string) => ({
    id, name: id, material: 'MOTHER_OF_PEARL', garment, baseColour: '#ffffff', rimColour: null, colourName: null, sizeLigne: 18, pricePerSet: 0, imageUrl: null, thumbUrl: null, description: null,
  });
  const CATALOGUE: PublicCatalogue = {
    currency: 'USD', brands: [{ id: 'b1', name: 'Mill', origin: null }], linings: [],
    fabrics: [fabric('suiting', 'SUITING', 'TWILL'), fabric('old', undefined, 'TWILL'), fabric('oxford', 'SHIRTING', 'OXFORD')],
    buttons: [button('jacket-button', 'SUIT'), button('shirt-button', 'SHIRT')],
    making: [
      { id: 'm1', garment: 'JACKET', construction: 'HALF_CANVAS', makingPrice: 200, clothMetres: 1.8, liningMetres: 1.5, description: null },
      { id: 'm2', garment: 'SHIRT', construction: 'STANDARD', makingPrice: 90, clothMetres: 2, liningMetres: 0, description: null },
    ],
  };

  it('offers shirtings and shirt buttons to the shirt, and keeps them out of the jacket', () => {
    const s = toShirtOptions(CATALOGUE);
    expect(s.fabrics.map((f) => f.id)).toEqual(['oxford']);
    expect(s.fabrics[0]).toMatchObject({ pattern: 'oxford', use: 'SHIRTING', patternName: 'Oxford' });
    expect(s.fabrics[0].spec).toContain('Yarn 100/2');
    expect(s.buttons.map((b) => b.id)).toEqual(['shirt-button']);
    expect(s.making).toEqual({ makingPrice: 90, clothMetres: 2 });
    const j = toDesignOptions(CATALOGUE);
    expect(j.fabrics.map((f) => f.id)).toEqual(['suiting', 'old']);
    expect(j.buttons.map((b) => b.id)).toEqual(['jacket-button']);
    expect(j.making).toHaveLength(1);
  });

  it('shows an empty shirt collection in production and samples only in development', () => {
    expect(toShirtOptions(null)).toBe(EMPTY_SHIRT_OPTIONS);
    expect(toShirtOptions({ ...CATALOGUE, fabrics: [fabric('suiting', 'SUITING', 'TWILL')] })).toBe(EMPTY_SHIRT_OPTIONS);
    expect(toShirtOptions(null, true)).toBe(SAMPLE_SHIRT_OPTIONS);
  });

  it('reads an ordered shirt back into a design, ignoring anything the studio does not know', () => {
    const item: OrderItem = {
      id: 'item-1',
      garment: 'SHIRT', title: 'Shirt', measurementMode: 'FITTING', measurementUnit: 'IN', measurements: [], priceLines: [], total: 0,
      options: ([['fabric', '00000000-0000-4000-8000-000000000001'], ['quantity', '3'], ['collar', 'cutaway'], ['cuff', 'french'], ['thread', '#A3242B'],
        ['monogram', 'text', 'N.S.'], ['monoPlace', 'waist'], ['front', '<script>'], ['lapel', 'peak']] as [string, string, string?][])
        .map(([key, value, label]) => ({ key, name: key, value, label: label ?? value, referenceId: null })),
    };
    const d = shirtFromOrder(item);
    expect(d).toMatchObject({ fabric: '00000000-0000-4000-8000-000000000001', quantity: '3', collar: 'cutaway', cuff: 'french', thread: '#a3242b', monogram: 'N.S.', monoPlace: 'waist' });
    expect(d.front).toBe(DEFAULT_SHIRT.front);
    expect(shirtFromOrder({ ...item, options: [{ key: 'quantity', name: 'q', value: '999', label: '', referenceId: null }] }).quantity).toBe('20');
  });
});
