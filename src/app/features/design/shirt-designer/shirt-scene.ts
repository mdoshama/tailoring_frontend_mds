import { TOILE_SHIRTING, buttonToDraw, clothToDraw } from '../jacket-designer/jacket-options';
import { ButtonOption, Cloth, threadColour } from '../jacket-designer/jacket-options';
import { ButtonMark, Fold, Layer, Material, Scene, clothMaterial, linear } from '../jacket-designer/render/jacket-scene';
import { CuffGeo, Dot, Hole, MonoSpot, buildShirtGeometry } from './shirt-geometry';
import { ShirtDesign, ShirtOptions, ShirtView, shirtLettering } from './shirt-options';

type Draw = (ctx: CanvasRenderingContext2D) => void;

/** How each button material is drawn when the shop has no photo of it. Shirt buttons are pearl unless told otherwise. */
const BUTTON_STYLE: Record<string, number> = { HORN: 0, COROZO: 1, RESIN: 1, BONE: 1, MOTHER_OF_PEARL: 2, BRASS: 3, METAL: 3 };

const UNAVAILABLE_SHIRTING: Cloth = {
  id: '', label: 'Unavailable', note: '', base: '#d9d9d6', accent: '#cfcfcb', edge: '#8d949c', pattern: 'poplin', grain: [1.6, 1.6, 0.3], use: 'SHIRTING',
};
/** White poplin, for a contrast collar and cuffs. */
const WHITE_POPLIN: Cloth = { ...UNAVAILABLE_SHIRTING, base: '#f6f6f3', accent: '#ecece8', edge: '#9aa0a8' };
const DEFAULT_BUTTON: ButtonOption = { id: '', label: '', base: '#f1efe9', rim: '#cfccc2', kind: 'MOTHER_OF_PEARL' };

const SEAM = '#0f0', THREAD = '#00f';
// A shirt front lies flatter than a jacket's: it curves away only near the side seams.
const BODY: Layer['shape'] = [0.88, 1.7, 1];
const ARM: Layer['shape'] = [0.94, 1.25, 1];

const fill = (...paths: string[]): Draw => (ctx) => paths.forEach((d) => d && ctx.fill(new Path2D(d)));
const mirrored = (draw: Draw): Draw => (ctx) => { ctx.save(); ctx.transform(-1, 0, 0, 1, 600, 0); draw(ctx); ctx.restore(); };
const both = (draw: Draw): Draw => (ctx) => { draw(ctx); mirrored(draw)(ctx); };


/**
 * Lays the chosen shirt out as cloth pieces, back to front, for one view: the same kind of scene the jacket
 * is drawn from, so the shared renderer weaves, lights and shades it in the same way.
 */
