import { Crease, Dot, Hole, Piece, ViewGeo, mirrorCrease as flip, mirrorPath, num as n, pt as p } from '../stage/garment-parts';
import { TrouserDesign, TrouserView } from './trouser-options';

/**
 * Trouser pattern geometry: each view described as parts (see stage/garment-parts.ts), on the proportions of
 * trousers hanging on a form.
 */
export type TrouserViewGeo = ViewGeo;

interface Fit { hip: number; knee: number; hem: number }
/**
 * The trousers as they hang on a form, seen from the front: half the width across the hips, and the width of one leg
 * at the knee and at the bottom. A leg is pressed with its creases front and back, so it is narrower from the front
 * than from the side.
 */
const FITS: Record<string, Fit> = {
  slim: { hip: 92, knee: 70, hem: 60 },
  tapered: { hip: 95, knee: 78, hem: 67 },
  classic: { hip: 98, knee: 86, hem: 80 },
  wide: { hip: 102, knee: 98, hem: 94 },
};

/** Heights that do not change: the fullest part of the hips, the fork, the knee and the hem. */
const HIP = 156, FORK = 210, KNEE = 378, HEM = 568;
/** The waistband is 4 cm deep. */
const BAND = 20;

const R = (x: number) => 600 - x;

/** Everything the three views share. */
interface Frame {
  d: TrouserDesign;
  /** Top of the waistband: a high rise sits about 3.5 cm higher. */
  top: number;
  /** Bottom of the waistband, where the trousers proper begin. */
  under: number;
  /** Half the waist. */
  waist: number;
  hip: number;
  knee: number;
  hem: number;
  /** How far each leg's centre (its pressed crease) lies from the centre line. */
  leg: number;
  pleats: number;
  /** Depth of a turn-up, or 0 for a plain hem. */
  turnUp: number;
}

function frame(d: TrouserDesign): Frame {
  const f = FITS[d.fit] ?? FITS['tapered'];
  const pleats = d.pleats === 'two' ? 2 : d.pleats === 'one' ? 1 : 0;
  const high = d.rise === 'high';
  const top = high ? 44 : 62;
  // Each pleat lets a little more cloth into the hip and thigh.
  const hip = f.hip + pleats * 2;
  return {
    d, top, under: top + BAND, waist: high ? 73 : 77, hip, knee: f.knee + pleats * 2, hem: f.hem,
    leg: hip / 2 + 2, pleats, turnUp: d.hem === 'turnup5' ? 25 : d.hem === 'turnup4' ? 20 : 0,
  };
}

export function buildTrouserGeometry(d: TrouserDesign, view: TrouserView): TrouserViewGeo {
  const f = frame(d);
  return view === 'side' ? side(f) : view === 'back' ? back(f) : front(f);
}

/** The viewer's left half of the trousers, seen from the front or the back, and the pieces of its outline. */
function half(f: Frame) {
  const cx = 300 - f.leg;
  const ko = cx - f.knee / 2, ki = cx + f.knee / 2, ho = cx - f.hem / 2, hi = cx + f.hem / 2;
  const d = `M300,${f.top} L${p(300 - f.waist, f.top)} C${p(300 - f.waist - 2, f.top + 40)} ${p(300 - f.hip, HIP - 50)} ${p(300 - f.hip, HIP)} ` +
    `C${p(300 - f.hip, HIP + 70)} ${p(ko - 2, KNEE - 90)} ${p(ko, KNEE)} C${p(ko, KNEE + 60)} ${p(ho, HEM - 80)} ${p(ho, HEM)} L${p(hi, HEM)} ` +
    `C${p(hi, HEM - 80)} ${p(ki, KNEE + 60)} ${p(ki, KNEE)} C${p(ki + 2, KNEE - 80)} ${p(297, FORK + 50)} ${p(300, FORK)} Z`;
  // The hips on this side, running out below the fork, so each leg's form can be joined smoothly to the whole seat.
  const hips = `M300,${f.top} L${p(300 - f.waist, f.top)} C${p(300 - f.waist - 2, f.top + 40)} ${p(300 - f.hip, HIP - 50)} ${p(300 - f.hip, HIP)} C${p(300 - f.hip, FORK + 20)} ${p(300 - 40, FORK + 50)} 300,${FORK + 90} Z`;
  return { d, hips, cx, ho, hi };
}

/** Where the side of the trousers lies at a height between the waistband and the hips. */
const sideAt = (f: Frame, y: number) => 300 - f.waist - (f.hip - f.waist) * Math.min(1, Math.max(0, (y - f.top) / (HIP - f.top))) ** 0.8;

