import { JacketRenderer } from './jacket-renderer';
import { Material } from './jacket-scene';

let shared: JacketRenderer | null | undefined;

/** One off-screen renderer paints every swatch and close-up, so the page never holds more than two WebGL contexts. */
function painter(): JacketRenderer | null {
  if (shared === undefined) {
    try {
      shared = JacketRenderer.supported() ? new JacketRenderer(undefined, 'medium') : null;
    } catch {
      shared = null;
    }
  }
  return shared;
}

export function canPaintCloth(): boolean {
  return painter() !== null;
}

/**
 * Paints a flat piece of woven cloth, `cm` centimetres across, into a 2D canvas.
 * Returns false when the cloth could not be painted (no WebGL): the caller keeps its drawn fallback.
 */
export function paintCloth(target: HTMLCanvasElement, mat: Material, cm: number, onPhoto?: () => void): boolean {
  const r = painter();
  const ctx = target.getContext('2d');
  if (!r || !ctx) {
    return false;
  }
  r.onInvalidate = onPhoto ?? null;
  r.renderSwatch(target.width, target.height, mat, cm);
  ctx.drawImage(r.canvas, 0, 0);
  return true;
}
