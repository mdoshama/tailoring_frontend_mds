import { ShirtDesign } from './shirt-options';

/**
 * Shirt pattern geometry, in the same drawing space as the jacket (600 units wide, centre line at x = 300),
 * so both garments share one stage and one camera. Paths for a sleeve, a cuff and a collar leaf are drawn
 * for the viewer's left; mirror them about x = 300 for the other side.
 * A man's shirt buttons left over right, so the wearer's left front (the viewer's right) lies on top.
 */
interface Fit { chest: number; waist: number; hip: number; sleeve: number; /** Seen from the side: half the depth of the body at the chest and at the waist. */ deep: number; hollow: number }

/** Where the side seam lies (x, on the viewer's left) at the chest, waist and hip, and how much the sleeve is narrowed. */
const FITS: Record<string, Fit> = {
  slim: { chest: 187, waist: 197, hip: 189, sleeve: 3, deep: 58, hollow: 51 },
  tailored: { chest: 183, waist: 189, hip: 181, sleeve: 0, deep: 62, hollow: 57 },
  classic: { chest: 178, waist: 180, hip: 174, sleeve: -3, deep: 66, hollow: 65 },
};

// The shirt is drawn as it hangs on a form: sloping shoulders, and sleeves that fall a little away from the body.
/** Where the shoulder seam meets the collar, the shoulder point, and the height of the underarm. */
const NX = 256, NY = 118, SX = 158, SY = 148, UY = 262;
/** The collar button: where the two fronts meet under the collar. */
const BUTTON_Y = 141;
const CUFF_TOP = 490;

export interface Dot { x: number; y: number; r: number }
/** A buttonhole: a short bar of close stitches centred on (x, y), upright or lying across. */
export interface Hole { x: number; y: number; length: number; upright: boolean }
/** Where a monogram is sewn: centre x, baseline y, letter height and the widest it may be. */
export interface MonoSpot { x: number; y: number; size: number; width: number }

export interface CollarGeo {
  /** The inside of the shirt at the back of the neck, seen through the open neck. */
  inside: string;
  /** The inside of the collar's band, standing round the back of the neck. */
  insideBand: string;
  /** The stand at the front, where it shows: the whole collar on a band or wing collar. */
  stand: string;
  /** Band collar: the end of the band that laps over the other and buttons at the throat. */
  standTop: string;
  /** The row of stitching just inside the edge of a band or wing collar, on each of the two pieces above. */
  standStitch: string;
  standTopStitch: string;
  /** One leaf of a turn-down collar, or one wing; empty on a band collar. */
  leaf: string;
  /** The line of stitching just inside the leaf's edge. */
  stitch: string;
  /** Button-down only: the button that holds the point. */
  pointButton: Dot | null;
  /** The collar as seen from behind. */
  back: string;
  backCrease: string;
}

export interface CuffGeo {
  /** The cuff band; empty on a short sleeve. */
  band: string;
  /** French and cocktail cuffs: the part folded back over the band. */
  turnBack: string;
  stitch: string;
  /** The edge where the cuff laps over and fastens. */
  edge: string;
  buttons: Dot[];
  holes: Hole[];
  /** French cuffs: the two slits the cufflink passes through. */
  linkHoles: Hole[];
  /** Back view: the opening above the cuff, and its small button. */
  gauntlet: string;
  gauntletButton: Dot | null;
}

export interface ShirtGeo {
  /** Bottom of the shirt at the centre front. */
  hem: number;
  body: string;
  /** The body from behind: the same outline, with the higher neckline of the back. */
  bodyBack: string;
  /** The body as the light sees it: square across the shoulders, so that the slope of the shoulder is not shaded as a fold. */
  bodyVolume: string;
  hemStitch: string;
  /** Where the yoke comes over the shoulder onto the front. */
  yokeFront: string;
  sleeve: string;
  /** Short sleeves: the stitched hem. */
  sleeveHem: string;
  /** Soft folds where the sleeve gathers into the cuff. */
  sleevePleats: string;
  cuff: CuffGeo;
  collar: CollarGeo;
  /** The front band (standard placket) or fly (hidden buttons); empty on a plain front. */
  placket: string;
  placketStitch: string;
  /** Plain front: the edge of the top front. */
  frontEdge: string;
  /** Front buttons from the collar down. A hidden front shows the collar button only. */
  buttons: Dot[];
  holes: Hole[];
  pocket: string;
  pocketHem: string;
  monogram: MonoSpot | null;
  back: { yoke: string; yokeSeam: string; pleats: string; darts: string };
  side: SideGeo;
}

