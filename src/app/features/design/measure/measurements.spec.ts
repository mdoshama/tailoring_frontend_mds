import { JACKET_MEASURES, MeasureDraft, bodyDone, bodyOf, convertEntered, enteredFromOrder, fromCm, heightCm, heightError, measureError, toCm, weightError, weightKg, nothingWrong } from './measurements';

const chest = JACKET_MEASURES.find((m) => m.code === 'chest')!;

describe('measurements', () => {
  it('turns inches into centimetres to one decimal', () => {
    expect(toCm('40', 'in')).toBe(101.6);
    expect(toCm('37.5', 'in')).toBe(95.3);
    expect(toCm('96,5', 'cm')).toBe(96.5);
  });

  it('refuses text that is not a plain number', () => {
    expect(toCm('', 'in')).toBeNull();
    expect(toCm('abc', 'in')).toBeNull();
    expect(toCm('-4', 'cm')).toBeNull();
    expect(toCm('1e3', 'cm')).toBeNull();
  });

  it('shows a stored length in quarter inches or tenths of a centimetre', () => {
    expect(fromCm(95.3, 'in')).toBe('37.5');
    expect(fromCm(101.6, 'in')).toBe('40');
    expect(fromCm(95.34, 'cm')).toBe('95.3');
  });

  it('survives a round trip between units', () => {
    for (const inches of ['36', '38.25', '40.5', '42.75']) {
      expect(fromCm(toCm(inches, 'in') as number, 'in')).toBe(String(Number(inches)));
    }
  });

  it('catches a value typed in the wrong unit', () => {
    expect(measureError(chest, '40', 'in')).toBeNull();
    // 40 cm is not a chest: almost certainly inches typed into the centimetre field.
    expect(measureError(chest, '40', 'cm')).toContain('between');
    expect(measureError(chest, '', 'cm')).toBeNull();
  });
});

describe('height and weight', () => {
  const draft = (unit: 'in' | 'cm', entered: Record<string, string>, mode: 'own' | 'fitting' = 'own'): MeasureDraft => ({ mode, unit, entered });

  it('reads height in inches or centimetres and weight in pounds or kilograms', () => {
    expect(heightCm(draft('in', { height: '70' }))).toBe(177.8);
    expect(heightCm(draft('cm', { height: '178' }))).toBe(178);
    expect(weightKg(draft('in', { weight: '180' }))).toBe(81.6);
    expect(weightKg(draft('cm', { weight: '82.5' }))).toBe(82.5);
  });

  it('refuses figures that are not a person', () => {
    expect(heightCm(draft('cm', { height: '17' }))).toBeNull();
    expect(heightError(draft('cm', { height: '17' }))).toContain('centimetres');
    expect(weightKg(draft('cm', { weight: '900' }))).toBeNull();
    expect(weightError(draft('in', { weight: 'abc' }))).toContain('pounds');
    expect(heightError(draft('cm', {}))).toBeNull();
  });

  it('needs both with own measurements, neither at a fitting', () => {
    expect(bodyDone(draft('cm', {}))).toBe(false);
    expect(bodyDone(draft('cm', { height: '178', weight: '80' }))).toBe(true);
    expect(bodyDone(draft('cm', {}, 'fitting'))).toBe(true);
    expect(bodyDone(draft('cm', { height: '9' }, 'fitting'))).toBe(false);
  });

  it('converts everything when the unit changes', () => {
    const cm = convertEntered(draft('in', { height: '70', weight: '180', chest: '40' }), 'cm');
    expect(cm).toEqual({ height: '178', weight: '81.6', chest: '101.6' });
    expect(convertEntered({ mode: 'own', unit: 'cm', entered: cm }, 'in')).toEqual({ height: '70', weight: '180', chest: '40' });
  });

  it('only counts girths the shop asks for, typed by the customer themselves', () => {
    const defs = JACKET_MEASURES;
    const own = draft('cm', { height: '180', weight: '95', chest: '120', waist: '300', seat: '130' });
    expect(bodyOf(own, defs)).toEqual({ heightCm: 180, weightKg: 95, chestCm: 120, waistCm: null, hipCm: null, trouserWaistCm: null, seatCm: null });
    expect(bodyOf({ ...own, mode: 'fitting' }, defs).chestCm).toBeNull();
  });

  it('reopens a placed order with its height and weight', () => {
    const item = { measurements: [{ code: 'chest', valueCm: 101.6 }], options: [{ key: 'height', value: '177.8' }, { key: 'weight', value: '81.6' }] };
    expect(enteredFromOrder(item, 'in')).toEqual({ chest: '40', height: '70', weight: '180' });
    expect(enteredFromOrder(item, 'cm')).toEqual({ chest: '101.6', height: '177.8', weight: '81.6' });
  });

  it('lets a garment wait with empty boxes, but not with a wrong one', () => {
    const none: MeasureDraft = { mode: 'own', unit: 'cm', entered: {} };
    expect(nothingWrong(none, JACKET_MEASURES)).toBe(true);
    expect(nothingWrong({ ...none, entered: { height: '178', chest: '102' } }, JACKET_MEASURES)).toBe(true);
    expect(nothingWrong({ ...none, entered: { height: '9' } }, JACKET_MEASURES)).toBe(false);
    expect(nothingWrong({ ...none, entered: { chest: '2' } }, JACKET_MEASURES)).toBe(false);
  });
});
