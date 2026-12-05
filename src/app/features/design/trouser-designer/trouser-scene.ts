import { buttonToDraw, clothToDraw } from '../jacket-designer/jacket-options';
import { Scene } from '../jacket-designer/render/jacket-scene';
import { DEFAULT_SUIT_BUTTON, UNAVAILABLE_SUITING, partsScene } from '../stage/garment-parts';
import { buildTrouserGeometry } from './trouser-geometry';
import { TrouserDesign, TrouserOptions, TrouserView } from './trouser-options';

/** The chosen trousers as a scene for the shared renderer, for one view. A trouser leg is a tube: it turns away from the light on both sides. */
export function trouserSceneOf(d: TrouserDesign, o: TrouserOptions, view: TrouserView): Scene {
  const cloth = clothToDraw(o.fabrics, d.fabric) ?? UNAVAILABLE_SUITING;
  return partsScene(buildTrouserGeometry(d, view), {
    cloth,
    button: buttonToDraw(o.buttons, d.buttons, cloth) ?? DEFAULT_SUIT_BUTTON,
    thread: d.thread,
  });
}