/** The waistband seen from the front or the back, with whatever holds the trousers up. */
function waistband(f: Frame, loopsAt: number[], centreLine: string): { pieces: Piece[]; buttons: Dot[] } {
  const { top, under, waist, d } = f;
  const mid = top + BAND / 2;
  const pieces: Piece[] = [{
    d: `M${p(300 - waist, top)} Q300,${n(top + 2)} ${p(300 + waist, top)} L${p(300 + waist + 0.5, under)} Q300,${n(under + 2)} ${p(300 - waist - 0.5, under)} Z`,
    lines: centreLine, vol: -1,
  }];
  const buttons: Dot[] = [];
  if (d.waist === 'loops') {
    pieces.push({ d: loopsAt.map((x) => `M${p(x - 3, top - 2.5)} h6 v${BAND + 5.5} h-6 Z`).join(' '), lines: '', vol: -1 });
  } else {
    // A strap at each hip. Most of it is round the side, so only its end shows from the front or the back.
    const x0 = 300 - waist - 0.5;
    const strap = d.waist === 'adjusters'
      ? `M${p(x0, mid - 5)} H${n(x0 + 20)} Q${p(x0 + 25, mid)} ${p(x0 + 20, mid + 5)} H${n(x0)} Z`
      : `M${p(x0, mid - 5)} H${n(x0 + 17)} L${p(x0 + 25, mid)} L${p(x0 + 17, mid + 5)} H${n(x0)} Z`;
    pieces.push({ d: `${strap} ${mirrorPath(strap)}`, lines: '', vol: -1 });
    if (d.waist === 'adjusters') {
      const buckle = `M${p(x0 + 5, mid - 7.5)} h8 v15 h-8 Z M${p(x0 + 7, mid - 5)} v10 h4 v-10 Z`;
      pieces.push({ d: `${buckle} ${mirrorPath(buckle)}`, lines: '', vol: -1, metal: true });
    } else {
      buttons.push({ x: x0 + 15, y: mid, r: 2.8 }, { x: R(x0 + 15), y: mid, r: 2.8 });
    }
  }
  return { pieces, buttons };
}

/** How deep a plain hem is: the cloth folded up inside the bottom of the leg and sewn. */
const HEM_DEPTH = 13;

/**
 * A plain hem: the bottom of each leg is a doubled band of cloth, so it sits a touch proud of the leg above it,
 * with a row of stitching along its top edge. A turn-up takes its place.
 */
function hems(f: Frame, ho: number, hi: number): { pieces: Piece[]; stitch: string[] } {
  if (f.turnUp) {
    return { pieces: [], stitch: [] };
  }
  const band = `M${p(ho - 0.7, HEM - HEM_DEPTH)} L${p(hi + 0.7, HEM - HEM_DEPTH)} L${p(hi + 0.7, HEM + 0.4)} L${p(ho - 0.7, HEM + 0.4)} Z`;
  const row = `M${p(ho + 1.5, HEM - HEM_DEPTH + 2.6)} L${p(hi - 1.5, HEM - HEM_DEPTH + 2.6)}`;
  return { pieces: [{ d: band, lines: '', vol: 0 }, { d: mirrorPath(band), lines: '', vol: 1 }], stitch: [row, mirrorPath(row)] };
}

/** Turn-ups: a band folded up outside the bottom of each leg. */
function turnUps(f: Frame, ho: number, hi: number): Piece[] {
  if (!f.turnUp) {
    return [];
  }
  const band = `M${p(ho - 1.5, HEM - f.turnUp)} L${p(hi + 1.5, HEM - f.turnUp)} L${p(hi + 1.5, HEM + 0.5)} L${p(ho - 1.5, HEM + 0.5)} Z`;
  return [{ d: band, lines: '', vol: 0 }, { d: mirrorPath(band), lines: '', vol: 1 }];
}

