import { GarmentPicture, garmentPictures } from '../stage/garment-picture';
import { SHIRT_CLOSE_UPS, ShirtDesign, ShirtOptions } from './shirt-options';
import { shirtSceneOf } from './shirt-scene';

/** Draws a shirt design as still pictures: front, back, and the collar close up, as a workshop needs to see it. */
export function shirtPictures(design: ShirtDesign, options: ShirtOptions, height = 1000): Promise<GarmentPicture[]> {
  const cloth = options.fabrics.find((f) => f.id === design.fabric);
  const button = design.buttons ? options.buttons.find((b) => b.id === design.buttons) : options.buttons[0];
  const photos = [cloth?.photo, button?.photo].filter((u): u is string => !!u);
  return garmentPictures([
    { view: 'front', label: 'Front', scene: shirtSceneOf(design, options, 'front') },
    { view: 'back', label: 'Back', scene: shirtSceneOf(design, options, 'back') },
    { view: 'collar', label: 'Collar', scene: shirtSceneOf(design, options, 'front'), cam: SHIRT_CLOSE_UPS.collar },
  ], photos, height);
}
