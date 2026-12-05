import { GarmentPicture, garmentPictures } from '../stage/garment-picture';
import { DesignOptions, JacketDesign, View } from './jacket-options';
import { sceneOf } from './jacket-stage';

export type JacketPicture = GarmentPicture;

/** The sides of a jacket a workshop needs to see. */
export const ORDER_VIEWS: readonly { view: View; label: string }[] = [
  { view: 'front', label: 'Front' },
  { view: 'back', label: 'Back' },
  { view: 'inside', label: 'Inside' },
];

/** Draws a jacket design as still pictures, one per side, the same way the studio draws it. */
export function jacketPictures(design: JacketDesign, options: DesignOptions, height = 1000): Promise<JacketPicture[]> {
  const cloth = options.fabrics.find((f) => f.id === design.fabric);
  const lining = options.linings.find((l) => l.id === design.lining);
  const button = design.buttons ? options.buttons.find((b) => b.id === design.buttons) : options.buttons[0];
  const photos = [cloth?.photo, lining?.photo, button?.photo].filter((u): u is string => !!u);
  return garmentPictures(ORDER_VIEWS.map((v) => ({ ...v, scene: sceneOf(design, options, v.view) })), photos, height);
}
