import { ButtonOption, Cloth, Lining, threadColour } from '../jacket-designer/jacket-options';
import { ButtonMark, Layer, Material, Scene, clothMaterial, linear, liningMaterial } from '../jacket-designer/render/jacket-scene';

/**
 * A garment described as parts, one view at a time: the cloth of the garment itself (panels), the seams on it, and
 * the smaller pieces sewn on top (waistband, loops, straps, lapels, pocket jettings, turn-ups), with its buttons.
 * Trousers and waistcoats are described this way. The studio picture and the small option pictures are both drawn
 * from the same description, so a detail is added in one place.
 * Drawing space: 600 units wide, centre line at x = 300, about 5 units to the centimetre, shared with the jacket.
 */
export interface Dot { x: number; y: number; r: number }
/** A buttonhole: a short bar of close stitches centred on (x, y), upright or lying across. */
export interface Hole { x: number; y: number; length: number; upright: boolean }
/** A soft fold in the cloth: where it is, which way it runs, how long and wide, and how deep (negative: a hollow). */
export interface Crease { x: number; y: number; angle: number; length: number; width: number; amp: number }

/** A main piece of the garment. */
export interface Panel {
  d: string;
  /** Which of the view's volumes this panel wraps round. */
  vol: number;
  folds: Crease[];
  /** Cut from the lining, not the cloth (a waistcoat's back). */
  lining?: boolean;
  /** Seams and stitching that belong to this panel alone, hidden by any panel laid after it. */
  lines?: string;
}

/** Something sewn on top of the panels. */
export interface Piece {
  d: string;
  /** Stitching on the piece. */
  lines: string;
  /** Which volume it wraps round, or -1 if it lies flat. */
  vol: number;
  /** A metal buckle, not cloth. */
  metal?: boolean;
  lining?: boolean;
}

export interface ViewGeo {
  panels: Panel[];
  /** The rounded forms the cloth hangs on, for the light. */
  volumes: string[];
  /** Seams, darts and pocket openings on the panels. */
  seams: string;
  /** Finer rows of stitching on the panels. */
  stitch: string;
  pieces: Piece[];
  buttons: Dot[];
  holes: Hole[];
}

export const num = (v: number) => (Math.round(v * 10) / 10).toString();
export const pt = (x: number, y: number) => `${num(x)},${num(y)}`;

/** A path mirrored about the centre line, for the other side. */
export const mirrorPath = (d: string): string => d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (_, x, y) => `${num(600 - Number(x))},${y}`)
  .replace(/H(-?\d+(?:\.\d+)?)/g, (_, x) => `H${num(600 - Number(x))}`)
  .replace(/h(-?\d+(?:\.\d+)?)/g, (_, x) => `h${num(-Number(x))}`);
export const mirrorCrease = (c: Crease): Crease => ({ ...c, x: 600 - c.x, angle: Math.PI - c.angle });

type Draw = (ctx: CanvasRenderingContext2D) => void;

/** How each button material is drawn when the shop has no photo of it. */
const BUTTON_STYLE: Record<string, number> = { HORN: 0, COROZO: 1, RESIN: 1, BONE: 1, MOTHER_OF_PEARL: 2, BRASS: 3, METAL: 3 };
/** The steel of a buckle. */
const STEEL = linear('#b8b8b4');
const BUCKLE: Material = { base: STEEL, accent: STEEL, pattern: 9, threads: 60, fuzz: 0, sheen: 0.5, spec: 0.9, gloss: 0.8 };
const SEAM = '#0f0';
const fill = (path: string): Draw => (ctx) => { if (path) ctx.fill(new Path2D(path)); };

/** What the parts are made of. */
export interface PartsStock {
  cloth: Cloth;
  /** For panels and pieces cut from the lining; the cloth is used when there is none. */
  lining?: Lining | null;
  button: ButtonOption;
  /** Buttonhole thread as the design stores it: 'tonal' or "#rrggbb". */
  thread: string;
  /** How round the panels are: x roundness, profile exponent, how much the weave closes at the silhouette. */
  shape?: Layer['shape'];
}

