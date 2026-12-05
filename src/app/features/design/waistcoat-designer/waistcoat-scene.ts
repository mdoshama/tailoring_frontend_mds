import { buttonToDraw, clothToDraw, liningToDraw } from '../jacket-designer/jacket-options';
import { Scene } from '../jacket-designer/render/jacket-scene';
import { DEFAULT_SUIT_BUTTON, UNAVAILABLE_SUITING, partsScene } from '../stage/garment-parts';
import { buildWaistcoatGeometry } from './waistcoat-geometry';
import { WaistcoatDesign, WaistcoatOptions, WaistcoatView } from './waistcoat-options';

/** The chosen waistcoat as a scene for the shared renderer, for one view. It lies close to the chest, so it is flatter than a sleeve or a leg. */
export function waistcoatSceneOf(d: WaistcoatDesign, o: WaistcoatOptions, view: WaistcoatView): Scene {
  const cloth = clothToDraw(o.fabrics, d.fabric) ?? UNAVAILABLE_SUITING;
  return partsScene(buildWaistcoatGeometry(d, view), {
    cloth,
    lining: liningToDraw(o.linings, d.lining, cloth) ?? null,
    button: buttonToDraw(o.buttons, d.buttons, cloth) ?? DEFAULT_SUIT_BUTTON,
    thread: d.thread,
    shape: [0.86, 1.9, 1],
  });
}
