import { Layer, Scene } from '../jacket-designer/render/jacket-scene';

/** Where a garment goes in a picture of several: its size, and how far it is moved. */
export interface Place { scale: number; dx: number; dy: number }
/** The part of the drawing space a garment fills. */
export interface Bounds { x0: number; y0: number; x1: number; y1: number }

type Draw = (ctx: CanvasRenderingContext2D) => void;

/** The place that puts a garment's top left corner at (x, y) at the given size. */
export const placeAt = (b: Bounds, scale: number, x: number, y: number): Place => ({ scale, dx: x - b.x0 * scale, dy: y - b.y0 * scale });

/** A garment's scene made smaller and moved, so that several can share one picture. */
export function placed(scene: Scene, at: Place): Scene {
  const { scale: s, dx, dy } = at;
  const px = (x: number) => x * s + dx, py = (y: number) => y * s + dy;
  const move = (draw: Draw): Draw => (ctx) => {
    ctx.save();
    ctx.translate(dx, dy);
    ctx.scale(s, s);
    draw(ctx);
    ctx.restore();
  };
  const layers = scene.layers.map((l): Layer => ({
    ...l,
    draw: move(l.draw),
    grain: [l.grain[0], px(l.grain[1]), py(l.grain[2])],
    roll: l.roll && { ...l.roll, ax: px(l.roll.ax), ay: py(l.roll.ay), bx: px(l.roll.bx), by: py(l.roll.by), radius: l.roll.radius * s },
    folds: l.folds?.map((f) => ({ ...f, x: px(f.x), y: py(f.y), length: f.length * s, width: f.width * s })),
    shadow: l.shadow && [l.shadow[0] * s, l.shadow[1] * s, l.shadow[2], l.shadow[3]],
  }));
  return {
    ...scene,
    layers,
    volumes: scene.volumes.map(move),
    buttons: scene.buttons.map((b) => ({ ...b, x: px(b.x), y: py(b.y), r: b.r * s })),
    details: (ctx, from, to) => {
      ctx.save();
      ctx.translate(dx, dy);
      ctx.scale(s, s);
      scene.details(ctx, from, to);
      ctx.restore();
    },
  };
}

/** Several garments laid beside one another as one scene. They share one kind of button: the first garment's. */
export function together(...garments: Scene[]): Scene {
  const layers: Layer[] = [];
  const volumes: Scene['volumes'] = [];
  for (const g of garments) {
    const first = volumes.length;
    volumes.push(...g.volumes);
    layers.push(...g.layers.map((l) => (l.vol < 0 ? l : { ...l, vol: l.vol + first })));
  }
  return {
    layers, volumes,
    buttons: garments.flatMap((g) => g.buttons),
    button: garments[0].button,
    details: (ctx) => garments.forEach((g) => g.details(ctx)),
  };
}
