import { GarmentPicture, garmentPictures } from '../stage/garment-picture';
import { WAISTCOAT_WHOLE, WaistcoatDesign, WaistcoatOptions } from './waistcoat-options';
import { waistcoatSceneOf } from './waistcoat-scene';

/** Draws a waistcoat design as still pictures: front and back, as a workshop needs to see it. */
export function waistcoatPictures(design: WaistcoatDesign, options: WaistcoatOptions, height = 1000): Promise<GarmentPicture[]> {
  const cloth = options.fabrics.find((f) => f.id === design.fabric);
  const lining = options.linings.find((l) => l.id === design.lining);
  const button = design.buttons ? options.buttons.find((b) => b.id === design.buttons) : options.buttons[0];
  const photos = [cloth?.photo, lining?.photo, button?.photo].filter((u): u is string => !!u);
  return garmentPictures([
    { view: 'front', label: 'Waistcoat front', scene: waistcoatSceneOf(design, options, 'front'), cam: WAISTCOAT_WHOLE },
    { view: 'back', label: 'Waistcoat back', scene: waistcoatSceneOf(design, options, 'back'), cam: WAISTCOAT_WHOLE },
  ], photos, height);
}