function front(f: Frame): TrouserViewGeo {
  const { d, top, under, waist } = f;
  const h = half(f);
  const mid = top + BAND / 2;

  // The pressed crease down each leg; with pleats it runs up into the first pleat.
  const creaseTop = f.pleats ? under : FORK - 30;
  const folds: Crease[] = [
    { x: h.cx, y: (creaseTop + HEM) / 2, angle: Math.PI / 2, length: HEM - creaseTop, width: 7, amp: 2 },
    { x: h.cx + 4, y: KNEE + 6, angle: 0.12, length: f.knee * 0.5, width: 16, amp: 1 },
    { x: h.cx, y: HEM - 30 - f.turnUp, angle: -0.08, length: f.hem * 0.7, width: 13, amp: 1.5 },
    { x: 276, y: FORK + 16, angle: 0.55, length: 40, width: 14, amp: 1.3 },
  ];
  const seams: string[] = [`M300,${under} V${FORK}`];
  const stitch: string[] = [];
  // The fly is stitched on the wearer's left, in a curve that comes back to the centre seam.
  stitch.push(`M313.5,${under} V${under + 82} Q313.5,${under + 102} 300,${under + 106}`);

  // Pleats lie on the crease, with the second one nearer the side. A forward pleat opens towards the fly.
  const dir = d.pleatDir === 'forward' ? 1 : -1;
  for (let i = 0; i < f.pleats; i++) {
    const x = h.cx + 2 - i * 15, length = 64 - i * 16;
    const line = `M${p(x, under)} L${p(x + dir * 2.5, under + length)}`;
    seams.push(line, mirrorPath(line));
    folds.push({ x: x - dir * 5, y: under + length / 2, angle: Math.PI / 2, length, width: 8, amp: 2 });
  }

  // Front pockets.
  const y0 = under, y1 = under + 86;
  let pocket = '', pocketStitch = '';
  if (d.frontPocket === 'slant') {
    pocket = `M${p(300 - waist + 9, y0)} L${p(sideAt(f, y1) + 1, y1)}`;
    pocketStitch = `M${p(300 - waist + 12, y0)} L${p(sideAt(f, y1) + 3.4, y1 - 3)}`;
  } else if (d.frontPocket === 'frog') {
    pocket = `M${p(300 - waist + 30, y0)} Q${p(300 - waist + 26, y0 + 40)} ${p(sideAt(f, y0 + 46) + 1, y0 + 46)}`;
    pocketStitch = `M${p(300 - waist + 33.5, y0)} Q${p(300 - waist + 29.5, y0 + 43)} ${p(sideAt(f, y0 + 49.5) + 1, y0 + 49.5)}`;
  } else {
    // In the side seam: only the two bar tacks that close its ends show from the front.
    pocket = `M${p(sideAt(f, y0 + 12) + 0.5, y0 + 12)} h7 M${p(sideAt(f, y1) + 0.5, y1)} h7`;
  }
  seams.push(pocket, mirrorPath(pocket));
  stitch.push(pocketStitch, mirrorPath(pocketStitch));
  if (d.coin === 'yes') {
    // On the wearer's right: the viewer's left.
    seams.push(`M${p(300 - waist + 24, under + 7)} h20`);
    stitch.push(`M${p(300 - waist + 24, under + 9.6)} h20`);
  }

  // The waistband closes left over right. Plain: its end shows as a line beside the centre. Extended: it runs on in a tab.
  const band = waistband(f, [300 - waist + 10, 272, 328, 300 + waist - 10], d.closure === 'plain' ? `M293,${top + 0.5} V${under + 1}` : '');
  const buttons = [...band.buttons];
  const holes: Hole[] = [];
  if (d.closure === 'extended') {
    band.pieces.splice(1, 0, {
      d: `M${p(300 + waist, top)} Q${p(330, top + 1.6)} 278,${n(top + 1.6)} L269,${n(mid + 1)} L278,${n(under + 0.6)} Q${p(330, under + 1.6)} ${p(300 + waist + 0.5, under)} Z`,
      lines: '', vol: -1,
    });
    buttons.push({ x: 281, y: mid + 1, r: 3 });
    holes.push({ x: 281, y: mid + 1, length: 9, upright: false });
  }

  return {
    panels: [{ d: h.d, vol: 0, folds }, { d: mirrorPath(h.d), vol: 1, folds: folds.map(flip) }],
    volumes: [`${h.d} ${mirrorPath(h.hips)}`, `${mirrorPath(h.d)} ${h.hips}`],
    seams: seams.filter(Boolean).join(' '), stitch: [...stitch, ...hems(f, h.ho, h.hi).stitch].filter(Boolean).join(' '),
    pieces: [...band.pieces, ...turnUps(f, h.ho, h.hi), ...hems(f, h.ho, h.hi).pieces],
    buttons, holes,
  };
}