/** The shirt from the wearer's left, front to the right: the collar in profile, and the hem rising to the side seam. */
export interface SideGeo {
  body: string;
  hemStitch: string;
  /** The side seam, and where the yoke crosses the shoulder. */
  seam: string;
  yoke: string;
  sleeve: string;
  sleeveHem: string;
  sleevePleats: string;
  cuff: CuffGeo;
  /** The collar's band, and the leaf that folds over it (a wing on a wing collar; empty on a band collar). */
  stand: string;
  leaf: string;
  stitch: string;
  pointButton: Dot | null;
  monogram: MonoSpot | null;
}

const n = (v: number) => (Math.round(v * 10) / 10).toString();
const p = (x: number, y: number) => `${n(x)},${n(y)}`;

export function buildShirtGeometry(d: ShirtDesign): ShirtGeo {
  const f = FITS[d.fit] ?? FITS['tailored'];
  const short = d.sleeve === 'short';
  const straight = d.hem === 'straight';
  const side = straight ? 548 : 505;
  const hem = straight ? 554 : 578;
  const L = (x: number) => x, R = (x: number) => 600 - x;

  // Shoulder, armhole, the side seam drawn in at the waist, then the hem; and the other half walked backwards.
  const down = `L${p(SX, SY)} C${p(SX + 10, 176)} ${p(f.chest - 2, 222)} ${p(f.chest, UY)} ` +
    `C${p(f.chest + 1, 306)} ${p(f.waist, 330)} ${p(f.waist, 376)} C${p(f.waist, 436)} ${p(f.hip, 470)} ${p(f.hip, side)} `;
  const tail = straight
    ? `Q${p(f.hip, hem)} ${p(f.hip + 6, hem)} L${p(R(f.hip + 6), hem)} Q${p(R(f.hip), hem)} ${p(R(f.hip), side)} `
    : `C${p(f.hip + 2, 550)} ${p(232, hem)} ${p(300, hem)} C${p(368, hem)} ${p(R(f.hip + 2), 550)} ${p(R(f.hip), side)} `;
  const up = `C${p(R(f.hip), 470)} ${p(R(f.waist), 436)} ${p(R(f.waist), 376)} C${p(R(f.waist), 330)} ${p(R(f.chest + 1), 306)} ${p(R(f.chest), UY)} ` +
    `C${p(R(f.chest - 2), 222)} ${p(R(SX + 10), 176)} ${p(R(SX), SY)} L${p(R(NX), NY)} `;
  /** `dip`: how far the neckline falls at the centre. The front opens down to the collar button; the back stays high. */
  const outline = (dip: number) => `M${p(NX, NY)} ${down}${tail}${up}Q300,${n(2 * dip - NY)} ${p(NX, NY)} Z`;
  const body = outline(BUTTON_Y + 1);
  const hemStitch = straight
    ? `M${p(f.hip + 4, hem - 5)} H${n(R(f.hip + 4))}`
    : `M${p(f.hip + 2, side - 2)} C${p(f.hip + 5, 546)} ${p(234, hem - 5)} ${p(300, hem - 5)} C${p(366, hem - 5)} ${p(R(f.hip + 5), 546)} ${p(R(f.hip + 2), side - 2)}`;

  // The sleeve is set into the armhole and falls away from the body: out to the elbow, then straight to the cuff.
  // A slim fit has a narrower sleeve.
  const w = f.sleeve;
  const armhole = `C${p(f.chest + 2, 222)} ${p(SX + 14, 176)} ${p(SX + 3, SY - 3)} Z`;
  const underarm = `C${p(f.chest - 3, 296)} ${p(f.chest + 3, 280)} ${p(f.chest + 4, UY + 2)} `;
  const sleeve = short
    ? `M${p(SX + 3, SY - 3)} C${p(SX - 18, SY + 4)} ${p(118, 214)} ${p(101 + w, 284)} Q${p(136, 304)} ${p(175 - w, 312)} ${underarm}${armhole}`
    : `M${p(SX + 3, SY - 3)} C${p(SX - 18, SY + 4)} ${p(130, 222)} ${p(123 + w / 2, 290)} C${p(116 + w / 2, 350)} ${p(101 + w, 404)} ${p(101 + w, 452)} ` +
      `C${p(101 + w, 470)} ${p(102 + w, 482)} ${p(105 + w, CUFF_TOP + 2)} L${p(157 - w, CUFF_TOP + 4)} ` +
      `C${p(160 - w, 450)} ${p(165 - w, 390)} ${p(174 - w / 2, 330)} ${underarm}${armhole}`;
  const sleeveHem = short ? `M${p(103 + w, 278)} Q${p(138, 298)} ${p(177 - w, 306)}` : '';
  const cx0 = 108 + w, cx1 = 154 - w;
  const sleevePleats = short ? '' : `M${p(cx0 + 16, CUFF_TOP + 3)} v-14 M${p(cx0 + 23, CUFF_TOP + 4)} v-12`;

  const cuff = buildCuff(d, cx0, cx1, CUFF_TOP);
  const collar = buildCollar(d);

  // Front: the collar button, then six more about nine centimetres apart.
  const last = hem - (straight ? 34 : 52);
  const rows: number[] = [];
  for (let y = BUTTON_Y + 45; y <= last; y += 58) rows.push(y);
  // A band collar buttons on the band itself, a little above where a turn-down collar's button sits.
  const standing = d.collar === 'band' || d.collar === 'wing';
  const buttonY = d.collar === 'band' ? BUTTON_Y - 4.5 : BUTTON_Y;
  const collarButton: Dot = { x: 300, y: buttonY, r: 2.8 };
  const hidden = d.front === 'hidden';
  const noCollarButton = d.collar === 'wing';
  const buttons: Dot[] = [...(noCollarButton ? [] : [collarButton]), ...(hidden ? [] : rows.map((y) => ({ x: 300, y, r: 3.3 })))];
  const holes: Hole[] = [
    ...(noCollarButton ? [] : [{ x: 300, y: buttonY, length: 8.5, upright: false }]),
    ...(hidden ? [] : rows.map((y) => ({ x: 300, y, length: 9.5, upright: true }))),
  ];
  const band = d.front === 'placket' ? 10.5 : 12;
  // The front starts under the collar: below the band of a standing collar.
  const top = standing ? BUTTON_Y + 5 : BUTTON_Y - 3;
  const placket = d.front === 'plain' ? '' : `M${n(300 - band)},${top} H${n(300 + band)} V${hem + 4} H${n(300 - band)} Z`;
  const placketStitch = d.front === 'placket'
    ? `M${n(300 - band + 2.6)},${top} V${hem} M${n(300 + band - 2.6)},${top} V${hem}`
    : d.front === 'hidden' ? `M${n(300 + band - 3)},${top} V${hem}` : '';
  const frontEdge = d.front === 'plain' ? `M310.5,${top} V${hem}` : '';

  const hasPocket = d.pocket === 'one';
  const pocket = hasPocket ? 'M342,252 h50 v46 l-25,12 l-25,-12 Z' : '';
  const pocketHem = hasPocket ? 'M343,261 h48' : '';

  let monogram: MonoSpot | null = null;
  if (d.monogram) {
    if (d.monoPlace === 'cuff' && !short) {
      // Beside the button, towards the back of the wrist, just above the cuff's lower edge.
      monogram = { x: R(cx0 + 33), y: CUFF_TOP + (d.cuff === 'barrel1' ? 34 : 39), size: 5.8, width: 20 };
    } else if (d.monoPlace === 'waist') {
      monogram = { x: 352, y: 444, size: 8, width: 44 };
    } else {
      monogram = hasPocket ? { x: 367, y: 282, size: 7.5, width: 40 } : { x: 367, y: 284, size: 8, width: 44 };
    }
  }

  const yokeY = 188;
  // The armhole at the height of the yoke seam.
  const yokeX = SX + 13;
  return {
    hem, body, bodyBack: outline(NY - 6),
    bodyVolume: `${body} M${SX},${NY - 8} H${R(SX)} V${SY + 8} H${SX} Z`, hemStitch,
    yokeFront: `M${p(NX - 8, NY + 6)} L${p(SX + 5, SY + 14)}`,
    sleeve, sleeveHem, sleevePleats, cuff, collar,
    placket, placketStitch, frontEdge, buttons, holes, pocket, pocketHem, monogram,
    back: {
      yoke: `M${p(NX, NY)} L${p(SX, SY)} Q${p(SX + 7, 168)} ${p(yokeX, yokeY)} L${p(R(yokeX), yokeY)} Q${p(R(SX + 7), 168)} ${p(R(SX), SY)} L${p(R(NX), NY)} L${p(R(NX - 4), NY - 18)} Q300,${NY - 30} ${p(NX - 4, NY - 18)} Z`,
      yokeSeam: `M300,${NY - 20} V${yokeY}`,
      pleats: d.back === 'side' ? `M216,${yokeY} v34 M384,${yokeY} v34`
        : d.back === 'box' ? `M291,${yokeY} L293,${yokeY + 150} M309,${yokeY} L307,${yokeY + 150}` : '',
      darts: d.back === 'darts' ? 'M250,284 Q256,386 250,492 M350,284 Q344,386 350,492' : '',
    },
    side: buildSide(d, f, side, hem),
  };
}

