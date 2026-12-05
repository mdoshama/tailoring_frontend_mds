import { buildGeometry } from './jacket-geometry';
import { DEFAULT_DESIGN, PRESETS } from './jacket-options';
import { blockedReason, normalise } from './jacket-rules';

describe('buildGeometry', () => {
  it('produces valid paths for every house look', () => {
    for (const preset of PRESETS) {
      const geo = buildGeometry({ ...DEFAULT_DESIGN, ...preset.design });
      const text = JSON.stringify(geo);
      expect(text, preset.name).not.toMatch(/NaN|undefined|Infinity/);
      expect(geo.top.startsWith('M'), preset.name).toBe(true);
    }
  });

  it('places the fastening button at the lapel break', () => {
    const sb2 = buildGeometry(DEFAULT_DESIGN);
    expect(sb2.buttons[0].y - sb2.breakY).toBe(16);
    const db = buildGeometry({ ...DEFAULT_DESIGN, closure: 'db6', lapel: 'peak' });
    expect(db.buttons.filter((b) => b.r > 5).length).toBe(6);
  });

  it('keeps double-breasted hip pockets clear of the overlapping front edge and the buttons', () => {
    const db = buildGeometry({ ...DEFAULT_DESIGN, closure: 'db6', lapel: 'peak', ticket: 'yes' });
    const frontEdge = 252; // where the top panel ends on the viewer's left
    const starts = db.hip.map((p) => Number(/^M([\d.]+),/.exec(p.flap)?.[1]));
    expect(starts[0] + 88).toBeLessThan(frontEdge);
    const buttons = db.buttons.filter((b) => b.r > 5);
    expect(starts[1]).toBeGreaterThan(Math.max(...buttons.map((b) => b.x + b.r)));
  });

  it('lays the inside out as a back and two fronts that do not overlap', () => {
    const inside = buildGeometry(DEFAULT_DESIGN).inside;
    const xs = (path: string) => [...path.matchAll(/(-?[\d.]+),-?[\d.]+/g)].map((m) => Number(m[1]));
    expect(Math.max(...xs(inside.front))).toBeLessThanOrEqual(Math.min(...xs(inside.back)));
    expect(inside.monogram.x - inside.monogram.width / 2).toBeGreaterThan(Math.min(...xs(inside.front)));
  });

  it('cuts keyhole buttonholes and a vent on surgeon cuffs, with every button fastened in line', () => {
    const surgeon = buildGeometry({ ...DEFAULT_DESIGN, cuff: 'working', sleeveButtons: '4' });
    const standard = buildGeometry({ ...DEFAULT_DESIGN, cuff: 'standard', sleeveButtons: '4' });
    expect(surgeon.cuffVent).not.toBe('');
    expect(surgeon.keyholes).toHaveLength(8);
    for (const h of surgeon.keyholes) {
      expect(surgeon.buttons.some((b) => b.x === h.x && b.y === h.y)).toBe(true);
    }
    expect(standard.cuffVent + standard.side.cuffVent).toBe('');
  });

  it('keeps the contrast stitching off a standard cuff, which has no buttonholes', () => {
    expect(normalise({ ...DEFAULT_DESIGN, cuff: 'standard', cuffStitch: 'yes' }).cuffStitch).toBe('no');
    expect(normalise({ ...DEFAULT_DESIGN, cuff: 'sham', cuffStitch: 'yes' }).cuffStitch).toBe('yes');
    expect(blockedReason({ ...DEFAULT_DESIGN, cuff: 'standard' }, 'cuffStitch', 'yes')).toMatch(/no buttonholes/);
  });

  it('gives the inside one buttonhole for each front button that fastens', () => {
    const holes = (closure: string) => buildGeometry({ ...DEFAULT_DESIGN, closure, lapel: 'peak' }).inside;
    expect(holes('sb1').buttonholes).toHaveLength(1);
    expect(holes('sb2').buttonholes).toHaveLength(2);
    expect(holes('sb3').buttonholes).toHaveLength(3);
    // double-breasted: the top row is for show; an inside button holds the under front
    expect(holes('db6').buttonholes).toHaveLength(2);
    expect(holes('db6').jigger).not.toBeNull();
    expect(holes('sb2').jigger).toBeNull();
  });

  it('leaves the buttonhole off a shawl lapel', () => {
    expect(buildGeometry({ ...DEFAULT_DESIGN, lapel: 'shawl' }).lapelHole).toBe('');
    expect(buildGeometry({ ...DEFAULT_DESIGN, lapel: 'notch' }).lapelHole).not.toBe('');
    expect(buildGeometry({ ...DEFAULT_DESIGN, lapel: 'peak' }).lapelHole).not.toBe('');
  });

  it('puts the monogram on the cloth band, between its top edge and the inside pocket', () => {
    const inside = buildGeometry(DEFAULT_DESIGN).inside;
    const pocketTop = Number(/^M[\d.]+,([\d.]+)/.exec(inside.breastPocket)?.[1]);
    expect(inside.monogram.y).toBeLessThan(pocketTop);
    expect(inside.monogram.y - inside.monogram.size).toBeGreaterThan(245);
    expect(inside.monogram.size).toBeGreaterThan(12);
  });
});