export function shirtSceneOf(d: ShirtDesign, o: ShirtOptions, view: ShirtView): Scene {
  const geo = buildShirtGeometry(d);
  const shirting = clothToDraw(o.fabrics, d.fabric, TOILE_SHIRTING) ?? UNAVAILABLE_SHIRTING;
  const cloth = clothMaterial(shirting);
  const trim = d.contrast === 'yes' ? clothMaterial(WHITE_POPLIN) : cloth;
  const button = buttonToDraw(o.buttons, d.buttons, shirting) ?? DEFAULT_BUTTON;
  // Tonal buttonholes are sewn in a thread a shade deeper than the cloth, so they can still be seen.
  const holeThread = linear(threadColour(d.thread, shirting.edge));
  const crisp = d.collarFeel === 'crisp';

  const layers: Layer[] = [];
  const owned: { at: number; draw: Draw }[] = [];
  /** Stitching belongs to the piece it was sewn on, and is hidden by whatever lies over that piece. */
  const mark = (...draws: Draw[]) => draws.forEach((draw) => owned.push({ at: layers.length - 1, draw }));
  const piece = (draw: Draw, opts: Partial<Layer> = {}): void => {
    layers.push({ draw, mat: cloth, vol: 0, shape: BODY, grain: [0, 300, 300], edge: 0.9, detail: [0, 1, 0], thread: holeThread, tint: 1, drape: 1.15, ...opts });
  };
  const seam = (path: string, width = 0.55): Draw => (ctx) => {
    if (!path) return;
    ctx.strokeStyle = SEAM; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.stroke(new Path2D(path));
  };
  /** Embroidery: close stitches in one colour of thread, standing a little proud of the cloth. */
  const stitched = (draw: Draw, colour: Layer['thread'], raised = 1.8): void => {
    const thread: Material = { base: colour, accent: colour, pattern: 9, threads: 54, fuzz: 0, sheen: 0.18, spec: 0.4, gloss: 0.5 };
    piece(draw, { mat: thread, vol: -1, edge: raised, shadow: [0, 0.5, 0.3, 0.2], detail: [0, 0, 0], drape: 0 });
  };
  const holes = (list: readonly Hole[], flip = false): void => {
    if (!list.length) return;
    stitched((ctx) => {
      for (const h of list) {
        const x = flip ? 600 - h.x : h.x;
        ctx.beginPath();
        if (h.upright) ctx.roundRect(x - 0.95, h.y - h.length / 2, 1.9, h.length, 0.9);
        else ctx.roundRect(x - h.length / 2, h.y - 0.95, h.length, 1.9, 0.9);
        ctx.fill();
      }
    }, holeThread);
  };
  /**
   * The monogram is embroidered on whichever piece was laid last, in that piece's own thread: the piece that
   * carries it is given the monogram thread (see `lettered`).
   */
  const monoThread = linear(threadColour(d.monoThread, '#1c2a4a'));
  const lettered: Partial<Layer> = { thread: monoThread, detail: [0, 1, 1] };
  const monogram = (spot: MonoSpot | null = geo.monogram): void => {
    const lettering = shirtLettering(d);
    if (!spot || !lettering.text) return;
    mark((ctx) => {
      const slant = lettering.italic ? 'italic ' : '';
      ctx.textAlign = 'center';
      ctx.font = `${slant}${spot.size}px ${lettering.family}`;
      const size = Math.min(spot.size, (spot.size * spot.width) / Math.max(1, ctx.measureText(lettering.text).width));
      ctx.font = `${slant}${size}px ${lettering.family}`;
      // A dark line under and beside each letter makes the thread stand up from the cloth.
      ctx.fillStyle = SEAM;
      ctx.fillText(lettering.text, spot.x + size * 0.035, spot.y + size * 0.05);
      ctx.fillStyle = THREAD;
      ctx.fillText(lettering.text, spot.x, spot.y);
    });
  };

  const sleeveFolds = (m: boolean): Fold[] => {
    const fx = (x: number) => (m ? 600 - x : x);
    const an = (a: number) => (m ? Math.PI - a : a);
    return d.sleeve === 'short'
      ? [
        { x: fx(146), y: 232, angle: an(0.55), length: 24, width: 10, amp: 1.2 },
        { x: fx(136), y: 276, angle: an(0.35), length: 26, width: 8, amp: -0.9 },
      ]
      // The sleeve breaks at the elbow, hangs straight below it and gathers into the cuff.
      : [
        { x: fx(146), y: 286, angle: an(0.55), length: 26, width: 10, amp: 1.4 },
        { x: fx(132), y: 366, angle: an(0.4), length: 26, width: 9, amp: 2 },
        { x: fx(128), y: 392, angle: an(-0.25), length: 22, width: 10, amp: -1.5 },
        { x: fx(130), y: 436, angle: an(1.5), length: 50, width: 12, amp: 1.1 },
        { x: fx(132), y: 478, angle: an(0.1), length: 20, width: 7, amp: 1.3 },
      ];
  };
  interface Arm { sleeve: string; sleeveHem: string; sleevePleats: string; cuff: CuffGeo }
  /**
   * One sleeve with its cuff. `m`: drawn mirrored, for the viewer's right. `face`: the cuff's fastening shows.
   * `opening`: the slit above the cuff shows. `mono`: where this cuff's monogram is sewn, if it has one.
   */
  const arm = (a: Arm, m: boolean, vol: number, folds: Fold[], face: boolean, opening: boolean, mono: MonoSpot | null): void => {
    const on = m ? mirrored : (draw: Draw) => draw;
    piece(on(fill(a.sleeve)), { vol, shape: ARM, grain: [((m ? -1.5 : 1.5) * Math.PI) / 180, m ? 440 : 160, 300], shadow: [m ? -1 : 3, 2, 0.35, 0.5], folds });
    mark(on(seam(a.sleeveHem)), on(seam(a.sleevePleats, 0.7)));
    const cuff = a.cuff;
    if (!cuff.band) return;
    if (opening) mark(on(seam(cuff.gauntlet, 0.8)));
    const cuffLayer: Partial<Layer> = { mat: trim, vol, shape: ARM, edge: crisp ? 1.3 : 1, drape: crisp ? 0.2 : 0.6, ...(mono ? lettered : {}) };
    piece(on(fill(cuff.band)), { ...cuffLayer, shadow: [0, 1.5, 0.4, 0.3] });
    mark(on(seam(cuff.stitch, 0.45)));
    if (face) mark(on(seam(cuff.edge, 0.9)));
    if (cuff.turnBack) {
      piece(on(fill(cuff.turnBack)), { ...cuffLayer, shadow: [0, 2, 0.45, 0.35] });
      if (face) mark(on(seam(cuff.edge, 0.9)));
    }
    if (face) {
      if (mono) monogram(mono);
      holes([...cuff.holes, ...cuff.linkHoles], m);
    }
  };
  /** Both sleeves with their cuffs. The wearer's left cuff, on the viewer's right from the front, carries the monogram. */
  const sleeves = (back: boolean): void => {
    [false, true].forEach((m) => arm(geo, m, m ? 2 : 1, sleeveFolds(m), !back, back, m && !back && d.monoPlace === 'cuff' ? geo.monogram : null));
  };
  const flip = (dots: readonly Dot[]): ButtonMark[] => dots.flatMap((b) => [{ ...b, squash: 1 }, { ...b, x: 600 - b.x, squash: 1 }]);

  let volumes: Scene['volumes'] = [];
  let buttons: ButtonMark[] = [];

  if (view === 'front') {
    volumes = [fill(geo.bodyVolume), fill(geo.sleeve, geo.cuff.band), mirrored(fill(geo.sleeve, geo.cuff.band))];
    // Nobody is in the shirt, so the open neck shows the inside of the collar at the back.
    piece(fill(geo.collar.inside), { tint: 0.66, edge: 0, drape: 0, vol: -1, detail: [0, 0, 0] });
    piece(fill(geo.collar.insideBand), { mat: trim, tint: 0.82, edge: 0.6, drape: 0, vol: -1, shadow: [0, 3, 0.4, 0.5], detail: [0, 0, 0] });
    const onBody = d.sleeve === 'short' || d.monoPlace !== 'cuff';
    piece(fill(geo.body), {
      shadow: [1, 2.5, 0.3, 0.25], ...(onBody && !(geo.pocket && d.monoPlace === 'chest') ? lettered : {}),
      folds: [
        // the chest, the drag from each underarm towards the waist, and the cloth falling from the waist to the hem
        { x: 246, y: 240, angle: Math.PI / 2, length: 70, width: 50, amp: 4.5 }, { x: 354, y: 240, angle: Math.PI / 2, length: 70, width: 50, amp: 4.5 },
        { x: 226, y: 326, angle: 0.62, length: 50, width: 15, amp: 2 }, { x: 374, y: 326, angle: Math.PI - 0.62, length: 50, width: 15, amp: 2 },
        { x: 236, y: 462, angle: 1.5, length: 80, width: 22, amp: 2.4 }, { x: 364, y: 462, angle: 1.64, length: 80, width: 22, amp: 2.4 },
      ],
    });
    mark(both(seam(geo.yokeFront, 0.7)), seam(geo.hemStitch, 0.5), seam(geo.frontEdge, 1));
    // With a pocket, a chest monogram is sewn on the pocket; a waist monogram is always on the front itself.
    if (onBody && !(geo.pocket && d.monoPlace === 'chest')) monogram();
    if (!geo.placket) {
      holes(geo.holes);
    }
    if (geo.pocket) {
      piece(fill(geo.pocket), { shadow: [0.5, 1.5, 0.4, 0.25], edge: 1.1, ...(onBody && d.monoPlace === 'chest' ? lettered : {}) });
      mark(seam(geo.pocketHem, 0.5));
      if (onBody && d.monoPlace === 'chest') monogram();
    }
    if (geo.placket) {
      piece(fill(geo.placket), { shadow: [1, 1.5, 0.4, 0.3], edge: 1.2, drape: 0.5 });
      mark(seam(geo.placketStitch, 0.45));
      holes(geo.holes);
    }
    const collar = geo.collar;
    const collarLayer: Partial<Layer> = { mat: trim, vol: -1, edge: crisp ? 1.5 : 1.1, drape: crisp ? 0 : 0.5 };
    piece(fill(collar.stand), { ...collarLayer, shadow: [0, 2, 0.4, 0.3], shape: [0.7, 1.8, 0.5] });
    mark(seam(collar.standStitch, 0.45));
    if (collar.standTop) {
      piece(fill(collar.standTop), { ...collarLayer, shadow: [-1.5, 2, 0.45, 0.35], shape: [0.7, 1.8, 0.5] });
      mark(seam(collar.standTopStitch, 0.45));
    }
    if (collar.leaf) {
      // The wearer's left leaf lies over the right, as the front does.
      piece(fill(collar.leaf), { ...collarLayer, shadow: [1.5, 3, 0.5, 0.4] });
      mark(seam(collar.stitch, 0.45));
      piece(mirrored(fill(collar.leaf)), { ...collarLayer, shadow: [-1.5, 3, 0.5, 0.4] });
      mark(mirrored(seam(collar.stitch, 0.45)));
    }
    sleeves(false);
    buttons = [...geo.buttons.map((b) => ({ ...b, squash: 1 })), ...flip(geo.cuff.buttons), ...(collar.pointButton ? flip([collar.pointButton]) : [])];
  }

  if (view === 'back') {
    volumes = [fill(geo.bodyVolume), fill(geo.sleeve, geo.cuff.band), mirrored(fill(geo.sleeve, geo.cuff.band))];
    const pleat: Fold[] = d.back === 'box'
      ? [{ x: 300, y: 270, angle: Math.PI / 2, length: 150, width: 20, amp: 3.2 }]
      : d.back === 'side'
        ? [{ x: 216, y: 224, angle: Math.PI / 2, length: 60, width: 12, amp: 2 }, { x: 384, y: 224, angle: Math.PI / 2, length: 60, width: 12, amp: 2 }]
        : [];
    piece(fill(geo.bodyBack), {
      folds: [
        { x: 300, y: 270, angle: Math.PI / 2, length: 90, width: 90, amp: d.back === 'darts' ? 5 : 9 },
        { x: 300, y: 400, angle: Math.PI / 2, length: 70, width: 80, amp: d.back === 'darts' ? -9 : -5 },
        ...pleat,
      ],
    });
    mark(seam(geo.back.pleats, 0.9), seam(geo.back.darts, 0.8), seam(geo.hemStitch, 0.5));
    piece(fill(geo.back.yoke), { shadow: [0, 1.5, 0.35, 0.25], edge: 1, drape: 0.6 });
    mark(seam(geo.back.yokeSeam, 0.6));
    piece(fill(geo.collar.back), { mat: trim, vol: -1, shadow: [0, 2.5, 0.45, 0.35], edge: crisp ? 1.5 : 1.1, drape: 0 });
    mark(seam(geo.collar.backCrease, 0.5));
    sleeves(true);
    buttons = geo.cuff.gauntletButton ? flip([geo.cuff.gauntletButton]) : [];
  }

  if (view === 'side') {
    const side = geo.side;
    volumes = [fill(side.body), fill(side.sleeve, side.cuff.band)];
    piece(fill(side.body), {
      shape: [0.9, 1.5, 1], shadow: [1, 2.5, 0.3, 0.25],
      folds: [
        // the hollow of the back, the drape from the chest, and the cloth gathering towards the side seam at the hem
        { x: 258, y: 384, angle: 1.5, length: 80, width: 22, amp: -2.4 }, { x: 344, y: 330, angle: 1.62, length: 90, width: 24, amp: 2 },
        { x: 284, y: 520, angle: 1.2, length: 40, width: 12, amp: 1.6 }, { x: 316, y: 520, angle: 1.94, length: 40, width: 12, amp: 1.6 },
      ],
    });
    mark(seam(side.seam, 0.7), seam(side.yoke, 0.7), seam(side.hemStitch, 0.5));
    const collarLayer: Partial<Layer> = { mat: trim, vol: -1, edge: crisp ? 1.5 : 1.1, drape: crisp ? 0 : 0.5 };
    piece(fill(side.stand), { ...collarLayer, shadow: [0, 2, 0.4, 0.3] });
    if (side.leaf) {
      piece(fill(side.leaf), { ...collarLayer, shadow: [0, 3, 0.5, 0.4] });
      mark(seam(side.stitch, 0.45));
    }
    const fx = (x: number) => x + 168;
    const folds = sleeveFolds(false).map((f) => ({ ...f, x: fx(f.x) + (f.y - 286) * 0.08 }));
    arm(side, false, 1, folds, true, true, side.monogram);
    const cuff = side.cuff;
    buttons = [...cuff.buttons, ...(cuff.gauntletButton ? [cuff.gauntletButton] : []), ...(side.pointButton ? [side.pointButton] : [])].map((b) => ({ ...b, squash: 1 }));
  }

  return {
    layers, volumes, buttons,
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
    button: {
      base: linear(button.base ?? '#f1efe9'), rim: linear(button.rim), thread: holeThread,
      style: BUTTON_STYLE[button.kind ?? 'MOTHER_OF_PEARL'] ?? 2, photo: button.photo,
    },
  };
}
