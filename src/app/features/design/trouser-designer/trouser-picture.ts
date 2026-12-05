import { GarmentPicture, garmentPictures } from '../stage/garment-picture';
import { TrouserDesign, TrouserOptions } from './trouser-options';
import { trouserSceneOf } from './trouser-scene';

/** Draws a trouser design as still pictures: front, side and back, as a workshop needs to see it. `prefix`: "Trousers " when they are part of a suit. */
export function trouserPictures(design: TrouserDesign, options: TrouserOptions, height = 1000, prefix = ''): Promise<GarmentPicture[]> {
  const cloth = options.fabrics.find((f) => f.id === design.fabric);
  const button = design.buttons ? options.buttons.find((b) => b.id === design.buttons) : options.buttons[0];
  const photos = [cloth?.photo, button?.photo].filter((u): u is string => !!u);
  return garmentPictures([
    { view: 'front', label: `${prefix}Front`.replace(/ F/, ' f'), scene: trouserSceneOf(design, options, 'front') },
    { view: 'side', label: `${prefix}Side`.replace(/ S/, ' s'), scene: trouserSceneOf(design, options, 'side') },
    { view: 'back', label: `${prefix}Back`.replace(/ B/, ' b'), scene: trouserSceneOf(design, options, 'back') },
  ], photos, height);
}
