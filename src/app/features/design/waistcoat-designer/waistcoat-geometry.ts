import { Crease, Dot, Hole, Panel, Piece, ViewGeo, mirrorPath, num as n, pt as p } from '../stage/garment-parts';
import { WaistcoatDesign, WaistcoatView } from './waistcoat-options';

/**
 * Waistcoat pattern geometry: each view described as parts (see stage/garment-parts.ts), on the proportions of a
 * waistcoat on a form. Paths for the viewer's left are mirrored for the right. Like a jacket, a man's waistcoat
 * buttons left over right, so the wearer's left front (the viewer's right) lies on top.
 */
/** Where the shoulder meets the neck, the end of the shoulder, the underarm, the waist and the hem at the side seam. */
const NECK = { x: 262, y: 92 }, SHOULDER = { x: 226, y: 104 }, ARM = { x: 204, y: 232 }, WAIST = { x: 211, y: 330 }, SIDE = { x: 209, y: 394 };
/** The front edge of the top front lies this far past the centre line. */
const LAP = 9;

interface Front {
  /** Where the two fronts cross, at the top button. */
  cross: number;
  rows: number[];
}

function frontOf(d: WaistcoatDesign): Front {
  if (d.closure === 'db6') {
    return { cross: 196, rows: [284, 322, 360] };
  }
  const count = d.closure === 'sb6' ? 6 : 5;
  const first = d.closure === 'sb6' ? 226 : 246, last = 382;
  return { cross: first - 14, rows: Array.from({ length: count }, (_, i) => first + ((last - first) * i) / (count - 1)) };
}

export function buildWaistcoatGeometry(d: WaistcoatDesign, view: WaistcoatView): ViewGeo {
  return view === 'back' ? back(d) : front(d);
}

/** Shoulder, armhole and side seam of the viewer's left front or back, from the neck point to the hem. */
const sideLine = `L${p(SHOULDER.x, SHOULDER.y)} C${p(SHOULDER.x + 10, 150)} ${p(ARM.x + 14, 200)} ${p(ARM.x, ARM.y)} C${p(ARM.x + 2, 270)} ${p(WAIST.x, 300)} ${p(WAIST.x, WAIST.y)} C${p(WAIST.x, 356)} ${p(SIDE.x, 376)} ${p(SIDE.x, SIDE.y)} `;

function front(d: WaistcoatDesign): ViewGeo {
  const f = frontOf(d);
  const db = d.closure === 'db6';
  const straight = d.bottom === 'straight';
  // A double-breasted front wraps well past the centre; its edge then falls straight to the hem.
  const lap = db ? 36 : LAP;
  const turn = db ? 268 : f.cross + ((f.cross - NECK.y) * lap) / (300 - NECK.x);
  /** The hem of one front, from the side seam to its front edge at `edge`. */
  const hem = (edge: number) => straight
    ? `Q${p(250, 408)} ${p(edge, 406)} `
    : `C${p(SIDE.x + 20, 404)} ${p(262, 424)} ${p(edge - 22, 432)} L${p(edge, 398)} `;
  // The under front (viewer's left): its edge is hidden below the crossing, so it is simply closed down the centre.
  const under = `M${p(NECK.x, NECK.y)} ${sideLine}${hem(300 + lap)}L${p(300 + lap, turn)} Z`;
  // The top front (viewer's right), drawn as the left one mirrored, so its edge lies at 300 - lap.
  const top = mirrorPath(under);

  const folds = (m: boolean): Crease[] => {
    const x = (v: number) => (m ? 600 - v : v), a = (v: number) => (m ? Math.PI - v : v);
    return [
      { x: x(250), y: 250, angle: Math.PI / 2, length: 90, width: 46, amp: 3.5 },
      { x: x(232), y: 318, angle: a(0.5), length: 44, width: 14, amp: 1.4 },
    ];
  };

  // Welt pockets, rising a little towards the side seam.
  const pieces: Piece[] = [];
  const welt = (x: number, y: number, w: number): string => `M${p(x - w / 2, y - 2)} L${p(x + w / 2, y + 2)} L${p(x + w / 2, y + 9)} L${p(x - w / 2, y + 5)} Z`;
  const welts: string[] = [];
  if (d.pockets !== 'none') welts.push(welt(246, 336, 46));
  if (d.pockets === 'four') welts.push(welt(244, 246, 38));
  const pockets = welts.join(' ');

  // Lapels lie on the fronts along the neck opening, from the shoulder to where the fronts cross.
  const lapel = (): string => {
    if (d.lapel === 'none') return '';
    const ax = NECK.x, ay = NECK.y, bx = 300 + (db ? 6 : 2), by = db ? 206 : f.cross + 4;
    const len = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / len, uy = (by - ay) / len;
    // Outwards: towards the armhole.
    const ox = -uy, oy = ux;
    const at = (t: number, w: number) => p(ax + ux * len * t + ox * w, ay + uy * len * t + oy * w);
    // Down the edge of the opening, then back up the lapel's outer edge to the shoulder.
    const inner = `M${at(0, 0)} L${at(1, 0)} `;
    if (d.lapel === 'shawl') {
      return `${inner}Q${at(0.6, 20)} ${at(0, 12)} Z`;
    }
    // A notch is a step cut into the edge; a peak is a point that rises past it.
    const outer = d.lapel === 'peak'
      ? `Q${at(0.8, 9)} ${at(0.5, 15)} L${at(0.24, 26)} L${at(0.32, 9)} L${at(0.27, 13)} `
      : `Q${at(0.8, 9)} ${at(0.42, 16)} L${at(0.36, 8)} L${at(0.3, 14)} `;
    return `${inner}${outer}L${at(0, 12)} Z`;
  };
  const leaf = lapel();

  const buttons: Dot[] = [];
  const holes: Hole[] = [];
  if (db) {
    for (const y of f.rows) {
      buttons.push({ x: 278, y, r: 3.4 }, { x: 322, y, r: 3.4 });
      holes.push({ x: 300 - lap + 10, y, length: 9, upright: false });
    }
  } else {
    for (const y of f.rows) {
      buttons.push({ x: 300, y, r: 3.4 });
      holes.push({ x: 299, y, length: 9, upright: false });
    }
  }

  const panels: Panel[] = [
    { d: under, vol: 0, folds: folds(false) },
    { d: top, vol: 0, folds: folds(true) },
  ];
  if (pockets) {
    pieces.push({ d: `${pockets} ${mirrorPath(pockets)}`, lines: '', vol: 0 });
  }
  // The under front's lapel is tucked beneath the top front below the crossing; the top front's lies over everything.
  const order: Piece[] = [];
  if (leaf) {
    order.push({ d: leaf, lines: '', vol: 0 }, { d: mirrorPath(leaf), lines: '', vol: 0 });
  }
  // A dart down each front shapes it to the waist.
  const dart = `M${p(250, 270)} Q${p(247, 330)} ${p(251, 388)}`;
  // Edge stitching is left off: a tailored waistcoat's edges are clean.
  return {
    panels,
    volumes: [`M${p(SHOULDER.x, NECK.y)} H${n(600 - SHOULDER.x)} V${SHOULDER.y + 6} H${n(SHOULDER.x)} Z ${under} ${top}`],
    seams: `${dart} ${mirrorPath(dart)}`, stitch: '',
    pieces: [...pieces, ...order],
    buttons, holes,
  };
}