function buildSide(d: ShirtDesign, f: Fit, side: number, hem: number): SideGeo {
  const short = d.sleeve === 'short';
  const straight = d.hem === 'straight';
  const w = f.sleeve;
  const bx = 300 - f.deep, fx = 300 + f.deep, bw = 300 - f.hollow, fw = 300 + f.hollow;
  // Down the back (rounded at the shoulder blades, hollow at the waist), along the hem, and up the front.
  const back = `M270,104 C250,116 ${n(bx - 4)},160 ${p(bx - 2, 226)} C${p(bx, 290)} ${p(bw, 330)} ${p(bw, 384)} C${p(bw, 440)} ${p(bx + 2, 480)} ${p(bx + 2, hem - 8)} `;
  // Rounded tails hang at the front and the back, and the hem climbs to the side seam between them.
  const tails = straight
    ? `Q${p(bx + 2, hem)} ${p(bx + 8, hem)} L${p(fx - 8, hem)} Q${p(fx - 2, hem)} ${p(fx - 2, hem - 8)} `
    : `Q${p(bx + 3, hem)} ${p(bx + 14, hem - 1)} C${p(282, hem - 8)} ${p(296, side + 30)} ${p(300, side)} C${p(304, side + 30)} ${p(318, hem - 8)} ${p(fx - 14, hem - 1)} Q${p(fx - 3, hem)} ${p(fx - 2, hem - 8)} `;
  const front = `C${p(fx - 2, 480)} ${p(fw, 440)} ${p(fw, 384)} C${p(fw, 330)} ${p(fx + 2, 300)} ${p(fx + 1, 236)} C${p(fx, 190)} 344,156 334,134 C316,113 292,101 270,104 Z`;
  const hemStitch = straight
    ? `M${p(bx + 6, hem - 5)} H${n(fx - 6)}`
    : `M${p(bx + 12, hem - 6)} C${p(280, hem - 13)} ${p(294, side + 27)} ${p(300, side - 6)} C${p(306, side + 27)} ${p(320, hem - 13)} ${p(fx - 12, hem - 6)}`;

  // The sleeve hangs from the shoulder over the side of the body, a little forward at the wrist.
  const cap = 'C339,236 334,162 300,140 Z';
  const sleeve = short
    ? `M300,140 C276,142 265,172 264,212 L${p(263 + w, 296)} Q302,307 ${p(342 - w, 298)} ${cap}`
    : `M300,140 C276,142 265,172 264,212 C263,300 ${p(268 + w, 400)} ${p(276 + w, 452)} L${p(279 + w, CUFF_TOP + 2)} L${p(331 - w, CUFF_TOP + 4)} ` +
      `C${p(336 - w, 440)} ${p(341 - w, 360)} 340,296 ${cap}`;
  const cx0 = 282 + w, cx1 = 328 - w;

  // The collar in profile: the band is high at the back of the neck and falls to the collar button at the front.
  // A band collar's front corner is rounded; a wing collar stands taller and its front corner is folded away.
  const stand = d.collar === 'band' ? 'M266,82 C290,84 316,98 333,115 Q339.5,121 338.6,128 L336,139 C314,122 292,109 269,107 Z'
    : d.collar === 'wing' ? 'M265,73 C290,76 316,92 327,103 L340,134 L336.5,140 C314,122 292,109 269,107 Z'
      : 'M266,82 C290,84 318,100 338,120 L335,138 C314,121 292,109 269,107 Z';
  const TIPS: Record<string, [number, number]> = {
    spread: [322, 160], cutaway: [302, 150], point: [339, 175], buttondown: [335, 172], club: [324, 160],
  };
  let leaf = '', stitch = '';
  let pointButton: Dot | null = null;
  if (d.collar === 'wing') {
    leaf = 'M327,103 L340,134 L321,134.5 Z';
  } else if (d.collar !== 'band') {
    const [tx, ty] = TIPS[d.collar] ?? TIPS['spread'];
    const sag = d.collarFeel === 'soft' ? 9 : 5;
    // From the fold round the neck, down the front edge to the point, and back along the lower edge.
    const edge = (inset: number): string => {
      const point = d.collar === 'club'
        ? `L${p(tx + 7 - inset * 0.5, ty - 8 - inset * 0.3)} Q${p(tx, ty + 2 - inset * 1.4)} ${p(tx - 10 + inset * 0.5, ty - 3 - inset)} `
        : `L${p(tx + inset * 0.5, ty - inset * 1.3)} `;
      return `${point}Q${p((tx + 262) / 2, (ty + 116) / 2 + sag - inset)} ${p(262 + inset, 116 - inset)}`;
    };
    leaf = `M264,80 C290,81 320,97 340,121 ${edge(0)} Z`;
    stitch = `M${p(338, 123.5)} ${edge(2.6)}`;
    pointButton = d.collar === 'buttondown' ? { x: tx - 3, y: ty - 8, r: 2.3 } : null;
  }

  return {
    body: back + tails + front, hemStitch,
    seam: `M300,${UY + 8} C302,330 297,430 ${p(300, straight ? hem : side)}`,
    yoke: `M${p(bx - 1, 190)} L268,196 M316,121 L326,158`,
    sleeve,
    sleeveHem: short ? `M${p(263 + w, 289)} Q302,300 ${p(342 - w, 291)}` : '',
    sleevePleats: short ? '' : `M${p(cx0 + 16, CUFF_TOP + 3)} v-14 M${p(cx0 + 23, CUFF_TOP + 4)} v-12`,
    cuff: buildCuff(d, cx0, cx1, CUFF_TOP),
    stand, leaf, stitch, pointButton,
    // The left cuff faces the viewer, so its monogram shows.
    monogram: d.monogram && d.monoPlace === 'cuff' && !short
      ? { x: cx0 + 32, y: CUFF_TOP + (d.cuff === 'barrel1' ? 34 : 39), size: 5.8, width: 20 } : null,
  };
}