/**
 * Lays a garment's parts out as cloth pieces, back to front: the same kind of scene the jacket is drawn from,
 * so the shared renderer weaves, lights and shades every garment in the same way.
 */
export function partsScene(geo: ViewGeo, stock: PartsStock): Scene {
  const cloth = clothMaterial(stock.cloth);
  const lining = stock.lining ? liningMaterial(stock.lining) : cloth;
  const holeThread = linear(threadColour(stock.thread, stock.cloth.edge));
  const shape = stock.shape ?? [0.9, 1.5, 1];

  const layers: Layer[] = [];
  const owned: { at: number; draw: Draw }[] = [];
  /** Stitching belongs to the piece it was sewn on, and is hidden by whatever lies over that piece. */
  const mark = (...draws: Draw[]) => draws.forEach((draw) => owned.push({ at: layers.length - 1, draw }));
  const piece = (draw: Draw, opts: Partial<Layer> = {}): void => {
    layers.push({ draw, mat: cloth, vol: 0, shape, grain: [0, 300, 300], edge: 1, detail: [0, 1, 0], thread: holeThread, tint: 1, drape: 0.8, ...opts });
  };
  const seam = (path: string | undefined, width: number): Draw => (ctx) => {
    if (!path) return;
    ctx.strokeStyle = SEAM; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.stroke(new Path2D(path));
  };

  geo.panels.forEach((panel, i) => {
    piece(fill(panel.d), { mat: panel.lining ? lining : cloth, vol: panel.vol, folds: panel.folds, shadow: [0, 2, 0.3, 0.25] });
    mark(seam(panel.lines, 0.8));
    // Seams that cross from one panel to another are drawn once every panel is laid.
    if (i === geo.panels.length - 1) {
      mark(seam(geo.seams, 0.8), seam(geo.stitch, 0.45));
    }
  });
  for (const part of geo.pieces) {
    if (part.metal) {
      piece(fill(part.d), { mat: BUCKLE, vol: -1, edge: 1.8, shadow: [0, 1, 0.5, 0.3], detail: [0, 0, 0], drape: 0 });
    } else {
      piece(fill(part.d), { mat: part.lining ? lining : cloth, vol: part.vol, shadow: [0, 1.6, 0.42, 0.3], edge: 1.2, drape: 0.25 });
      mark(seam(part.lines, 0.5));
    }
  }
  if (geo.holes.length) {
    // Buttonholes: close stitches in one colour of thread, standing a little proud of the cloth.
    const thread: Material = { base: holeThread, accent: holeThread, pattern: 9, threads: 54, fuzz: 0, sheen: 0.18, spec: 0.4, gloss: 0.5 };
    piece((ctx) => {
      for (const h of geo.holes) {
        ctx.beginPath();
        if (h.upright) ctx.roundRect(h.x - 0.95, h.y - h.length / 2, 1.9, h.length, 0.9);
        else ctx.roundRect(h.x - h.length / 2, h.y - 0.95, h.length, 1.9, 0.9);
        ctx.fill();
      }
    }, { mat: thread, vol: -1, edge: 1.8, shadow: [0, 0.5, 0.3, 0.2], detail: [0, 0, 0], drape: 0 });
  }
  const buttons: ButtonMark[] = geo.buttons.map((b) => ({ ...b, squash: 1 }));
  const button = stock.button;

  return {
    layers, volumes: geo.volumes.map(fill), buttons,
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
      base: linear(button.base ?? '#4a3a2e'), rim: linear(button.rim), thread: holeThread,
      style: BUTTON_STYLE[button.kind ?? 'HORN'] ?? 0, photo: button.photo,
    },
  };
}

/** Drawn when a saved cloth is no longer in the collection: a plain neutral cloth, never another product. */
export const UNAVAILABLE_SUITING: Cloth = { id: '', label: 'Unavailable', note: '', base: '#9a968e', accent: '#a5a199', edge: '#6f6b64', pattern: 'solid', grain: [1.3, 1.3, 0.5] };
export const DEFAULT_SUIT_BUTTON: ButtonOption = { id: '', label: '', base: '#4a3a2e', rim: '#2a1f18', kind: 'HORN' };
