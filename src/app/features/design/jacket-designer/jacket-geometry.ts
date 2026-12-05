import { JacketDesign } from './jacket-options';

/**
 * Jacket pattern geometry. Scale: 6 units per centimetre, drawn at real proportions
 * (about 75 cm back length, 46 cm shoulders, waist near 42 cm below the collar).
 * Each house style changes the shoulder, waist suppression, length, gorge and quarters.
 */
interface House { shX: number; shY: number; chest: number; waist: number; hemX: number; hem: number; gorge: number; quarter: number; stance: number; head: number }

const HOUSES: Record<string, House> = {
  classic: { shX: 162, shY: 130, chest: 168, waist: 181, hemX: 167, hem: 550, gorge: 156, quarter: 34, stance: 0, head: 0 },
  british: { shX: 158, shY: 125, chest: 167, waist: 185, hemX: 163, hem: 556, gorge: 158, quarter: 26, stance: 0, head: 5 },
  neapolitan: { shX: 166, shY: 136, chest: 169, waist: 180, hemX: 170, hem: 542, gorge: 146, quarter: 48, stance: 4, head: -2 },
  modern: { shX: 164, shY: 131, chest: 170, waist: 185, hemX: 172, hem: 534, gorge: 150, quarter: 38, stance: 8, head: 0 },
};
const LAPEL_W: Record<string, number> = { slim: 43, classic: 51, wide: 60 };
const LENGTH: Record<string, number> = { short: -12, regular: 0, long: 12 };

export interface Mark { x: number; y: number; r: number }
export interface HipPocket { rotate: string; flap: string; jet: string; patch: string; patchHem: string; ticket: string }
export interface Lapel { lapel: string; collar: string }

export interface Geo {
  soft: boolean;
  hem: number;
  breakY: number;
  under: string;
  top: string;
  /** Pattern rotation so stripes and checks follow each lapel's roll, as on a real folded lapel. */
  leftTurn: string;
  rightTurn: string;
  leftLapel: Lapel;
  rightLapel: Lapel;
  sleeve: string;
  /** Elbow creases on the sleeve. */
  crease: string;
  darts: string;
  hip: HipPocket[];
  buttons: Mark[];
  cuffHoles: string;
  /** The sleeve buttonholes, drawn as a tailor cuts them. On a standard cuff these are for show and are not cut. */
  keyholes: Keyhole[];
  /** Surgeon's cuffs only: the vent line on both sleeves, and the gap where the left one stands open (mirror it for the right). */
  cuffVent: string;
  cuffOpen: string;
  /** The lapel buttonhole. Empty on a shawl lapel, which has none. */
  lapelHole: string;
  /** What shows through the open neck of a jacket with nobody in it: the inside of the back and of the collar. */
  neck: { lining: string; band: string; roll: string; seam: string; /** The collar as seen from behind, and the line where it rolls. */ backCollar: string; backCrease: string };
  backHalf: string;
  backSeams: string;
  ventCentre: string;
  ventSide: string;
  /** Side view (wearer's left side, facing the viewer's left). */
  side: SideGeo;
  /** The jacket opened out flat, inside up. */
  inside: InsideGeo;
}

/**
 * The inside of the jacket in its three parts: the wearer's left front (on the viewer's left), the back,
 * and the right front. Front paths are drawn for the left; mirror them about x = 300 for the right.
 */
