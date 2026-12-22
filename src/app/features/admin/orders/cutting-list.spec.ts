import { describe, expect, it } from 'vitest';
import { hasSizeAllowance, splitOptions } from './cutting-list';

const opt = (key: string, label = key) => ({ key, name: key, value: 'v', label, referenceId: null });

describe('cutting list', () => {
  it('puts stock, metres and the customer\'s size first, in working order, and leaves the design', () => {
    const item = { options: [opt('fabric'), opt('clothCut'), opt('construction'), opt('lining'), opt('liningCut'), opt('buttons'), opt('lapel'), opt('height'), opt('weight')] };
    const { cutting, design } = splitOptions(item);
    expect(cutting.map((o) => o.key)).toEqual(['fabric', 'clothCut', 'lining', 'liningCut', 'buttons', 'height', 'weight']);
    expect(design.map((o) => o.key)).toEqual(['construction', 'lapel']);
  });

  it('copes with an order placed before metres were recorded', () => {
    const { cutting, design } = splitOptions({ options: [opt('fabric'), opt('lapel')] });
    expect(cutting.map((o) => o.key)).toEqual(['fabric']);
    expect(design.map((o) => o.key)).toEqual(['lapel']);
  });

  it('knows when the cloth includes extra for size', () => {
    expect(hasSizeAllowance({ options: [opt('clothCut', '2.5 m, including 0.25 m extra for size: chest 120 cm')] })).toBe(true);
    expect(hasSizeAllowance({ options: [opt('clothCut', '2.25 m')] })).toBe(false);
  });
});
