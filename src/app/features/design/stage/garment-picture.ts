import { Camera, JacketRenderer } from '../jacket-designer/render/jacket-renderer';
import { Scene } from '../jacket-designer/render/jacket-scene';
import { FULL } from './garment-stage';

/** A still picture of one side of a garment. */
export interface GarmentPicture { view: string; label: string; /** A JPEG (or, cut out, a PNG) as a data: address. */ url: string; width: number; height: number }

/** One picture to take: a side of the garment, or a close-up of part of it. */
export interface Shot { view: string; label: string; scene: Scene; cam?: Camera }

const BACKDROP = '#f5f5f7';
const PHOTO_WAIT_MS = 5000;

/**
 * Draws a garment as still pictures, the same way the studio draws it.
 * Used where the garment is shown but not changed: on an order, on paper and in the job sheet PDF.
 * `photos` are the cloth and button photos the scenes use; they are fetched first so no picture is taken without them.
 * `cutOut` leaves the background clear (a PNG), for pictures that are laid over a page and turned.
 * Returns no pictures on a browser that cannot draw the cloth (no WebGL 2).
 */
export async function garmentPictures(shots: readonly Shot[], photos: readonly string[], height = 1000, cutOut = false): Promise<GarmentPicture[]> {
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
    await Promise.all(photos.map(loaded));
    let changes = 0;
    renderer.onInvalidate = () => changes++;
    const width = Math.round((height * FULL.w) / FULL.h);
    const pictures: GarmentPicture[] = [];
    const paper = cutOut ? {} : { backdrop: BACKDROP };
    for (const { view, label, scene, cam } of shots) {
      renderer.setScene(scene);
      renderer.render(width, height, cam ?? FULL, paper);
      if (photos.length) {
        // The renderer loads its own copy of each photo; wait until it stops reporting new ones.
        for (let waited = 0, seen = -1; seen !== changes && waited < PHOTO_WAIT_MS; waited += 150) {
          seen = changes;
          await pause(150);
        }
        renderer.render(width, height, cam ?? FULL, paper);
      }
      pictures.push({ view, label, url: cutOut ? renderer.canvas.toDataURL('image/png') : renderer.canvas.toDataURL('image/jpeg', 0.9), width, height });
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