export interface InsideGeo {
  back: string;
  /** A whole front, in lining. The cloth lies on top of it. */
  front: string;
  /**
   * The cloth on a front: the facing down the front edge, joined to a band across the chest that carries
   * the breast pocket. The lining shows above and below the band, with rounded corners.
   */
  cloth: string;
  /** Piping along the join of cloth and lining, above and below the chest band. */
  piping: string;
  /** The sleeve lining, seen through the armhole between the back and a front. */
  armhole: string;
  hemBack: string;
  hemFront: string;
  /** The fold of spare lining just above the hem, which lets the lining move with the cloth. */
  ease: string;
  neckFacing: string;
  collar: string;
  /** The loop the jacket hangs by. */
  hanger: string;
  /** Side seams and the centre back pleat. */
  seams: string;
  /** Pocket mouths, as thin piped openings. The breast pocket is on both fronts; the pen and lower pockets on the left only. */
  breastPocket: string;
  penPocket: string;
  lowerPocket: string;
  /** The left breast pocket closes with a pointed tab and a small button. */
  pocketTab: string;
  pocketButton: Mark;
  /**
   * The backs of the front buttonholes, on the left facing, one for each button that fastens; and where
   * those buttons are sewn through, on the right (mirror these).
   */
  buttonholes: Keyhole[];
  buttonStays: Mark[];
  /**
   * Double-breasted only: the inside button that holds the under front in place, sewn inside the left
   * front, and its buttonhole at the edge of the right front.
   */
  jigger: { button: Mark; hole: Keyhole } | null;
  vent: string;
  /** The monogram is embroidered on the cloth of the left front, directly above the inside pocket: centre x, baseline y, the widest it may be and the height of its letters. */
  monogram: { x: number; y: number; width: number; size: number };
  /** The maker's label, under the collar at the back of the neck. */
  label: { x: number; y: number; w: number; h: number };
}

/**
 * A keyhole buttonhole: a round eyelet at (x, y) where the button's shank sits, a slit running `length`
 * towards `dir` (1 = right, -1 = left), and a bar tack closing the far end. `open` means no button is
 * through it, so the eyelet shows.
 */
export interface Keyhole { x: number; y: number; dir: 1 | -1; length: number; open: boolean }

export interface SideGeo {
  body: string;
  backShade: string;
  collar: string;
  lapel: string;
  sleeve: string;
  sleeveSeam: string;
  /** The inside of the far side, seen through the open neck. */
  neck: string;
  pocket: { flap: string; jet: string; patch: string; ticket: string };
  breast: string;
  vent: string;
  buttons: Mark[];
  holes: string;
  keyholes: Keyhole[];
  cuffVent: string;
  cuffOpen: string;
  hemLine: string;
}

/** A folded lapel mirrors the cloth about its roll line: the pattern turns by twice the roll angle. */
const turn = (dx: number, dy: number) => `rotate(${n((-2 * Math.atan2(dx, dy) * 180) / Math.PI)} 300 200)`;
const n = (v: number) => (Math.round(v * 10) / 10).toString();

