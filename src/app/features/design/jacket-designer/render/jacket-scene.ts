import { Geo, Keyhole } from '../jacket-geometry';
import { Cloth, JacketDesign, Lining, View } from '../jacket-options';

/** A cloth as the renderer weaves it. Colours are linear RGB. */
export interface Material {
  base: Rgb; accent: Rgb;
  /** 0 solid 1 twill 2 pinstripe 3 chalkstripe 4 herringbone 5 windowpane 6 birdseye 7 fleck 8 linen 9 satin 10 poplin 11 lining stripe 12 lining dot 13 oxford 14 end-on-end 15 bengal stripe 16 gingham 99 pencil sketch */
  pattern: number;
  /** Threads per centimetre. */
  threads: number;
  fuzz: number; sheen: number; spec: number; gloss: number;
  /** Real cloth photo: drawn in place of the generated weave, repeated every photoCm centimetres. */
  photo?: string; photoCm?: number;
}
export type Rgb = readonly [number, number, number];

export interface Fold { x: number; y: number; angle: number; length: number; width: number; amp: number }
export interface Roll { ax: number; ay: number; bx: number; by: number; side: number; amp: number; radius: number }

/** One piece of the garment, drawn back to front. */
export interface Layer {
  /** Paints the piece's outline in white, in drawing units. */
  draw: (ctx: CanvasRenderingContext2D) => void;
  mat: Material;
  /** Body volume the piece wraps round (index into Scene.volumes), or -1 if it lies flat. */
  vol: number;
  /** x roundness, y profile exponent, z how much the weave closes up at the silhouette. */
  shape: readonly [number, number, number];
  grain: readonly [number, number, number];
  roll?: Roll;
  folds?: readonly Fold[];
  /** Shadow thrown on what lies beneath: offset, then contact and soft strength. */
  shadow?: readonly [number, number, number, number];
  edge: number;
  /** Which stitched details show on this piece: pick stitching, seams, embroidery. */
  detail: readonly [number, number, number];
  thread: Rgb;
  tint: number;
  /** How much the piece ripples as it hangs (0 for stiff pieces). */
  drape: number;
}

export interface ButtonMark { x: number; y: number; r: number; squash: number }

export interface Scene {
  layers: Layer[];
  volumes: ((ctx: CanvasRenderingContext2D) => void)[];
  /**
   * Paints stitching (red), seams (green) and embroidery thread (blue). Given a range of layers it paints only
   * theirs, so what is worn underneath can be painted in between when garments are worn together.
   */
  details: (ctx: CanvasRenderingContext2D, from?: number, to?: number) => void;
  /** How many of the first layers are the inside of the garment seen through its open neck: a shirt is worn over them. */
  under?: number;
  buttons: ButtonMark[];
  /** `style`: 0 horn, 1 plain, 2 mother-of-pearl, 3 metal. `photo`: the shop's picture of the button, drawn as it is. */
  button: { base: Rgb; rim: Rgb; thread: Rgb; style: number; photo?: string };
}

export interface SceneInput {
  geo: Geo;
  design: JacketDesign;
  view: View;
  cloth: Cloth;
  lining: Lining;
  /** `material` is the catalogue's code (HORN, COROZO, ...). `photo` is the shop's picture of the button, if it has one. */
  button: { base: string; rim: string; material?: string; photo?: string };
  /** Buttonhole thread colour. */
  thread: string;
  /** Piping colour. */
  piping: string;
  monoColour: string;
  monoText: string;
  monoFont: string;
  monoItalic?: boolean;
}

/** How each button material is drawn when the shop has no photo of it. */
const BUTTON_STYLE: Record<string, number> = { HORN: 0, COROZO: 1, RESIN: 1, BONE: 1, MOTHER_OF_PEARL: 2, BRASS: 3, METAL: 3 };

export function linear(hex: string): Rgb {
  const v = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#808080';
  const c = [1, 3, 5].map((i) => Math.pow(parseInt(v.slice(i, i + 2), 16) / 255, 2.2));
  return [c[0], c[1], c[2]];
}

