import { DesignOptions, JacketDesign, View } from './jacket-options';
import { FULL, sceneOf } from './jacket-stage';
import { JacketRenderer } from './render/jacket-renderer';

export interface JacketPicture { view: View; label: string; /** A JPEG as a data: address. */ url: string; width: number; height: number }

/** The sides of a jacket a workshop needs to see. */
export const ORDER_VIEWS: readonly { view: View; label: string }[] = [
  { view: 'front', label: 'Front' },
  { view: 'back', label: 'Back' },
  { view: 'inside', label: 'Inside' },
];

const BACKDROP = '#f5f5f7';
const PHOTO_WAIT_MS = 5000;

/**
 * Draws a design as still pictures, one per side, the same way the studio draws it.
 * Used where the jacket is shown but not changed: on an order, on paper and in the job sheet PDF.
 * Returns no pictures on a browser that cannot draw the cloth (no WebGL 2).
 */
export async function jacketPictures(design: JacketDesign, options: DesignOptions, height = 1000): Promise<JacketPicture[]> {
  if (!JacketRenderer.supported()) {
    return [];
  }
  let renderer: JacketRenderer;
  try {
    renderer = new JacketRenderer(undefined, 'medium');
  } catch {
    return [];
  }
  try {
    const cloth = options.fabrics.find((f) => f.id === design.fabric);
    const lining = options.linings.find((l) => l.id === design.lining);
    const button = design.buttons ? options.buttons.find((b) => b.id === design.buttons) : options.buttons[0];
    const photos = [cloth?.photo, lining?.photo, button?.photo].filter((u): u is string => !!u);
    // Fetch cloth photos first, so the renderer finds them ready and the picture is not taken without them.
    await Promise.all(photos.map(loaded));
    let changes = 0;
    renderer.onInvalidate = () => changes++;
    const width = Math.round((height * FULL.w) / FULL.h);
    const pictures: JacketPicture[] = [];
    for (const { view, label } of ORDER_VIEWS) {
      renderer.setScene(sceneOf(design, options, view));
      renderer.render(width, height, FULL, { backdrop: BACKDROP });
      if (photos.length) {
        // The renderer loads its own copy of each photo; wait until it stops reporting new ones.
        for (let waited = 0, seen = -1; seen !== changes && waited < PHOTO_WAIT_MS; waited += 150) {
          seen = changes;
          await pause(150);
        }
        renderer.render(width, height, FULL, { backdrop: BACKDROP });
      }
      pictures.push({ view, label, url: renderer.canvas.toDataURL('image/jpeg', 0.9), width, height });
    }
    return pictures;
  } catch {
    return [];
  } finally {
    renderer.dispose();
  }
}

function pause(ms: number): Promise<void> {
  return new Promise((done) => setTimeout(done, ms));
}

/** Resolves when the image has loaded, failed, or taken too long; a missing photo never blocks the picture. */
function loaded(url: string): Promise<void> {
  return new Promise((done) => {
    const img = new Image();
    const timer = setTimeout(done, PHOTO_WAIT_MS);
    img.crossOrigin = 'anonymous';
    img.onload = img.onerror = () => { clearTimeout(timer); done(); };
    img.src = url;
  });
}