function back(f: Frame): TrouserViewGeo {
  const { d, top, under, waist } = f;
  const h = half(f);
  const folds: Crease[] = [
    { x: h.cx, y: (FORK + 40 + HEM) / 2, angle: Math.PI / 2, length: HEM - FORK - 40, width: 7, amp: 1.8 },
    // the cloth breaks under the seat and behind the knee
    { x: h.cx + 6, y: FORK + 22, angle: 0.2, length: 66, width: 18, amp: 1.7 },
    { x: h.cx, y: KNEE + 12, angle: -0.1, length: f.knee * 0.6, width: 15, amp: -1.3 },
    { x: h.cx, y: HEM - 26 - f.turnUp, angle: 0.06, length: f.hem * 0.7, width: 13, amp: 1.2 },
    // the fullness of the seat
    { x: 300 - f.hip * 0.5, y: HIP + 6, angle: Math.PI / 2, length: 70, width: 50, amp: 4 },
  ];
  // The seat seam, and a dart each side that shapes the cloth into the waist.
  const dart = `M${p(300 - 40, under)} v46`;
  const seams: string[] = [`M300,${under} V${FORK}`, dart, mirrorPath(dart)];

  // Back pockets: a jetted slit, with a button beneath it if asked for. One pocket goes on the wearer's right.
  const pieces: Piece[] = [];
  const buttons: Dot[] = [];
  const holes: Hole[] = [];
  const y = under + 60;
  const where = d.backPocket === 'two' ? [254, 346] : d.backPocket === 'one' ? [346] : [];
  for (const x of where) {
    pieces.push({ d: `M${p(x - 26, y)} h52 v6 h-52 Z`, lines: `M${p(x - 26, y + 3)} h52`, vol: x < 300 ? 0 : 1 });
    if (d.backPocketStyle === 'button') {
      buttons.push({ x, y: y + 14, r: 3 });
      holes.push({ x, y: y + 9.5, length: 7, upright: true });
    }
  }

  const band = waistband(f, [300 - waist + 10, 264, 300, 336, 300 + waist - 10], `M300,${top + 0.5} V${under + 1}`);
  return {
    panels: [{ d: h.d, vol: 0, folds }, { d: mirrorPath(h.d), vol: 1, folds: folds.map(flip) }],
    volumes: [`${h.d} ${mirrorPath(h.hips)}`, `${mirrorPath(h.d)} ${h.hips}`],
    seams: seams.join(' '), stitch: hems(f, h.ho, h.hi).stitch.join(' '),
    pieces: [...pieces, ...band.pieces, ...turnUps(f, h.ho, h.hi), ...hems(f, h.ho, h.hi).pieces],
    buttons: [...buttons, ...band.buttons], holes,
  };
}

