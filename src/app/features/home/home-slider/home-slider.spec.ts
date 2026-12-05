import { describe, expect, it } from 'vitest';
import { toBlocks } from '../home';
import { wrap } from './home-slider';

const sec = (id: string, layout: 'HERO' | 'FULL' | 'SPLIT' | 'TILE' | 'SLIDE', photo = true) => ({
  id, layout, eyebrow: null, title: id, body: null, buttons: [], light: false,
  image: photo ? { url: `/api/v1/public/media/${id}`, alt: '', width: 2400, height: 1350 } : null,
});

describe('the sliding banner', () => {
  it('goes round at either end', () => {
    expect(wrap(0, 1, 3)).toBe(1);
    expect(wrap(2, 1, 3)).toBe(0);
    expect(wrap(0, -1, 3)).toBe(2);
    expect(wrap(0, 1, 0)).toBe(0);
  });

  it('gathers neighbouring slides into one banner and leaves out a slide with no photo', () => {
    const blocks = toBlocks([sec('a', 'SLIDE'), sec('b', 'SLIDE'), sec('c', 'SLIDE', false), sec('t1', 'TILE'), sec('t2', 'TILE'), sec('d', 'SLIDE')]);
    expect(blocks.map((b) => b.kind)).toEqual(['slides', 'tiles', 'slides']);
    expect(blocks[0].kind === 'slides' && blocks[0].sections.map((s) => s.id)).toEqual(['a', 'b']);
  });
});