export function buildGeometry(d: JacketDesign): Geo {
  const h = HOUSES[d.house] ?? HOUSES['classic'];
  const hem = h.hem + (LENGTH[d.length] ?? 0);
  const db = d.closure === 'db6';
  const baseRows = db ? [292, 340, 388] : d.closure === 'sb1' ? [362] : d.closure === 'sb3' ? [296, 356, 416] : [350, 416];
  const rows = baseRows.map((y) => y - h.stance);
  const breakY = (db ? rows[1] : rows[0]) - 16;
  const w = LAPEL_W[d.lapelWidth] ?? 51;
  const gy = h.gorge - (d.gorge === 'high' ? 9 : 0);
  // Men's jackets close left over right: the wearer's left panel (viewer's right) lies on top.
  const topEdge = db ? 252 : 291;
  const underEdge = db ? 348 : 309;

  const side = (X: (x: number) => number) =>
    `L${n(X(h.shX))},${h.shY} C${n(X(h.shX + 8))},${h.shY + 36} ${n(X(h.chest + 2))},200 ${n(X(h.chest))},232 ` +
    `C${n(X(h.chest + 2))},290 ${n(X(h.waist))},310 ${n(X(h.waist))},352 C${n(X(h.waist))},420 ${n(X(h.hemX))},480 ${n(X(h.hemX))},${hem - 10} ` +
    `Q${n(X(h.hemX))},${hem + 3} ${n(X(h.hemX + 18))},${hem + 5} `;

  const panel = (right: boolean, edge: number) => {
    const X = (x: number) => (right ? 600 - x : x);
    const dir = right ? 1 : -1;
    const front = db
      ? `L${edge},${hem + 6} `
      : `L${edge + dir * h.quarter},${hem + 10} Q${edge},${hem + 7} ${edge},${hem - 56} `;
    return `M${X(260)},100 ${side(X)}${front}L${edge},${breakY} L${X(264)},118 Z`;
  };

  const lapel = (right: boolean, edge: number): Lapel & { tipX: number; tipY: number } => {
    const s = right ? 1 : -1;
    const X = (x: number) => (right ? 600 - x : x);
    const qx = X(264);
    const rx = (y: number) => qx + (edge - qx) * ((y - 118) / (breakY - 118));
    const p = (x: number, y: number) => `${n(x)},${n(y)}`;
    const neck = `M${p(X(256), 92)} L${p(qx, 118)}`;
    if (d.lapel === 'shawl') {
      return { tipX: rx(gy + 40) + s * w * 0.8, tipY: gy + 40, collar: '',
        lapel: `${neck} L${p(edge, breakY)} Q${p(rx(230) + s * (w + 6), 236)} ${p(X(240), 104)} Z` };
    }
    const peak = d.lapel === 'peak';
    const tip = peak ? { x: rx(gy) + s * (w + 4), y: gy - 15 } : { x: rx(gy + 22) + s * w, y: gy + 18 };
    const seam = peak ? { x: rx(gy + 5) + s * w * 0.5, y: gy + 7 } : { x: rx(gy) + s * w * 0.5, y: gy };
    const point = peak ? { x: seam.x + s * w * 0.2, y: gy - 10 } : { x: seam.x + s * w * 0.34, y: gy - 9 };
    const belly = { x: (edge + tip.x) / 2 + s * 6, y: (breakY + tip.y) / 2 + 8 };
    // The collar leaf comes round the neck from the back: its inner edge follows the roll of the neck,
    // its outer edge falls in a soft curve over the shoulder to the collar point.
    const leaf = `M${p(X(259), 89)} Q${p(X(257), 105)} ${p(qx, 118)} L${p(seam.x, seam.y)} L${p(point.x, point.y)} ` +
      `Q${p((point.x + X(238)) / 2 - s * 3, (point.y + 100) / 2 + 3)} ${p(X(240), 102)} Q${p(X(245), 91)} ${p(X(259), 89)} Z`;
    return { tipX: tip.x, tipY: tip.y + (peak ? 26 : 0),
      lapel: `M${p(qx, 118)} L${p(edge, breakY)} Q${p(belly.x, belly.y)} ${p(tip.x, tip.y)} L${p(seam.x, seam.y)} Z`,
      collar: leaf };
  };

  const left = lapel(false, underEdge);
  const right = lapel(true, topEdge);
  const sx = h.shX;
  const top = h.shY - 2 - h.head;
  // The sleeve hangs from the shoulder point with only a slight roll of the sleeve head beyond it,
  // pitched a little forward, narrowing to a 14 cm cuff.
  const sleeve =
    `M${sx + 4},${top} C${sx - 7},${top + 2} ${sx - 14},${h.shY + 38} ${sx - 15},236 C${sx - 17},320 ${sx - 18},420 ${sx - 21},496 ` +
    `Q${sx - 21},505 ${sx - 14},507 L${sx + 30},511 Q${sx + 37},511 ${sx + 37},503 C${sx + 38},440 ${sx + 39},380 ${sx + 37},330 ` +
    `C${sx + 35},292 ${sx + 28},262 ${sx + 24},238 C${sx + 22},200 ${sx + 16},${h.shY + 30} ${sx + 4},${top} Z`;

  const slant = d.pocketSlant === 'slanted' && d.pocket !== 'patch' ? 10 : 0;
  const py = 404;
  // On a double-breasted front the pockets sit further out, clear of the overlapping front edge and the buttons.
  const hipX = db ? [198, 402] : [232, 368];
  const hip = hipX.map((x, i): HipPocket => ({
    rotate: `rotate(${i === 0 ? -slant : slant} ${x} ${py})`,
    flap: `M${x - 44},${py} h88 v22 q0,6 -6,6 h-76 q-6,0 -6,-6 Z`,
    jet: `M${x - 44},${py - (d.pocket === 'jetted' ? 4 : 2)} h88 v${d.pocket === 'jetted' ? 8 : 2.5} h-88 Z`,
    patch: `M${x - 46},${py - 4} h92 v82 q0,18 -18,18 h-56 q-18,0 -18,-18 Z`,
    patchHem: `M${x - 46},${py + 6} h92`,
    ticket: i === 0 && d.ticket === 'yes' && d.pocket !== 'patch'
      ? (d.pocket === 'jetted' ? `M${x - 30},${py - 40} h60 v7 h-60 Z` : `M${x - 30},${py - 44} h60 v14 q0,5 -5,5 h-50 q-5,0 -5,-5 Z`)
      : '',
  }));

  const buttons: Mark[] = db
    ? [{ x: 250, y: rows[0] }, { x: 350, y: rows[0] }, { x: 266, y: rows[1] }, { x: 334, y: rows[1] }, { x: 266, y: rows[2] }, { x: 334, y: rows[2] }]
        .map((b) => ({ ...b, r: 7.5 }))
    : rows.map((y) => ({ x: 300, y, r: 7.5 }));
  const cuffYs = Array.from({ length: Number(d.sleeveButtons) || 4 }, (_, i) => 492 - i * 9.5);
  const cx = sx - 8;
  cuffYs.forEach((y) => buttons.push({ x: cx, y, r: 3.7 }, { x: 600 - cx, y, r: 3.7 }));
  const keyholes = cuffYs.flatMap((y): Keyhole[] => [
    { x: cx, y, dir: 1, length: 12.5, open: false },
    { x: 600 - cx, y, dir: -1, length: 12.5, open: false },
  ]);
  const cuffHoles = cuffYs.map((y) => `M${cx + 6},${y} h9 M${600 - cx - 6},${y} h-9`).join(' ');
  // A surgeon's cuff really opens: its vent runs up the back of the sleeve past the top button, and the
  // edge stands a little open at the bottom. A standard cuff is closed, with the buttons sewn on for show.
  const working = d.cuff === 'working';
  const ventX = cx - 8, ventTop = cuffYs[cuffYs.length - 1] - 13;
  const cuffVent = working ? `M${ventX},${ventTop} L${ventX - 1.5},509 M${600 - ventX},${ventTop} L${600 - ventX + 1.5},509` : '';
  const cuffOpen = '';

  const sideGeo = buildSide(d, h, hem, rows, breakY);

  const X = (x: number) => 600 - x;
  return {
    soft: d.house === 'neapolitan',
    hem, breakY,
    under: panel(false, underEdge),
    top: panel(true, topEdge),
    leftTurn: turn(underEdge - 264, breakY - 118),
    rightTurn: turn(topEdge - 336, breakY - 118),
    leftLapel: left,
    rightLapel: right,
    sleeve,
    crease: `M${sx - 13},322 q22,11 48,3 M${sx - 9},300 q16,6 36,3`,
    darts: `M${hipX[0] + 4},${db ? 262 : 258} L${hipX[0]},${py - 4} M${hipX[1] - 4},${db ? 262 : 258} L${hipX[1]},${py - 4}`,
    hip, buttons, cuffHoles, keyholes, cuffVent, cuffOpen,
    lapelHole: d.lapel === 'shawl' ? '' : d.lapel === 'peak'
      ? `M${n(right.tipX - 16)},${n(right.tipY + 12)} L${n(right.tipX - 29)},${n(right.tipY + 7)}`
      : `M${n(right.tipX - 10)},${n(right.tipY + 10)} L${n(right.tipX - 25)},${n(right.tipY + 3)}`,
    neck: {
      lining: `M250,98 Q300,80 350,98 L348,${breakY + 30} H252 Z`,
      // The collar behind the neck, seen from inside: the stand, and the fall rolled over the top of it.
      band: 'M247,101 Q300,74 353,101 L348,115 Q300,95 252,115 Z',
      roll: 'M243,100 Q300,64 357,100 Q355,104 351,105 Q300,76 249,105 Q245,104 243,100 Z',
      backCollar: 'M245,105 Q300,93 355,105 Q360,96 353,85 Q300,68 247,85 Q240,96 245,105 Z',
      backCrease: 'M250,90 Q300,75 350,90',
      seam: `M300,104 V${breakY + 30}`,
    },
    backHalf: `M300,94 L260,99 ${side((x) => x)}L300,${hem + 5} Z`,
    // Side-back seams run from under the arm to the hem; double vents open along them.
    backSeams: `M${h.chest + 14},250 C${h.waist + 18},320 ${h.waist + 22},430 ${h.hemX + 40},${hem + 4} ` +
      `M${X(h.chest + 14)},250 C${X(h.waist + 18)},320 ${X(h.waist + 22)},430 ${X(h.hemX + 40)},${hem + 4}`,
    ventCentre: `M300,${hem - 130} V${hem + 5}`,
    ventSide: `M${h.hemX + 37},${hem - 120} L${h.hemX + 40},${hem + 4} M${X(h.hemX + 37)},${hem - 120} L${X(h.hemX + 40)},${hem + 4}`,
    side: sideGeo,
    inside: buildInside(d, hem, rows),
  };
}

