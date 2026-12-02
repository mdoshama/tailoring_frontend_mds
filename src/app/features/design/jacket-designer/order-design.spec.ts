import { describe, expect, it } from 'vitest';
import { OrderItem } from '../../../core/api/order.service';
import { DEFAULT_DESIGN } from './jacket-options';
import { designFromOrder } from './order-design';

const item = (options: [string, string, string?][]): OrderItem => ({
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

  it('ignores anything the studio does not know', () => {
    const d = designFromOrder(item([['lapel', '<script>'], ['fabric', 'javascript:alert(1)'], ['nonsense', 'x']]));
    expect(d.lapel).toBe(DEFAULT_DESIGN.lapel);
    expect(d.fabric).toBe(DEFAULT_DESIGN.fabric);
  });
});
