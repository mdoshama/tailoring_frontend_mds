import { describe, expect, it } from 'vitest';
import { fileProblem, fromFileName, inBatches } from './bulk-rows';

describe('adding many from photos', () => {
  it('reads a name and a book number from the file name', () => {
    expect(fromFileName('VBC_4521 navy twill.JPG')).toEqual({ name: 'VBC 4521 navy twill', code: '4521' });
    expect(fromFileName('H&S-98123.jpeg')).toEqual({ name: 'H&S-98123', code: 'H&S-98123' });
    expect(fromFileName('  grey   flannel.png')).toEqual({ name: 'grey flannel', code: '' });
    expect(fromFileName('x'.repeat(200) + '.jpg').name.length).toBe(120);
  });

  it('turns away files that are not photos or are too large', () => {
    expect(fileProblem({ type: 'image/jpeg', size: 1000 })).toBe('');
    expect(fileProblem({ type: 'application/pdf', size: 1000 })).toContain('JPEG');
    expect(fileProblem({ type: 'image/png', size: 9 * 1024 * 1024 })).toContain('8 MB');
  });

  it('works through every item, a few at a time', async () => {
    let running = 0, most = 0;
    const seen: number[] = [];
    await inBatches([1, 2, 3, 4, 5, 6, 7], 3, async (n) => {
      most = Math.max(most, ++running);
      await new Promise((r) => setTimeout(r, 1));
      seen.push(n);
      running--;
    });
    expect(seen.sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(most).toBe(3);
  });
});
