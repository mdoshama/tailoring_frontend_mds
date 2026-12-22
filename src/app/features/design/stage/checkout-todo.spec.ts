import { describe, expect, it } from 'vitest';
import { checkoutTodos, TodoState } from './checkout-todo';

const READY: TodoState = { loading: false, failed: false, source: 'live', stillToChoose: [], unavailable: [], missing: [] };
const CLOTH = { key: 'fabric', label: 'cloth', step: 'fabric' };
const LINING = { key: 'lining', label: 'lining', step: 'lining' };

describe('checkoutTodos', () => {
  it('is empty when nothing stands in the way', () => {
    expect(checkoutTodos(READY)).toEqual([]);
  });

  it('asks for each thing not chosen, with the step that chooses it', () => {
    const todos = checkoutTodos({ ...READY, stillToChoose: [CLOTH, LINING], missing: ['cloth price', 'lining price'] });
    expect(todos).toEqual([
      { text: 'Choose your cloth.', action: 'Choose cloth', step: 'fabric' },
      { text: 'Choose your lining.', action: 'Choose lining', step: 'lining' },
    ]);
  });

  it('says when a chosen cloth has gone', () => {
    expect(checkoutTodos({ ...READY, unavailable: [CLOTH], missing: ['cloth price'] })).toEqual([
      { text: 'The cloth you chose is no longer available.', action: 'Choose cloth', step: 'fabric' },
    ]);
  });

  it('says which price the shop has not set, apart from things still to choose', () => {
    const todos = checkoutTodos({ ...READY, stillToChoose: [LINING], missing: ['making price', 'lining price'] });
    expect(todos).toHaveLength(2);
    expect(todos[1]).toEqual({ text: 'The shop has not set a price for making yet, so this design cannot be ordered online for now.' });
    expect(checkoutTodos({ ...READY, missing: ['making price', 'cloth price', 'button price'] })[0].text).toContain('making, this cloth and these buttons');
  });

  it('offers to try again when the shop cannot be reached, and nothing else', () => {
    for (const s of [{ ...READY, failed: true, stillToChoose: [CLOTH] }, { ...READY, source: 'sample' as const }]) {
      const todos = checkoutTodos(s);
      expect(todos).toHaveLength(1);
      expect(todos[0].retry).toBe(true);
    }
  });

  it('waits while the stock loads, and says so when the shop is empty', () => {
    expect(checkoutTodos({ ...READY, loading: true, failed: true })[0].action).toBeUndefined();
    expect(checkoutTodos({ ...READY, source: 'empty' })[0].text).toContain('no cloths');
  });
});
