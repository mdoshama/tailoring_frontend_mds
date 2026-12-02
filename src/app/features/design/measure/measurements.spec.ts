import { JACKET_MEASURES, fromCm, measureError, toCm } from './measurements';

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