const PATTERN: Record<string, number> = {
  solid: 0, twill: 1, pinstripe: 2, chalkstripe: 3, herringbone: 4, windowpane: 5, birdseye: 6, fleck: 7, linen: 8,
  poplin: 10, oxford: 13, endonend: 14, bengal: 15, gingham: 16,
};
/** Threads per centimetre of a shirting, by weave: fine poplin, open oxford. */
const SHIRT_THREADS: Record<string, number> = { poplin: 52, oxford: 30, endonend: 46, bengal: 50, gingham: 44, twill: 48, herringbone: 46, solid: 50, pinstripe: 50, linen: 22 };

/** Turns a catalogue cloth into a woven material. The grain strength tells worsted, flannel and tweed apart. */
export function clothMaterial(c: Cloth): Material {
  if (c.sketch) {
    // Pattern 99 is not a weave: the shader draws pencil lines on paper instead of cloth.
    return { base: linear(c.base), accent: linear(c.accent), pattern: 99, threads: 30, fuzz: 0, sheen: 0, spec: 0, gloss: 0.1 };
  }
  if (c.use === 'SHIRTING') {
    // Cotton shirting: fine, smooth and matt, with a little crispness in the light.
    const linen = c.pattern === 'linen';
    return {
      base: linear(c.base), accent: linear(c.accent), pattern: PATTERN[c.pattern] ?? 10, threads: SHIRT_THREADS[c.pattern] ?? 50,
      fuzz: linen ? 0.18 : 0.05, sheen: linen ? 0.05 : 0.04, spec: linen ? 0.015 : 0.03, gloss: 0.16, photo: c.photo, photoCm: 10,
    };
  }
  const strength = c.grain[2];
  const linen = c.pattern === 'linen';
  const fuzz = linen ? 0.2 : Math.min(1, Math.max(0.08, (strength - 0.45) / 0.8));
  return {
    base: linear(c.base), accent: linear(c.accent), pattern: PATTERN[c.pattern] ?? 0,
    threads: linen ? 20 : strength > 1.1 ? 14 : strength > 0.8 ? 24 : 32,
    fuzz, sheen: linen ? 0.06 : 0.015 + 0.3 * fuzz, spec: linen ? 0.02 : 0.035 * (1 - fuzz) + 0.008, gloss: 0.12,
    photo: c.photo, photoCm: 16,
  };
}

const SATIN_FACING: Material = { base: [0.012, 0.012, 0.014], accent: [0.02, 0.02, 0.02], pattern: 9, threads: 56, fuzz: 0, sheen: 0.1, spec: 0.5, gloss: 0.42 };
/** The dummy: a linen-covered neck block, a turned wooden cap and a stand. */
const LABEL: Material = { base: [0.01, 0.01, 0.012], accent: [0.03, 0.03, 0.03], pattern: 9, threads: 50, fuzz: 0, sheen: 0.1, spec: 0.3, gloss: 0.4 };

export function liningMaterial(l: Lining): Material {
  return {
    base: linear(l.base), accent: linear(l.accent), pattern: l.pattern === 'stripe' ? 11 : l.pattern === 'dot' ? 12 : 9,
    threads: 54, fuzz: 0, sheen: 0.18, spec: 0.42, gloss: 0.5, photo: l.photo, photoCm: 12,
  };
}

