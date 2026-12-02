import { buildGeometry } from './jacket-geometry';
import { blockedReason, normalise } from './jacket-rules';
import { DEFAULT_DESIGN, JacketDesign, PRESETS, SAMPLE_OPTIONS, buildSteps } from './jacket-options';

/** Every structural choice the designer offers, read from the steps themselves. */
const STRUCTURAL = buildSteps(SAMPLE_OPTIONS)
  .flatMap((s) => s.groups)
  .filter((g) => !['buttons', 'thread', 'lining', 'monoThread', 'monoFont'].includes(g.key));
/**
 * Construction is inside the jacket and never changes the drawing (tested below), so it is left out here.
 * So are the on/off decorative stitches: they add thread on top of a shape and never change or block it.
 */
// So is the piping, which is only a colour, and the cuff, which only changes the sleeve buttonholes
// (its own tests are in jacket-geometry.spec.ts). Leaving them out keeps this exhaustive run quick.
const SHAPE = STRUCTURAL.filter((g) => !['construction', 'piping', 'cuff'].includes(g.key) && !g.toggle);

function* combinations(i = 0, d: JacketDesign = { ...DEFAULT_DESIGN, fabric: 'navy-twill' }): Generator<JacketDesign> {
  if (i === SHAPE.length) {
    yield d;
    return;
  }
  for (const c of SHAPE[i].choices) {
    yield* combinations(i + 1, { ...d, [SHAPE[i].key]: c.id });
  }
}

describe('jacket configuration engine', () => {
  it('covers every structural option', () => {
    const keys = STRUCTURAL.map((g) => g.key);
    for (const k of ['house', 'closure', 'length', 'construction', 'lapel', 'lapelWidth', 'gorge', 'pocket', 'pocketSlant', 'ticket', 'breast', 'cuff', 'sleeveButtons', 'vents'] as const) {
      expect(keys).toContain(k);
    }
  });

  it('turns every combination into a valid, consistent jacket', { timeout: 120_000 }, () => {
    let count = 0;
    const seen = new Set<string>();
    for (const raw of combinations()) {
      const d = normalise(raw);
      count++;
      // Normalising twice changes nothing.
      expect(normalise(d)).toEqual(d);
      // Nothing blocked survives normalising.
      for (const g of STRUCTURAL) {
        expect(blockedReason(d, g.key, d[g.key]), `${g.key}=${d[g.key]}`).toBeNull();
      }
      const key = JSON.stringify(d);
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      const geo = buildGeometry(d);
      const text = JSON.stringify(geo);
      expect(text).not.toMatch(/NaN|undefined|Infinity/);
      // Front buttons sit on the jacket body above the hem; single-breasted buttons all fasten below the
      // lapel break, while a 6×2 double-breasted carries its top pair just above it.
      const front = geo.buttons.filter((m) => m.r > 5);
      expect(front.length).toBe(d.closure === 'db6' ? 6 : d.closure === 'sb1' ? 1 : d.closure === 'sb2' ? 2 : 3);
      for (const b of front) {
        expect(b.y).toBeGreaterThan(d.closure === 'db6' ? geo.breakY - 70 : geo.breakY);
        expect(b.y).toBeLessThan(geo.hem - 40);
        expect(b.x).toBeGreaterThan(240);
        expect(b.x).toBeLessThan(360);
      }
      // Cuff buttons match the chosen count, on both sleeves.
      expect(geo.buttons.filter((m) => m.r < 5).length).toBe(Number(d.sleeveButtons) * 2);
      // A ticket pocket appears only when chosen and possible.
      expect(geo.hip[0].ticket !== '').toBe(d.ticket === 'yes');
    }
    // 4 cuts × 4 fastenings × 3 lengths × 3 lapels × 3 widths × 2 gorges
    // × 3 pockets × 2 angles × 2 tickets × 3 breast pockets × 2 counts × 3 vents.
    expect(count).toBe(4 * 4 * 3 * 3 * 3 * 2 * 3 * 2 * 2 * 3 * 2 * 3);
    expect(seen.size).toBeGreaterThan(40000);
  });

  it('explains why a choice is blocked', () => {
    const db = { ...DEFAULT_DESIGN, closure: 'db6' };
    expect(blockedReason(db, 'lapel', 'notch')).toMatch(/peak or shawl/);
    expect(blockedReason(db, 'lapel', 'peak')).toBeNull();
    const patch = { ...DEFAULT_DESIGN, pocket: 'patch' };
    expect(blockedReason(patch, 'ticket', 'yes')).not.toBeNull();
    expect(blockedReason(patch, 'pocketSlant', 'slanted')).not.toBeNull();
  });

  it('moves an impossible choice to the nearest valid one', () => {
    expect(normalise({ ...DEFAULT_DESIGN, closure: 'db6', lapel: 'notch' }).lapel).toBe('peak');
    const p = normalise({ ...DEFAULT_DESIGN, ticket: 'yes', pocketSlant: 'slanted', pocket: 'patch' });
    expect([p.ticket, p.pocketSlant]).toEqual(['no', 'straight']);
    expect(normalise({ ...DEFAULT_DESIGN, lapel: 'shawl', gorge: 'high' }).gorge).toBe('classic');
  });

  it('keeps the construction out of the drawing: canvas is inside the jacket', () => {
    for (const p of PRESETS) {
      const base = { ...DEFAULT_DESIGN, ...p.design };
      const shapes = ['full', 'half', 'fused'].map((construction) => JSON.stringify(buildGeometry({ ...base, construction })));
      expect(new Set(shapes).size, p.name).toBe(1);
    }
  });
});