function buildCollar(d: ShirtDesign): CollarGeo {
  // Nobody is in the shirt: through the open neck the back of the shirt shows, with the collar's band standing round it.
  const inside = `M250,86 Q300,66 350,86 C344,114 324,134 300,${BUTTON_Y + 2} C276,134 256,114 250,86 Z`;
  const insideBand = 'M250,85 Q300,66 350,85 L347,101 Q300,84 253,101 Z';
  if (d.collar === 'band') {
    // A band about 3.5 cm high, the same all round. Its ends lap left over right and button at the throat;
    // the end on top has rounded corners.
    return {
      inside, insideBand, leaf: '', stitch: '', pointButton: null,
      stand: 'M249,85 C262,108 282,123 305,126 L305,147.5 C282,145 262,132 252,112 Z',
      standStitch: 'M251.6,91 C264,111 283,125.4 305,128.6',
      standTop: 'M351,85 C338,108 318,123 299,126 Q291.5,126.5 291.5,133 L291.5,141 Q291.5,147.5 299,147.5 C318,145 338,132 348,112 Z',
      standTopStitch: 'M348.4,91 C336,111 317,125.4 299.5,128.6 Q294,129 294,134 L294,140 Q294,145 299.5,145',
      back: 'M251,84 Q300,71 349,84 L351,105 Q300,118 249,105 Z', backCrease: '',
    };
  }
  if (d.collar === 'wing') {
    // A tall, stiff band whose two ends meet edge to edge at the throat. The top corner of each end is
    // folded outwards and pressed flat: those are the wings, which sit behind the bow tie.
    const half = 'M247,78 C257,98 270,110 283,115 L299.4,142 L299.4,147.5 C282,145 262,132 252,112 Z';
    const other = 'M353,78 C343,98 330,110 317,115 L300.6,142 L300.6,147.5 C318,145 338,132 348,112 Z';
    return {
      inside: `M248,80 Q300,58 352,80 C346,112 324,134 300,${BUTTON_Y + 2} C276,134 254,112 248,80 Z`,
      insideBand: 'M248,79 Q300,57 352,79 L349,100 Q300,80 251,100 Z',
      stand: `${half} ${other}`,
      standStitch: 'M249.8,84 C259,100.5 270.5,112 282,117 M350.2,84 C341,100.5 329.5,112 318,117',
      standTop: '', standTopStitch: '',
      // The wing: the folded corner, from the fold on the band's top edge to its point and back to the front edge.
      // It points outwards and down, as a pressed wing does.
      leaf: 'M283,115 L299.4,142 L266,137 Z',
      stitch: 'M281.4,119.6 L270.6,135.2 L293.4,138.6',
      pointButton: null,
      back: 'M249,77 Q300,63 351,77 L353,105 Q300,118 247,105 Z', backCrease: '',
    };
  }
  // A turn-down collar: each leaf folds over the band and falls from the side of the neck to its point.
  const TIPS: Record<string, [number, number]> = {
    spread: [260, 160], cutaway: [243, 150], point: [280, 178], buttondown: [275, 174], club: [266, 160],
  };
  const [tx, ty] = TIPS[d.collar] ?? TIPS['spread'];
  const soft = d.collarFeel === 'soft';
  const club = d.collar === 'club';
  // A soft collar rolls: its front edge and its lower edge both curve.
  const bow = soft ? 5 : 1.2;
  const sag = soft ? 9 : 5;
  const fx = 298, fy = BUTTON_Y - 2, ex = 240, ey = 124;
  /** The leaf's edge from the collar button round the point to the side of the neck, `inset` units inside it. */
  const edge = (inset: number): string => {
    const front = p((fx + tx) / 2 + bow - inset, (fy + ty) / 2 + bow * 0.4);
    const low = p((tx + ex) / 2 - 4 + inset * 0.4, (ty + ey) / 2 + sag - inset);
    const point = club
      ? `Q${front} ${p(tx + 8 - inset * 0.6, ty - 6 - inset * 0.4)} Q${p(tx, ty + 2 - inset * 1.4)} ${p(tx - 9 + inset * 0.6, ty - 3 - inset)} `
      : `Q${front} ${p(tx + inset * 0.6, ty - inset * 1.3)} `;
    return `${point}Q${low} ${p(ex + inset, ey - inset * 0.6)}`;
  };
  return {
    inside, insideBand, standTop: '', standStitch: '', standTopStitch: '',
    // The band shows only in the small gap where the two leaves meet at the collar button.
    stand: `M291,${BUTTON_Y - 6} Q300,${BUTTON_Y - 1} 309,${BUTTON_Y - 6} L305,${BUTTON_Y + 7} L295,${BUTTON_Y + 7} Z`,
    leaf: `M251,83 C257,107 274,130 ${p(fx, fy)} ${edge(0)} Q236,101 251,83 Z`,
    stitch: `M${p(fx - 3, fy + 2.2)} ${edge(2.6)}`,
    pointButton: d.collar === 'buttondown' ? { x: tx + 4, y: ty - 7, r: 2.3 } : null,
    back: 'M250,82 Q300,68 350,82 L362,121 Q300,140 238,121 Z',
    backCrease: 'M252,86 Q300,73 348,86',
  };
}

