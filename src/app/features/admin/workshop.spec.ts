import { nextStage, progressOf, workersOf } from './workshop';

describe('workshop', () => {
  it('moves a garment on one stage at a time and stops at done', () => {
    expect(nextStage(undefined)).toBe('CUTTING');
    expect(nextStage('CUTTING')).toBe('STITCHING');
    expect(nextStage('FINISHING')).toBe('DONE');
    expect(nextStage('DONE')).toBeNull();
  });

  it('says how much of an order is done', () => {
    expect(progressOf({ garments: 3, done: 1, unassigned: 0, workerIds: [] })).toEqual({ text: '1 of 3 done', percent: 33 });
    expect(progressOf({ garments: 0, done: 0, unassigned: 0, workerIds: [] })).toBeNull();
    expect(progressOf(undefined)).toBeNull();
  });

  it('names the workers of a split order', () => {
    const names = new Map([['a', 'Hasnain'], ['b', 'Ritu']]);
    expect(workersOf({ garments: 3, done: 0, unassigned: 1, workerIds: ['a', 'b'] }, names)).toBe('Hasnain, Ritu');
    expect(workersOf({ garments: 1, done: 0, unassigned: 0, workerIds: ['gone'] }, names)).toBe('Former worker');
  });
});
