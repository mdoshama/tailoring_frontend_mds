import { OrderItem } from '../../../core/api/order.service';
import { DEFAULT_DESIGN, buildSteps } from '../jacket-designer/jacket-options';
import { toDesignOptions } from '../jacket-designer/catalogue-adapter';
import { SUIT_MEASURES, THREE_PIECE_MEASURES, WAISTCOAT_MEASURES } from '../measure/measurements';
import { DEFAULT_PARTS, OUTFITS, PART_STEPS, outfitSteps, partBlocked, partOptions, partShown, partSummary, partsFromOrder, sanitiseParts, trousersOf, waistcoatOf, withPart } from './suit-parts';

const jacketSteps = buildSteps(toDesignOptions(null));
const ids = (outfit: 'JACKET' | 'SUIT' | 'THREE_PIECE') => outfitSteps(jacketSteps, outfit).map((s) => s.id);

describe('a suit in the jacket studio', () => {
  it('leaves the jacket studio as it was', () => {
    expect(outfitSteps(jacketSteps, 'JACKET')).toBe(jacketSteps);
  });

  it('adds the trousers before the measurements, and the waistcoat for a three-piece', () => {
    const suit = ids('SUIT');
    expect(suit.slice(suit.indexOf('lining') + 1)).toEqual(['trousers', 'trouserDetails', 'measurements', 'summary']);
    const three = ids('THREE_PIECE');
    expect(three.slice(three.indexOf('lining') + 1)).toEqual(['trousers', 'trouserDetails', 'waistcoat', 'measurements', 'summary']);
  });

  it('offers every trouser choice except cloth, buttons, thread, lining and quantity, which are the suit\'s', () => {
    const keys = [...PART_STEPS['trousers'].groups, ...PART_STEPS['trouserDetails'].groups].map((g) => g.key);
    expect(keys).toEqual(['fit', 'rise', 'pleats', 'pleatDir', 'hem', 'fly', 'waist', 'closure', 'braces', 'frontPocket', 'backPocket', 'backPocketStyle', 'coin']);
    expect(PART_STEPS['waistcoat'].groups.map((g) => g.key)).toEqual(['closure', 'bottom', 'lapel', 'pockets', 'back']);
  });

  it('keeps each piece to its own rules', () => {
    expect(partBlocked(DEFAULT_PARTS, 'trouser', 'frontPocket', 'frog')).toBeNull();
    const pleated = withPart(DEFAULT_PARTS, 'trouser', 'pleats', 'one');
    expect(partBlocked(pleated, 'trouser', 'frontPocket', 'frog')).toContain('flat front');
    expect(withPart(DEFAULT_PARTS, 'waistcoat', 'closure', 'db6').waistcoat.bottom).toBe('straight');
    expect(withPart(DEFAULT_PARTS, 'trouser', 'fit', 'wide').waistcoat).toBe(DEFAULT_PARTS.waistcoat);
  });

  it('shows a pleat\'s direction only when there is a pleat', () => {
    const dir = PART_STEPS['trousers'].groups.find((g) => g.key === 'pleatDir')!;
    expect(partShown(DEFAULT_PARTS, 'trouser', dir)).toBe(false);
    expect(partShown(withPart(DEFAULT_PARTS, 'trouser', 'pleats', 'two'), 'trouser', dir)).toBe(true);
  });

  it('draws every piece in the suit\'s cloth, buttons, thread and lining', () => {
    const jacket = { ...DEFAULT_DESIGN, fabric: 'cloth-1', buttons: 'horn-1', thread: '#112233', lining: 'silk-1' };
    expect(trousersOf(DEFAULT_PARTS, jacket)).toMatchObject({ fabric: 'cloth-1', buttons: 'horn-1', thread: '#112233' });
    expect(waistcoatOf(DEFAULT_PARTS, jacket)).toMatchObject({ fabric: 'cloth-1', buttons: 'horn-1', thread: '#112233', lining: 'silk-1' });
  });

  it('stores the other pieces beside the jacket under their own names, and reads them back', () => {
    const parts = withPart(withPart(DEFAULT_PARTS, 'trouser', 'hem', 'turnup4'), 'waistcoat', 'lapel', 'shawl');
    const suit = partOptions(parts, 'SUIT');
    expect(suit.every((o) => o.key.startsWith('trouser') && /^[A-Za-z][A-Za-z0-9]*$/.test(o.key) && /^[A-Za-z0-9_-]+$/.test(o.value) && o.name.length <= 60)).toBe(true);
    expect(suit.find((o) => o.key === 'trouserHem')).toEqual({ key: 'trouserHem', name: 'Trousers: Hem', value: 'turnup4', label: 'Turn-ups, 4 cm' });
    expect(suit.find((o) => o.key === 'trouserPleatDir')).toBeUndefined();
    const three = partOptions(parts, 'THREE_PIECE');
    expect(three.find((o) => o.key === 'waistcoatLapel')?.label).toBe('Shawl');
    expect(partOptions(parts, 'JACKET')).toEqual([]);

    const item = { options: [{ key: 'lapel', value: 'peak' }, ...three] } as unknown as OrderItem;
    expect(partsFromOrder(item)).toEqual(parts);
  });

  it('keeps only known choices from a saved draft', () => {
    expect(sanitiseParts(null)).toEqual(DEFAULT_PARTS);
    expect(sanitiseParts({ trouser: { fit: 'wide', hem: 'ragged' }, waistcoat: 'nonsense' })).toEqual({ ...DEFAULT_PARTS, trouser: { ...DEFAULT_PARTS.trouser, fit: 'wide' } });
  });

  it('says each piece in one line for the review', () => {
    expect(partSummary(DEFAULT_PARTS, 'trouser')).toBe('Tapered, mid rise, flat front, belt loops, plain closure, slanted pockets, two back, plain, zip fly');
    expect(partSummary(DEFAULT_PARTS, 'waistcoat')).toBe('Five buttons, points bottom, no lapels, two pockets, lining back');
  });

  it('measures a suit as a jacket and trousers, asking for the hip once', () => {
    const codes = SUIT_MEASURES.map((m) => m.code);
    expect(codes).toContain('hip');
    expect(codes).not.toContain('seat');
    expect(new Set(codes).size).toBe(codes.length);
    expect(new Set(SUIT_MEASURES.map((m) => m.name)).size).toBe(SUIT_MEASURES.length);
    expect(THREE_PIECE_MEASURES.map((m) => m.code)).toEqual([...codes, 'waistcoat_length']);
    expect(WAISTCOAT_MEASURES.map((m) => m.code)).toEqual(['waistcoat_length', 'chest', 'waist', 'hip', 'shoulder', 'half_back', 'neck']);
    expect(OUTFITS.THREE_PIECE.measures).toBe(THREE_PIECE_MEASURES);
  });
});

