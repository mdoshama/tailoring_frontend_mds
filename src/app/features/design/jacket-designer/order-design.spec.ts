import { describe, expect, it } from 'vitest';
import { OrderItem } from '../../../core/api/order.service';
import { DEFAULT_DESIGN } from './jacket-options';
import { designFromOrder } from './order-design';

const item = (options: [string, string, string?][]): OrderItem => ({
  id: 'item-1',
  garment: 'JACKET', title: 'Jacket', measurementMode: 'FITTING', measurementUnit: 'IN', measurements: [], priceLines: [], total: 0,
  options: options.map(([key, value, label]) => ({ key, name: key, value, label: label ?? value, referenceId: null })),
});

describe('designFromOrder', () => {
  it('reads the stored choices back into a design', () => {
    const d = designFromOrder(item([['fabric', '00000000-0000-4000-8000-000000000001'], ['construction', 'FULL_CANVAS'], ['lapel', 'peak'], ['monogram', 'A.M.', 'A.M.']]));
    expect(d.fabric).toBe('00000000-0000-4000-8000-000000000001');
    expect(d.construction).toBe('full');
    expect(d.lapel).toBe('peak');
    expect(d.monogram).toBe('A.M.');
  });

  it('keeps a thread of any colour, and falls back when it is not a colour', () => {
    const d = designFromOrder(item([['thread', '#8A2433'], ['monoThread', '#0f0f0f'], ['piping', '#5B2A6E']]));
    expect(d.thread).toBe('#8a2433');
    expect(d.monoThread).toBe('#0f0f0f');
    expect(d.piping).toBe('#5b2a6e');
    // An old order stored a piping from the shop's list: it now matches the lining.
    expect(designFromOrder(item([['piping', '00000000-0000-4000-8000-000000000002']])).piping).toBe('match');
    const bad = designFromOrder(item([['thread', 'red;}</style>'], ['monoThread', 'url(x)']]));
    expect(bad.thread).toBe(DEFAULT_DESIGN.thread);
    expect(bad.monoThread).toBe(DEFAULT_DESIGN.monoThread);
    expect(designFromOrder(item([['thread', 'tonal']])).thread).toBe('tonal');
  });

  it('ignores anything the studio does not know', () => {
    const d = designFromOrder(item([['lapel', '<script>'], ['fabric', 'javascript:alert(1)'], ['nonsense', 'x']]));
    expect(d.lapel).toBe(DEFAULT_DESIGN.lapel);
    expect(d.fabric).toBe(DEFAULT_DESIGN.fabric);
  });
});