/** The jacket opened flat, inside up: the back in the middle, a front folded out to each side. */
function buildInside(d: JacketDesign, hem: number, rows: number[]): InsideGeo {
  const y = hem - 6;
  // Front edge and the inner edge of the facing, which narrows a little towards the hem.
  const edge = (at: number) => 112 - ((at - 150) * 20) / (y - 155);
  // Only buttons that fasten have a buttonhole: all of them on a single-breasted front (one, two or three),
  // and the lower two rows on a double-breasted one, whose top row is for show.
  const db = d.closure === 'db6';
  const fasten = db ? rows.slice(1) : rows;
  const mouth = (x: number, at: number, w: number) => `M${x},${at} h${w} q2.4,0 2.4,2.4 q0,2.4 -2.4,2.4 h${-w} q-2.4,0 -2.4,-2.4 q0,-2.4 2.4,-2.4 Z`;
  return {
    back: `M262,98 Q300,110 338,98 L364,113 C364,152 366,190 375,216 L375,${y} Q300,${y + 9} 225,${y} L225,216 C234,190 236,152 236,113 Z`,
    front: `M225,216 C213,200 203,160 205,116 L166,102 Q138,112 112,150 Q98,300 92,${y - 5} Q160,${y + 7} 225,${y} Z`,
    cloth: `M166,102 Q138,112 112,150 Q98,300 92,${y - 5} L138,${y} Q141,370 145,318 Q146,294 163,294 H225 V245 H166 Q151,245 152,225 Q160,150 183,109 Z`,
    piping: `M138,${y - 17} Q141,370 145,318 Q146,294 163,294 H225 M225,245 H166 Q151,245 152,225 Q160,150 183,109`,
    armhole: 'M205,116 Q221,104 236,113 C236,152 234,190 225,218 C213,200 203,160 205,116 Z',
    hemBack: `M225,${y - 17} Q300,${y - 8} 375,${y - 17} L375,${y} Q300,${y + 9} 225,${y} Z`,
    hemFront: `M138,${y - 17} Q182,${y - 14} 225,${y - 17} L225,${y} Q182,${y + 5} 138,${y} Z`,
    ease: `M226,${y - 24} Q300,${y - 15} 374,${y - 24} M141,${y - 24} Q182,${y - 21} 224,${y - 24} M376,${y - 24} Q418,${y - 21} 459,${y - 24}`,
    neckFacing: 'M262,98 Q300,110 338,98 L343,112 Q300,128 257,112 Z',
    collar: 'M262,98 Q300,110 338,98 L346,82 Q300,95 254,82 Z',
    hanger: 'M289,123 Q300,113 311,123',
    seams: `M225,216 V${y} M375,216 V${y} M300,126 V${y - 17}`,
    breastPocket: mouth(168, 272.6, 46),
    penPocket: mouth(170, 324, 20),
    lowerPocket: mouth(170, 414, 42),
    pocketTab: 'M184,273 h14 l-7,10.5 Z',
    pocketButton: { x: 191, y: 286.5, r: 2.5 },
    buttonholes: fasten.map((r): Keyhole => ({ x: edge(r) + 10, y: r, dir: 1, length: 12, open: true })),
    buttonStays: fasten.map((r) => ({ x: edge(r) + 15, y: r, r: 1.5 })),
    jigger: db ? { button: { x: edge(fasten[0]) + 34, y: fasten[0], r: 2.6 }, hole: { x: 600 - edge(fasten[0]) - 10, y: fasten[0], dir: -1, length: 12, open: true } } : null,
    vent: d.vents === 'side' ? `M225,${y - 118} V${y} M375,${y - 118} V${y}` : d.vents === 'centre' ? `M300,${y - 124} V${y + 4}` : '',
    monogram: { x: 191, y: 267, width: 60, size: 15 },
    label: { x: 277, y: 127, w: 46, h: 15 },
  };
}