describe('a suit\'s price', () => {
  it('uses the shop\'s making prices for the suit, not the jacket\'s', () => {
    const catalogue = {
      currency: 'USD', brands: [{ id: 'b', name: 'Mill' }], linings: [], buttons: [], trims: [], measurements: [],
      fabrics: [{ id: 'wool', name: 'Wool', brandId: 'b', brandName: 'Mill', bunchCode: null, composition: '100% wool', superGrade: null, yarnCount: null, use: 'SUITING',
        weightGsm: 280, weave: 'TWILL', baseColour: '#223344', accentColour: null, season: 'ALL', pricePerMetre: 100, description: null, imageUrl: null, thumbUrl: null }],
      making: [
        { garment: 'JACKET', construction: 'HALF_CANVAS', makingPrice: 600, clothMetres: 2, liningMetres: 1.2 },
        { garment: 'SUIT', construction: 'HALF_CANVAS', makingPrice: 800, clothMetres: 3.5, liningMetres: 1.2 },
        { garment: 'THREE_PIECE', construction: 'FULL_CANVAS', makingPrice: 1200, clothMetres: 4.3, liningMetres: 1.8 },
      ],
    } as unknown as Parameters<typeof toDesignOptions>[0];
    expect(toDesignOptions(catalogue).making).toEqual([{ construction: 'half', makingPrice: 600, clothMetres: 2, liningMetres: 1.2 }]);
    expect(toDesignOptions(catalogue, false, 'SUIT').making).toEqual([{ construction: 'half', makingPrice: 800, clothMetres: 3.5, liningMetres: 1.2 }]);
    expect(toDesignOptions(catalogue, false, 'THREE_PIECE').making).toEqual([{ construction: 'full', makingPrice: 1200, clothMetres: 4.3, liningMetres: 1.8 }]);
  });
});