function back(d: WaistcoatDesign): ViewGeo {
  const lined = d.back === 'lining';
  // One back piece from shoulder to shoulder: a high neck, and a hem cut level.
  const half = `M300,104 Q${p(280, 104)} ${p(NECK.x, NECK.y - 4)} ${sideLine}Q${p(250, 404)} 300,404 Z`;
  const panel = `${half} ${mirrorPath(half)}`;
  const mid = WAIST.y + 6;
  // The adjuster: a strap from each side seam, the two drawn together through a buckle at the centre.
  const strap = `M${p(WAIST.x + 22, mid - 6)} L${p(296, mid - 5)} L${p(296, mid + 5)} L${p(WAIST.x + 22, mid + 6)} Z`;
  const other = `M${p(600 - WAIST.x - 22, mid - 6)} L${p(312, mid - 5)} Q${p(318, mid)} ${p(312, mid + 5)} L${p(600 - WAIST.x - 22, mid + 6)} Z`;
  const buckle = `M293,${mid - 8.5} h11 v17 h-11 Z M295.6,${mid - 6} v12 h5.8 v-12 Z`;
  // The fronts come over the shoulder and round the back of the neck as a narrow band of cloth.
  const band = `M${p(NECK.x - 4, NECK.y - 6)} Q300,108 ${p(600 - NECK.x + 4, NECK.y - 6)} L${p(600 - NECK.x, NECK.y + 4)} Q300,118 ${p(NECK.x, NECK.y + 4)} Z`;
  const dart = `M${p(262, 250)} Q${p(266, 320)} ${p(262, 392)}`;
  return {
    panels: [{ d: panel, vol: 0, lining: lined, folds: [
      { x: 300, y: 250, angle: Math.PI / 2, length: 110, width: 90, amp: 6 },
      { x: 300, y: mid, angle: 0, length: 120, width: 26, amp: -2.4 },
    ] }],
    volumes: [`M${p(SHOULDER.x, NECK.y - 6)} H${n(600 - SHOULDER.x)} V${SHOULDER.y + 6} H${n(SHOULDER.x)} Z ${panel}`],
    seams: `M300,116 V404 ${dart} ${mirrorPath(dart)}`, stitch: '',
    pieces: [
      { d: band, lines: '', vol: -1 },
      { d: strap, lines: `M${p(WAIST.x + 26, mid - 4)} V${n(mid + 4)}`, vol: 0, lining: lined },
      { d: other, lines: `M${p(600 - WAIST.x - 26, mid - 4)} V${n(mid + 4)}`, vol: 0, lining: lined },
      { d: buckle, lines: '', vol: -1, metal: true },
    ],
    buttons: [], holes: [],
  };
}