const rad = (deg: number) => (deg * Math.PI) / 180;
const turnAngle = (t: string) => rad(Number(/rotate\(([-\d.]+)/.exec(t)?.[1] ?? 0));
const fill = (...paths: string[]) => (ctx: CanvasRenderingContext2D) => paths.forEach((d) => d && ctx.fill(new Path2D(d)));
const mirror = (ctx: CanvasRenderingContext2D) => ctx.transform(-1, 0, 0, 1, 600, 0);
const mirrored = (draw: (ctx: CanvasRenderingContext2D) => void) => (ctx: CanvasRenderingContext2D) => { ctx.save(); mirror(ctx); draw(ctx); ctx.restore(); };
const both = (draw: (ctx: CanvasRenderingContext2D) => void) => (ctx: CanvasRenderingContext2D) => { draw(ctx); mirrored(draw)(ctx); };
const rotated = (r: string, draw: (ctx: CanvasRenderingContext2D) => void) => (ctx: CanvasRenderingContext2D) => {
  const m = /rotate\(([-\d.]+) ([-\d.]+) ([-\d.]+)\)/.exec(r);
  ctx.save();
  if (m) { ctx.translate(+m[2], +m[3]); ctx.rotate(rad(+m[1])); ctx.translate(-m[2], -m[3]); }
  draw(ctx);
  ctx.restore();
};

const BODY: Layer['shape'] = [0.95, 1.45, 1];
const ARM: Layer['shape'] = [0.94, 1.25, 1];
const STITCH = '#f00', SEAM = '#0f0', THREAD = '#00f';

/** Lays the chosen design out as cloth pieces, back to front, for one view. */
export function buildScene(i: SceneInput): Scene {
  const { geo, design: d, view } = i;
  const cloth = clothMaterial(i.cloth);
  const facing = i.cloth.satin ? SATIN_FACING : cloth;
  const threadCol = linear(i.thread);
  const lapelStitch = d.lapelStitch === 'yes' && !i.cloth.satin;
  const pocketStitch = d.pocketStitch === 'yes';
  const layers: Layer[] = [];
  /** Stitching belongs to the piece it was sewn on: `at` is that piece's place in the stack. */
  const owned: { at: number; draw: (ctx: CanvasRenderingContext2D) => void }[] = [];
  const marks = { push: (...draws: ((ctx: CanvasRenderingContext2D) => void)[]) => draws.forEach((draw) => owned.push({ at: layers.length - 1, draw })) };
  const piece = (draw: Layer['draw'], o: Partial<Layer> = {}): Layer => {
    const l: Layer = { draw, mat: cloth, vol: 0, shape: BODY, grain: [0, 300, 300], edge: 1, detail: [0, 1, 1], thread: threadCol, tint: 1, drape: 1, ...o };
    layers.push(l);
    return l;
  };
  const stroke = (colour: string, width: number, d2: string, dash?: number[]) => (ctx: CanvasRenderingContext2D) => {
    if (!d2) return;
    ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.setLineDash(dash ?? []);
    ctx.stroke(new Path2D(d2));
    ctx.setLineDash([]);
  };
  /** Hand pick stitching a few millimetres inside the edge of a piece. */
  const pickStitch = (d2: string, inset = 2.6) => (ctx: CanvasRenderingContext2D) => {
    const path = new Path2D(d2);
    ctx.save();
    ctx.clip(path);
    ctx.lineCap = 'butt';
    ctx.setLineDash([0.8, 2.5]);
    ctx.strokeStyle = STITCH; ctx.lineWidth = inset * 2 + 0.9;
    ctx.stroke(path);
    ctx.globalCompositeOperation = 'multiply';
    ctx.strokeStyle = '#0ff'; ctx.lineWidth = inset * 2 - 0.9;
    ctx.stroke(path);
    ctx.restore();
    ctx.setLineDash([]);
  };
  const erase = (colour: string, width: number, d2: string) => (ctx: CanvasRenderingContext2D) => {
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; stroke(colour, width, d2)(ctx); ctx.restore();
  };

  let volumes: Scene['volumes'] = [];
  let buttons: ButtonMark[] = [];
  let under = 0;

  const lining = liningMaterial(i.lining);
  const label = (x: number, y: number, w: number, h: number) => {
    piece((ctx) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, 2); ctx.fill(); }, { mat: LABEL, vol: -1, shadow: [0.5, 1, 0.4, 0.15], edge: 0.8, detail: [0, 0, 1], thread: linear('#f5f5f7') });
    marks.push((ctx) => {
      ctx.fillStyle = THREAD;
      ctx.textAlign = 'center';
      ctx.font = `600 ${h / 3}px -apple-system, 'Helvetica Neue', Arial, sans-serif`;
      try { (ctx as unknown as { letterSpacing: string }).letterSpacing = `${h / 18}px`; } catch { /* older browsers */ }
      ctx.fillText('MDs BESPOKE', x + w / 2, y + h * 0.64);
      try { (ctx as unknown as { letterSpacing: string }).letterSpacing = '0px'; } catch { /* older browsers */ }
    });
  };

  /**
   * Sleeve buttonholes as a tailor makes them: a round eyelet at the button, a slit, and a bar tack at the
   * far end, bound all round in close stitches that stand up from the cloth. On the sleeves they are sewn in
   * the customer's buttonhole thread when that is switched on, otherwise in a tone of the cloth. `cut` holes
   * show the slit. The front buttonholes, seen from inside, are drawn the same way.
   */
  const keyholes = (holes: readonly Keyhole[], cut: boolean, thread = d.cuffStitch === 'yes' ? i.thread : i.cloth.edge) => {
    if (!holes.length) return;
    const colour = linear(thread);
    const bound: Material = { ...lining, base: colour, accent: colour, pattern: 9, photo: undefined };
    piece((ctx) => {
      for (const h of holes) {
        const end = h.x + h.dir * h.length;
        ctx.beginPath();
        ctx.arc(h.x, h.y, 2.05, 0, Math.PI * 2);
        ctx.rect(Math.min(h.x, end), h.y - 1.2, h.length, 2.4);
        ctx.rect(end - 0.55, h.y - 2, 1.1, 4);
        ctx.fill();
      }
    }, { mat: bound, vol: -1, edge: 2.2, shadow: [0, 0.6, 0.3, 0.25], detail: [0, 1, 0], drape: 0 });
    marks.push((ctx) => {
      ctx.strokeStyle = SEAM; ctx.fillStyle = SEAM; ctx.lineCap = 'butt';
      for (const h of holes) {
        // the ribs of the stitches, at right angles to the slit
        ctx.lineWidth = 0.22;
        ctx.beginPath();
        for (let t = 1.6; t < h.length - 0.4; t += 0.62) {
          ctx.moveTo(h.x + h.dir * t, h.y - 1.2); ctx.lineTo(h.x + h.dir * t, h.y + 1.2);
        }
        ctx.stroke();
        if (cut) {
          ctx.lineWidth = 0.5;
          ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(h.x + h.dir * (h.length - 1), h.y); ctx.stroke();
          if (h.open) { ctx.beginPath(); ctx.arc(h.x, h.y, 0.95, 0, Math.PI * 2); ctx.fill(); }
        }
      }
    });
  };

  const sleeveFolds = (mirroredSide: boolean): Fold[] => {
    const m = /M([-\d.]+),322/.exec(geo.crease);
    const x0 = m ? +m[1] + 24 : 174;
    const fx = (x: number) => (mirroredSide ? 600 - x : x);
    const an = (a: number) => (mirroredSide ? Math.PI - a : a);
    return [
      { x: fx(x0 + 2), y: 326, angle: an(0.32), length: 22, width: 9, amp: 1.1 },
      { x: fx(x0 - 3), y: 300, angle: an(0.5), length: 18, width: 8, amp: 0.7 },
      { x: fx(x0 + 4), y: 356, angle: an(-0.2), length: 16, width: 10, amp: -0.7 },
      { x: fx(x0 - 2), y: 430, angle: an(1.5), length: 70, width: 13, amp: 0.6 },
    ];
  };

  if (view === 'front') {
    volumes = [fill(geo.under, geo.top), fill(geo.sleeve), mirrored(fill(geo.sleeve))];
    // Nobody is in the jacket, so the open neck shows the inside of the back: lining, the collar and the label.
    piece(fill(geo.neck.lining), { mat: lining, tint: 0.62, edge: 0, drape: 0.5, shape: [0.55, 2.2, 0.4], detail: [0, 1, 0],
      folds: [{ x: 300, y: 190, angle: Math.PI / 2, length: 80, width: 10, amp: -1.2 }] });
    marks.push(stroke(SEAM, 0.8, geo.neck.seam));
    piece(fill(geo.neck.band), { tint: 0.78, shape: [0.55, 2.2, 0.4], shadow: [0, 3, 0.5, 0.4], edge: 0.9, detail: [0, 0, 0], drape: 0 });
    piece(fill(geo.neck.roll), { vol: -1, shadow: [0, 2, 0.45, 0.35], edge: 1.5, detail: [0, 0, 0], drape: 0 });
    label(281, 119, 38, 12);
    under = layers.length;

    const lapelLayer = (lapel: Geo['leftLapel'], turn: string, a: [number, number], b: [number, number], side: number) => {
      if (lapel.collar) {
        piece(fill(lapel.collar), { shadow: [2, 3, 0.35, 0.3], edge: 1.1, detail: [1, 0, 0] });
        if (lapelStitch) marks.push(pickStitch(lapel.collar));
      }
      piece(fill(lapel.lapel), {
        mat: facing, grain: [turnAngle(turn), 300, 200], shadow: [2.5, 4, 0.5, 0.42], edge: 1.25, detail: [i.cloth.satin ? 0 : 1, 0, 1],
        roll: { ax: a[0], ay: a[1], bx: b[0], by: b[1], side, amp: 0.95, radius: 7 },
      });
      if (lapelStitch) {
        marks.push(pickStitch(lapel.lapel), erase('#0ff', 9, `M${a[0]},${a[1]} L${b[0]},${b[1]}`));
      }
    };
    const edgeOf = (panel: string) => +(/L([-\d.]+),[-\d.]+ L[-\d.]+,118 Z$/.exec(panel)?.[1] ?? 300);

    // the chest is full and the waist drawn in: a broad swell high on each front
    const chest = (x: number): Fold[] => [
      { x, y: 222, angle: Math.PI / 2, length: 78, width: 50, amp: 7 },
      { x: 300 + (x - 300) * 0.75, y: 372, angle: Math.PI / 2, length: 60, width: 64, amp: -4 },
    ];
    piece(fill(geo.under), { shadow: [2, 3, 0.3, 0.25], folds: chest(246) });
    lapelLayer(geo.leftLapel, geo.leftTurn, [264, 118], [edgeOf(geo.under), geo.breakY], 1);
    piece(fill(geo.top), { shadow: [3, 3.5, 0.5, 0.4], folds: chest(354) });
    lapelLayer(geo.rightLapel, geo.rightTurn, [336, 118], [edgeOf(geo.top), geo.breakY], -1);
    marks.push(stroke(SEAM, 0.9, geo.darts));

    geo.hip.forEach((p) => {
      const at = (draw: (ctx: CanvasRenderingContext2D) => void) => rotated(p.rotate, draw);
      if (d.pocket === 'flap') {
        piece(at(fill(p.jet)), { edge: 0.6, tint: 0.8 });
        piece(at(fill(p.flap)), { shadow: [1, 3, 0.5, 0.35], edge: 1.3, detail: [1, 0, 0] });
        if (pocketStitch) marks.push(at(pickStitch(p.flap, 2.2)));
      } else if (d.pocket === 'jetted') {
        piece(at(fill(p.jet)), { edge: 1.4, shadow: [0, 1, 0.3, 0.15] });
        marks.push(at((ctx) => { const m = /M([-\d.]+),([-\d.]+) h88 v8/.exec(p.jet); if (m) stroke(SEAM, 1.3, `M${+m[1] + 1},${+m[2] + 4} h86`)(ctx); }));
      } else {
        piece(at(fill(p.patch)), { shadow: [1, 3, 0.45, 0.35], edge: 1.3, detail: [1, 1, 0] });
        marks.push(at(stroke(SEAM, 0.8, p.patchHem)));
        if (pocketStitch) marks.push(at(pickStitch(p.patch, 2.2)));
      }
      if (p.ticket) {
        piece(at(fill(p.ticket)), { shadow: [1, 2.5, 0.45, 0.3], edge: 1.2 });
      }
    });
    // On a double-breasted front the breast pocket moves out, clear of the top button.
    const out = (draw: (ctx: CanvasRenderingContext2D) => void) => (ctx: CanvasRenderingContext2D) => {
      ctx.save(); ctx.translate(d.closure === 'db6' ? 12 : 0, 0); draw(ctx); ctx.restore();
    };
    if (d.breast === 'welt') {
      piece(out(fill(geo.soft ? 'M358,253 Q386,251 412,241 L414,254 Q388,265 360,266 Z' : 'M358,251 L412,243 L414,256 L360,264 Z')), { edge: 1.5, shadow: [0.5, 1.5, 0.35, 0.2], grain: [rad(-8), 386, 254] });
    } else if (d.breast === 'patch') {
      const bp = 'M356,238 h58 v50 q0,14 -14,14 h-30 q-14,0 -14,-14 Z';
      piece(out(fill(bp)), { edge: 1.3, shadow: [1, 3, 0.45, 0.3], detail: [1, 0, 0] });
      if (pocketStitch) marks.push(out(pickStitch(bp, 2.2)));
    }
    // A shawl lapel has no buttonhole.
    if (geo.lapelHole) {
      marks.push((ctx) => {
        ctx.save();
        ctx.clip(new Path2D(geo.rightLapel.lapel));
        stroke(THREAD, 2.2, geo.lapelHole)(ctx);
        ctx.restore();
      });
    }

    [false, true].forEach((m) => {
      const draw = m ? mirrored(fill(geo.sleeve)) : fill(geo.sleeve);
      piece(draw, { vol: m ? 2 : 1, shape: ARM, grain: [rad(m ? -1.5 : 1.5), m ? 440 : 160, 300], shadow: [m ? -1 : 3, 2, 0.4, 0.62], folds: sleeveFolds(m), edge: 1 });
    });
    if (geo.soft) marks.push(both(stroke(SEAM, 0.8, 'M158,150 l-5,9 M164,154 l-4,9 M170,158 l-3,8')));
    // Three cuffs: surgeon's (real, cut buttonholes and a vent that opens), false buttonholes (stitched for
    // show on a closed cuff, not cut), and standard (buttons only).
    if (d.cuff === 'working') marks.push(stroke(SEAM, 1.3, geo.cuffVent));
    if (d.cuff !== 'standard') keyholes(geo.keyholes, d.cuff === 'working');
    buttons = geo.buttons.map((b) => ({ ...b, squash: 1 }));
  }

  if (view === 'back') {
    volumes = [both(fill(geo.backHalf)), fill(geo.sleeve), mirrored(fill(geo.sleeve))];
    piece(both(fill(geo.backHalf)), { folds: [{ x: 300, y: 230, angle: Math.PI / 2, length: 90, width: 90, amp: 16 }, { x: 300, y: 372, angle: Math.PI / 2, length: 60, width: 80, amp: -9 }] });
    marks.push(stroke(SEAM, 1, geo.backSeams), stroke(SEAM, 0.9, `M300,100 V${geo.hem + 4}`));
    if (d.vents === 'centre') marks.push(stroke(SEAM, 2.2, geo.ventCentre));
    if (d.vents === 'side') marks.push(stroke(SEAM, 2.2, geo.ventSide));
    piece(fill(geo.neck.backCollar), { vol: -1, shadow: [0, 3, 0.5, 0.4], edge: 1.4, detail: [0, 1, 0], drape: 0 });
    marks.push(stroke(SEAM, 0.7, geo.neck.backCrease));
    [false, true].forEach((m) => {
      const draw = m ? mirrored(fill(geo.sleeve)) : fill(geo.sleeve);
      piece(draw, { vol: m ? 2 : 1, shape: ARM, grain: [rad(m ? -1.5 : 1.5), m ? 440 : 160, 300], shadow: [m ? -1 : 3, 2, 0.32, 0.5], folds: sleeveFolds(m) });
    });
  }

  if (view === 'side') {
    const s = geo.side;
    volumes = [fill(s.body), fill(s.sleeve)];
    piece(fill(s.neck), { mat: lining, vol: -1, tint: 0.55, edge: 0.6, detail: [0, 0, 0], drape: 0 });
    piece(fill(s.body), { shape: [0.92, 1.7, 1],
      folds: [{ x: 250, y: 236, angle: Math.PI / 2, length: 70, width: 40, amp: 5 }, { x: 372, y: 190, angle: Math.PI / 2, length: 60, width: 30, amp: 4 }] });
    marks.push(stroke(SEAM, 2, s.vent));
    piece(fill(s.lapel), { mat: facing, grain: [turnAngle(geo.leftTurn), 300, 200], shadow: [2.5, 3.5, 0.5, 0.4], edge: 1.3, detail: [i.cloth.satin ? 0 : 1, 0, 0] });
    if (lapelStitch) marks.push(pickStitch(s.lapel));
    if (s.collar) {
      piece(fill(s.collar), { vol: -1, shadow: [1.5, 3, 0.45, 0.35], edge: 0.9, detail: [1, 0, 0], drape: 0 });
      if (lapelStitch) marks.push(pickStitch(s.collar));
    }
    if (s.breast) piece(fill(s.breast), { edge: 1.4, shadow: [0.5, 1.5, 0.35, 0.2] });
    if (d.pocket === 'flap') {
      piece(fill(s.pocket.jet), { edge: 0.6, tint: 0.8 });
      piece(fill(s.pocket.flap), { shadow: [1, 3, 0.5, 0.35], edge: 1.3 });
    } else if (d.pocket === 'jetted') {
      piece(fill(s.pocket.jet), { edge: 1.4, shadow: [0, 1, 0.3, 0.15] });
    } else {
      piece(fill(s.pocket.patch), { shadow: [1, 3, 0.45, 0.35], edge: 1.3 });
    }
    if (s.pocket.ticket) piece(fill(s.pocket.ticket), { shadow: [1, 2.5, 0.45, 0.3], edge: 1.2 });
    piece(fill(s.sleeve), {
      vol: 1, shape: ARM, shadow: [-3, 3, 0.4, 0.55],
      folds: [{ x: 304, y: 338, angle: -0.15, length: 36, width: 7, amp: 2.2 }, { x: 300, y: 316, angle: -0.32, length: 26, width: 6, amp: 1.4 }, { x: 308, y: 360, angle: 0.12, length: 28, width: 8, amp: -1.3 }, { x: 298, y: 432, angle: 1.78, length: 64, width: 12, amp: 0.9 }],
    });
    marks.push(stroke(SEAM, 0.9, s.sleeveSeam), stroke(SEAM, 1.4, s.cuffVent));
    if (d.cuff !== 'standard') keyholes(s.keyholes, d.cuff === 'working');
    if (s.cuffOpen) piece(fill(s.cuffOpen), { mat: lining, vol: -1, tint: 0.45, edge: 0.4, detail: [0, 0, 0], drape: 0 });
    // Front buttons are seen almost edge-on from the side; cuff buttons face the viewer.
    buttons = s.buttons.map((b) => ({ ...b, squash: b.r > 5 ? 0.5 : 0.9 }));
  }

  if (view === 'inside') {
    // The jacket opened out flat: the back in the middle, the left and right fronts folded out to each side.
    // Each front is built as a tailor builds it: a cloth facing down the edge, joined to a cloth band across
    // the chest that carries the breast pocket, with piped lining above and below.
    const n = geo.inside;
    volumes = [fill(n.back), fill(n.front), mirrored(fill(n.front))];
    const mono = linear(i.monoColour);
    const flat: Layer['shape'] = [0.5, 1.8, 0.25];
    const edging = linear(i.piping);
    const piping: Material = { ...lining, base: edging, accent: edging, pattern: 9, photo: undefined };
    const line = (path: string, width: number) => (ctx: CanvasRenderingContext2D) => {
      ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.stroke(new Path2D(path));
    };
    const jet = (draw: (ctx: CanvasRenderingContext2D) => void) =>
      piece(draw, { mat: piping, vol: -1, edge: 1.4, shadow: [0, 1, 0.35, 0.2], detail: [0, 0, 0], drape: 0 });
    // Looking down each armhole into the sleeve lining.
    piece(both(fill(n.armhole)), { mat: lining, vol: -1, tint: 0.62, edge: 1.2, detail: [0, 0, 0], drape: 0 });
    piece(fill(n.back), { mat: lining, vol: 0, shape: flat, thread: mono, edge: 0.8, shadow: [0, 2, 0.4, 0.3],
      folds: [{ x: 300, y: 300, angle: Math.PI / 2, length: 170, width: 9, amp: 1.8 }, { x: 268, y: 360, angle: 1.52, length: 120, width: 16, amp: 1 }, { x: 334, y: 380, angle: 1.62, length: 110, width: 18, amp: -0.9 }] });
    marks.push(stroke(SEAM, 0.9, n.seams), stroke(SEAM, 2, n.vent), stroke(SEAM, 0.7, n.ease));
    piece(fill(n.hemBack), { vol: 0, shape: flat, shadow: [0, -1.5, 0.35, 0.2], edge: 1, detail: [0, 0, 0] });
    [false, true].forEach((m) => {
      const on = m ? mirrored : (draw: (ctx: CanvasRenderingContext2D) => void) => draw;
      const vol = m ? 2 : 1;
      piece(on(fill(n.front)), { mat: lining, vol, shape: flat, thread: mono, edge: 0.8, shadow: [m ? -2 : 2, 2, 0.35, 0.3],
        folds: [{ x: m ? 410 : 190, y: 420, angle: m ? 1.62 : 1.52, length: 90, width: 14, amp: 1.1 }] });
      piece(on(fill(n.hemFront)), { vol, shape: flat, shadow: [0, -1.5, 0.35, 0.2], edge: 1, detail: [0, 0, 0] });
      // The left front's cloth carries the monogram, so its embroidery thread is the monogram thread.
      piece(on(fill(n.cloth)), { mat: facing, vol, shape: flat, shadow: [m ? -1.5 : 1.5, 2, 0.4, 0.3], edge: 1.1, detail: [0, 1, 1], thread: m ? threadCol : mono });
      if (m) {
        // Right facing: the stitches that hold the front buttons.
        marks.push((ctx) => { ctx.fillStyle = THREAD; n.buttonStays.forEach((b) => { ctx.beginPath(); ctx.arc(600 - b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); }); });
      } else if (i.monoText) {
        // Embroidered on the cloth, directly above the inside pocket. A long monogram is sewn smaller so that
        // it fits. A dark line under and beside each letter makes the thread stand up from the cloth.
        marks.push((ctx) => {
          ctx.textAlign = 'center';
          const slant = i.monoItalic ? 'italic ' : '';
          const full = n.monogram.size;
          ctx.font = `${slant}${full}px ${i.monoFont}`;
          const size = Math.min(full, (full * n.monogram.width) / Math.max(1, ctx.measureText(i.monoText).width));
          ctx.font = `${slant}${size}px ${i.monoFont}`;
          ctx.fillStyle = SEAM;
          ctx.fillText(i.monoText, n.monogram.x + size * 0.035, n.monogram.y + size * 0.05);
          ctx.fillStyle = THREAD;
          ctx.fillText(i.monoText, n.monogram.x, n.monogram.y);
        });
      }
      piece(on(line(n.piping, 2.6)), { mat: piping, vol: -1, shadow: [0, 1, 0.3, 0.15], edge: 1.6, detail: [0, 0, 0], drape: 0 });
      jet(on(fill(n.breastPocket)));
      if (!m) {
        jet(fill(n.penPocket));
        jet(fill(n.lowerPocket));
        piece(fill(n.pocketTab), { mat: lining, vol: -1, edge: 1.2, shadow: [0, 1.5, 0.4, 0.3], detail: [0, 0, 0], drape: 0 });
      }
    });
    piece(fill(n.neckFacing), { vol: 0, shape: flat, shadow: [0, 2.5, 0.45, 0.3], edge: 1.2, detail: [0, 0, 0] });
    piece(fill(n.collar), { vol: -1, shadow: [0, 2, 0.4, 0.3], edge: 1.3, detail: [0, 0, 0], tint: 0.86 });
    label(n.label.x, n.label.y, n.label.w, n.label.h);
    piece(line(n.hanger, 1.5), { mat: piping, vol: -1, shadow: [0, 1, 0.3, 0.2], edge: 1.2, detail: [0, 0, 0], drape: 0 });
    // The backs of the front buttonholes on the left facing, one for each button that fastens, in the
    // buttonhole thread. A double-breasted jacket also has its inside button and that button's hole.
    keyholes(n.jigger ? [...n.buttonholes, n.jigger.hole] : n.buttonholes, true, i.thread);
    buttons = [{ ...n.pocketButton, squash: 1 }, ...(n.jigger ? [{ ...n.jigger.button, squash: 1 }] : [])];
  }

  return {
    layers, volumes, buttons, under,
    details: (ctx, from = 0, to = layers.length) => layers.forEach((layer, at) => {
      if (at < from || at >= to) return;
      // a piece hides the stitching of whatever lies beneath it
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#000';
      layer.draw(ctx);
      ctx.restore();
      owned.filter((m) => m.at === at).forEach((m) => m.draw(ctx));
    }),
    button: { base: linear(i.button.base), rim: linear(i.button.rim), thread: threadCol, style: BUTTON_STYLE[i.button.material ?? ''] ?? 0, photo: i.button.photo },
  };
}