/**
 * The jacket seen from the wearer's left. Same cut, same length and the same button rows as the front:
 * the house sets the shoulder line and waist suppression, the quarters open at the front hem.
 */
function buildSide(d: JacketDesign, h: House, hem: number, rows: number[], breakY: number): SideGeo {
  const supp = h.waist - h.chest;
  const db = d.closure === 'db6';
  // Front edge: forward over the chest, in at the waist, then the quarter sweeps back at the hem.
  const frontAt = (y: number) => {
    if (y <= 232) return 268 - (42 * (y - 112)) / 120;
    if (y <= 350) return 226 + ((supp * 0.45 + 6) * (y - 232)) / 118;
    return 226 + supp * 0.45 + 6 - (6 * (y - 350)) / (hem - 350);
  };
  const quarter = db ? 0 : h.quarter * 0.55;
  const fx = (y: number) => n(frontAt(y) + (db ? -10 : 0));
  const sh = h.shY - 2 - h.head;
  const backWaist = 372 - supp * 0.75;
  const body =
    `M300,102 L342,92 C356,${sh + 30} 376,170 374,220 C372,280 ${n(backWaist)},310 ${n(backWaist)},352 ` +
    `C${n(backWaist)},410 382,450 382,${hem - 6} Q382,${hem + 4} 372,${hem + 4} ` +
    `L${n(frontAt(hem) + quarter + 8)},${hem + 8} Q${n(frontAt(hem) + quarter * 0.2)},${hem + 6} ${fx(hem - 30)},${hem - 50} ` +
    `L${fx(350)},350 C${fx(300)},300 ${fx(250)},250 ${fx(232)},232 C${n(frontAt(232) + (db ? -8 : 2))},186 272,128 300,102 Z`;
  // In profile the lapel is a band folded back from the front edge: wide at the gorge, running out at the break.
  // The collar comes round the neck from the back and meets it at the notch.
  const lx = frontAt(breakY) + (db ? -10 : 0);
  const at = (y: number) => frontAt(y) + (db ? -10 : 0);
  const seen = (LAPEL_W[d.lapelWidth] ?? 51) * 0.5;
  const gorgeY = 152 - (d.gorge === 'high' ? 9 : 0);
  const peak = d.lapel === 'peak';
  const roll = `M301,103 C284,116 ${n(at(190) - 5)},164 ${n(lx)},${breakY}`;
  const belly = `Q${n(at((breakY + gorgeY) / 2) + seen * 0.95)},${n((breakY + gorgeY) / 2 + 10)}`;
  const seam = { x: at(gorgeY) + seen * 0.62, y: gorgeY + (peak ? 6 : 0) };
  const tip = peak ? { x: at(gorgeY) + seen * 1.25, y: gorgeY - 15 } : { x: at(gorgeY + 20) + seen * 1.1, y: gorgeY + 17 };
  const point = peak ? { x: seam.x + seen * 0.3, y: gorgeY - 11 } : { x: seam.x + seen * 0.42, y: gorgeY - 10 };
  const lapel = d.lapel === 'shawl'
    ? `${roll} ${belly} ${n(at(gorgeY) + seen)},${gorgeY} Q324,112 349,101 L346,84 Q320,88 301,103 Z`
    : `${roll} ${belly} ${n(tip.x)},${n(tip.y)} L${n(seam.x)},${n(seam.y)} L304,101 Z`;
  const collar = d.lapel === 'shawl' ? ''
    : `M347,79 Q322,82 301,103 L${n(seam.x)},${n(seam.y)} L${n(point.x)},${n(point.y)} C${n(point.x + 16)},${gorgeY - 28} 332,104 354,106 Q358,92 347,79 Z`;
  // The sleeve in profile: a full head set on the shoulder, the upper arm hanging straight, then the forearm
  // pitched forward from the elbow as an arm hangs, narrowing to the cuff.
  const sleeve =
    `M283,${sh + 30} C288,${sh} 309,${sh - 11} 324,${sh - 10} C346,${sh - 8} 361,${sh + 10} 364,${sh + 38} ` +
    `C370,232 372,296 366,342 C358,402 344,458 332,509 Q296,513 258,498 C258,440 270,380 284,336 C288,296 274,224 283,${sh + 30} Z`;
  const py = 404;
  const px = frontAt(py) + (db ? -10 : 0);
  const pocket = {
    flap: `M${n(px + 12)},${py} L${n(px + 58)},${py} L${n(px + 58)},${py + 22} L${n(px + 16)},${py + 22} Q${n(px + 12)},${py + 22} ${n(px + 12)},${py + 17} Z`,
    jet: `M${n(px + 12)},${py - 3} L${n(px + 58)},${py - 3} L${n(px + 58)},${py + 3} L${n(px + 12)},${py + 3} Z`,
    patch: `M${n(px + 10)},${py - 4} L${n(px + 62)},${py - 4} L${n(px + 62)},${py + 92} L${n(px + 24)},${py + 92} Q${n(px + 10)},${py + 92} ${n(px + 10)},${py + 78} Z`,
    ticket: d.ticket === 'yes' && d.pocket !== 'patch' ? `M${n(px + 14)},${py - 42} L${n(px + 50)},${py - 42} L${n(px + 50)},${py - 30} L${n(px + 14)},${py - 30} Z` : '',
  };
  const by = 252;
  const bx = frontAt(by) + (db ? -10 : 0);
  const breast = d.breast === 'welt'
    ? `M${n(bx + 10)},${by} L${n(bx + 40)},${by - 5} L${n(bx + 41)},${by + 6} L${n(bx + 11)},${by + 11} Z`
    : d.breast === 'patch' ? `M${n(bx + 8)},${by - 14} L${n(bx + 40)},${by - 14} L${n(bx + 40)},${by + 34} L${n(bx + 18)},${by + 34} Q${n(bx + 8)},${by + 34} ${n(bx + 8)},${by + 24} Z` : '';
  const ventX = 366 - supp * 0.3;
  const vent = d.vents === 'side' ? `M${n(ventX)},${hem - 118} L${n(ventX + 4)},${hem + 5}`
    : d.vents === 'centre' ? `M372,${hem - 118} Q376,${hem - 60} 375,${hem + 3}` : '';
  const front = rows.map((y) => ({ x: frontAt(y) + (db ? -2 : 6), y, r: 6.5 }));
  const count = Number(d.sleeveButtons) || 4;
  // Cuff buttons run up the hindarm seam, near the back edge of the sleeve.
  const cuff = Array.from({ length: count }, (_, i) => ({ x: 319 + i * 2.3, y: 497 - i * 9.4, r: 3.4 }));
  const holes = cuff.map((b) => `M${n(b.x - 10)},${n(b.y - 0.6)} h6`).join(' ');
  const top = cuff[cuff.length - 1];
  const cuffVent = d.cuff === 'working' ? `M${n(top.x + 9)},${n(top.y - 13)} L332,509` : '';
  const cuffOpen = d.cuff === 'working' ? `M${n(cuff[0].x + 7)},${n(cuff[0].y - 6)} L335.5,507.5 L330,509.5 Z` : '';
  return {
    body,
    backShade: `M338,94 C352,${sh + 30} 376,170 374,220 C372,280 ${n(backWaist)},310 ${n(backWaist)},352 C${n(backWaist)},410 382,450 382,${hem} L350,${hem} L340,94 Z`,
    collar,
    lapel,
    sleeve,
    sleeveSeam: `M363,${sh + 40} C368,250 366,318 360,352 C352,420 339,470 326,508`,
    neck: 'M301,103 Q320,86 346,81 L349,101 Q322,96 301,103 Z',
    pocket,
    breast,
    vent,
    buttons: [...front, ...cuff],
    holes, cuffVent, cuffOpen,
    keyholes: cuff.map((b): Keyhole => ({ x: b.x, y: b.y, dir: -1, length: 11, open: false })),
    hemLine: `M${n(frontAt(hem) + quarter + 14)},${hem + 2} L370,${hem}`,
  };
}