function buildCuff(d: ShirtDesign, x0: number, x1: number, top: number): CuffGeo {
  const none: CuffGeo = { band: '', turnBack: '', stitch: '', edge: '', buttons: [], holes: [], linkHoles: [], gauntlet: '', gauntletButton: null };
  if (d.sleeve === 'short') {
    return none;
  }
  const deep = d.cuff === 'barrel1' ? 40 : d.cuff === 'barrel2' ? 46 : 50;
  const y0 = top + 3, y1 = y0 + deep;
  const edgeX = x0 + 12;
  const corner = d.cuff === 'barrel2' ? 'mitre' : d.cuff === 'barrel1' || d.cuff === 'cocktail' ? 'round' : 'square';
  const c = 6.5;
  // The band wraps the wrist; its two lower corners take the cuff's shape.
  const lower = corner === 'round'
    ? `L${p(x1, y1 - c)} Q${p(x1, y1)} ${p(x1 - c, y1)} L${p(x0 + c, y1 - 1)} Q${p(x0, y1 - 1)} ${p(x0, y1 - 1 - c)}`
    : corner === 'mitre'
      ? `L${p(x1, y1 - c)} L${p(x1 - c, y1)} L${p(x0 + c, y1 - 1)} L${p(x0, y1 - 1 - c)}`
      : `L${p(x1, y1)} L${p(x0, y1 - 1)}`;
  const band = `M${p(x0, y0)} L${p(x1, y0 + 2)} ${lower} Z`;
  const inset = 2.4;
  const stitch = `M${p(x0 + inset, y0 + inset)} L${p(x1 - inset, y0 + 2 + inset)} L${p(x1 - inset, y1 - inset - (corner === 'square' ? 0 : c * 0.5))} ` +
    `L${p(x1 - inset - (corner === 'square' ? 0 : c * 0.5), y1 - inset)} L${p(x0 + inset + (corner === 'square' ? 0 : c * 0.5), y1 - 1 - inset)} ` +
    `L${p(x0 + inset, y1 - 1 - inset - (corner === 'square' ? 0 : c * 0.5))} Z`;
  const edge = `M${p(edgeX, y0 + 0.5)} V${n(y1 - 1)}`;
  const mid = (y0 + y1) / 2;
  const bx = edgeX + 7.5;
  let buttons: Dot[] = [];
  let linkHoles: Hole[] = [];
  let turnBack = '';
  if (d.cuff === 'barrel1') {
    buttons = [{ x: bx, y: mid + 1, r: 2.9 }];
  } else if (d.cuff === 'barrel2') {
    buttons = [{ x: bx, y: mid - 9, r: 2.9 }, { x: bx, y: mid + 10, r: 2.9 }];
  } else if (d.cuff === 'french') {
    // Folded back on itself, so its lower edge is a soft fold, and held by a link through both layers.
    linkHoles = [{ x: edgeX + 5, y: mid + 6, length: 6, upright: false }];
    turnBack = `M${p(x0 - 1, y0 + 5)} L${p(x1 + 1, y0 + 7)} L${p(x1 + 1, y1 - 2)} Q${p((x0 + x1) / 2, y1 + 3)} ${p(x0 - 1, y1 - 3)} Z`;
  } else {
    // Cocktail: the turn-back is cut away in a curve and fastens with two buttons.
    buttons = [{ x: bx - 1, y: y0 + 10, r: 2.7 }, { x: bx - 1, y: y0 + 21, r: 2.7 }];
    turnBack = `M${p(x0 - 1, y0 + 4)} L${p(edgeX + 2, y0 + 4.5)} Q${p(edgeX + 15, y0 + 9)} ${p(x1 + 1, y0 + 27)} L${p(x1 + 1, y1 - 2)} Q${p((x0 + x1) / 2, y1 + 3)} ${p(x0 - 1, y1 - 3)} Z`;
  }
  const holes: Hole[] = buttons.map((b) => ({ x: b.x, y: b.y, length: 8, upright: false }));
  return {
    band, turnBack, stitch, edge, buttons, holes, linkHoles,
    gauntlet: `M${p(x0 + 20, y0)} v-36`,
    gauntletButton: { x: x0 + 20, y: y0 - 18, r: 2.2 },
  };
}