/** From the wearer's left, front to the right: the side seam, the pocket, and whatever is on the waistband at the hip. */
function side(f: Frame): TrouserViewGeo {
  const { d, top, under } = f;
  const wf = f.d.rise === 'high' ? 50 : 53, wb = wf + 4;
  const kx = 304, hx = 307;
  // From the side the flat of the leg faces the viewer, so it is wider than from the front.
  const knee = f.knee * 1.2, hem = f.hem * 1.2;
  const kf = kx + knee / 2, kb = kx - knee / 2, hf = hx + hem / 2, hb = hx - hem / 2;
  const seat = 300 - 70 - (f.hip - 92) * 0.8;
  // Down the front, along the hem (a little lower at the heel), and up over the seat to the back of the waistband.
  const outline = `M${p(300 - wb, top - 4)} L${p(300 + wf, top + 2)} C${p(300 + wf + 6, top + 50)} ${p(362, HIP)} ${p(360, FORK)} ` +
    `C${p(358, FORK + 70)} ${p(kf + 2, KNEE - 80)} ${p(kf, KNEE)} C${p(kf, KNEE + 70)} ${p(hf, HEM - 90)} ${p(hf, HEM - 2)} L${p(hb, HEM + 2)} ` +
    `C${p(hb, HEM - 90)} ${p(kb, KNEE + 70)} ${p(kb, KNEE)} C${p(kb - 4, KNEE - 70)} ${p(seat + 8, FORK + 44)} ${p(seat + 2, FORK - 8)} ` +
    `C${p(seat - 8, HIP + 12)} ${p(seat - 2, HIP - 40)} ${p(300 - wb - 6, top + 44)} C${p(300 - wb - 2, top + 24)} ${p(300 - wb, top + 10)} ${p(300 - wb, top - 4)} Z`;
  /** The waistband slopes down a little towards the front. */
  const bandTop = (x: number) => top - 4 + ((x - (300 - wb)) * 6) / (wb + wf);
  const mid = bandTop(301) + BAND / 2;

  const seams: string[] = [`M301,${n(bandTop(301) + BAND)} C303,${HIP} 300,${FORK} ${p(kx - 1, KNEE)} L${p(hx - 1, HEM)}`];
  const stitch: string[] = [];
  const y0 = under, y1 = under + 86;
  if (d.frontPocket === 'slant') {
    seams.push(`M332,${n(y0 + 1)} L302.5,${y1}`);
    stitch.push(`M335.5,${n(y0 + 1.4)} L305.5,${y1 - 2}`);
  } else if (d.frontPocket === 'frog') {
    seams.push(`M${p(300 + wf - 3, y0 + 2)} Q${p(334, y0 + 46)} 302,${y0 + 50}`);
    stitch.push(`M${p(300 + wf + 0.5, y0 + 5)} Q${p(336, y0 + 49.5)} 302,${n(y0 + 53.5)}`);
  } else {
    // The opening is the side seam itself, closed top and bottom by a bar tack.
    seams.push(`M297.5,${y0 + 12} h8 M297.5,${y1} h8`);
    stitch.push(`M304,${y0 + 14} C305.6,${y0 + 40} 304.6,${y0 + 64} 303.4,${y1 - 2}`);
  }

  const pieces: Piece[] = [{
    d: `M${p(300 - wb, top - 4)} L${p(300 + wf, top + 2)} L${p(300 + wf + 2, under + 2)} L${p(300 - wb - 1.5, under - 4)} Z`,
    lines: '', vol: -1,
  }];
  const buttons: Dot[] = [];
  if (d.waist === 'loops') {
    pieces.push({ d: [300 - wb + 16, 301, 300 + wf - 14].map((x) => `M${p(x - 3, bandTop(x) - 2.5)} h6 v${BAND + 5.5} h-6 Z`).join(' '), lines: '', vol: -1 });
  } else if (d.waist === 'adjusters') {
    // A strap sewn on behind the side seam, drawn through a buckle in front of it.
    pieces.push({ d: `M278,${n(mid - 6)} H318 Q324,${n(mid)} 318,${n(mid + 5)} H278 Z`, lines: `M281,${n(mid - 4)} V${n(mid + 3)}`, vol: -1 });
    pieces.push({ d: `M298,${n(mid - 8.5)} h9.5 v16.5 h-9.5 Z M300.4,${n(mid - 6)} v11.5 h4.7 v-11.5 Z`, lines: '', vol: -1, metal: true });
  } else {
    pieces.push({ d: `M280,${n(mid - 6)} H314 L323,${n(mid)} L314,${n(mid + 5.4)} H280 Z`, lines: `M283,${n(mid - 4)} V${n(mid + 3.4)}`, vol: -1 });
    buttons.push({ x: 311, y: mid, r: 3 });
  }
  if (!f.turnUp) {
    // The plain hem follows the bottom of the leg, a little lower at the heel.
    pieces.push({
      d: `M${p(hb - 0.7, HEM - HEM_DEPTH + 2)} L${p(hf + 0.7, HEM - HEM_DEPTH - 2)} L${p(hf + 0.7, HEM - 1.6)} L${p(hb - 0.7, HEM + 2.4)} Z`,
      lines: '', vol: 0,
    });
    stitch.push(`M${p(hb + 1.5, HEM - HEM_DEPTH + 4.4)} L${p(hf - 1.5, HEM - HEM_DEPTH + 0.8)}`);
  }
  if (f.turnUp) {
    pieces.push({
      d: `M${p(hb - 1.5, HEM - f.turnUp + 2)} L${p(hf + 1.5, HEM - f.turnUp - 2)} L${p(hf + 1.5, HEM - 1.5)} L${p(hb - 1.5, HEM + 2.5)} Z`,
      lines: '', vol: 0,
    });
  }

  return {
    panels: [{
      d: outline, vol: 0,
      folds: [
        { x: kx + knee * 0.2, y: KNEE - 8, angle: 0.3, length: knee * 0.5, width: 15, amp: 1.3 },
        { x: kx - knee * 0.25, y: KNEE + 16, angle: -0.4, length: knee * 0.45, width: 13, amp: -1.5 },
        { x: hx + hem * 0.18, y: HEM - 30 - f.turnUp, angle: 0.22, length: hem * 0.6, width: 13, amp: 1.6 },
        { x: seat + 34, y: FORK + 10, angle: 0.55, length: 52, width: 17, amp: 1.7 },
      ],
    }],
    volumes: [outline],
    seams: seams.join(' '), stitch: stitch.join(' '),
    pieces, buttons, holes: [],
  };
}
