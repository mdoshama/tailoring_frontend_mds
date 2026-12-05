import { Scene } from '../jacket-designer/render/jacket-scene';
import { Bounds, placeAt, placed, together } from '../stage/outfit-scene';

/**
 * The whole suit in one picture, laid out piece by piece: the jacket on the left and the trousers on the right.
 * A three-piece has its waistcoat above the trousers. Each piece is the same drawing its own step shows, made
 * smaller so that they fit side by side, so a change to any of them is seen next to the others.
 */
export type OutfitView = 'front' | 'back';

/** What each piece fills of its own drawing. */
const JACKET: Bounds = { x0: 140, y0: 79, x1: 460, y1: 560 };
const TROUSERS: Bounds = { x0: 203, y0: 62, x1: 399, y1: 568 };
const WAISTCOAT: Bounds = { x0: 200, y0: 90, x1: 400, y1: 420 };
/** The part of the picture that is clear of the zoom buttons. */
const AREA: Bounds = { x0: 82, y0: 22, x1: 518, y1: 578 };
const GAP = 14;

const wide = (b: Bounds) => b.x1 - b.x0, tall = (b: Bounds) => b.y1 - b.y0;

export function outfitScene(jacket: Scene, trousers: Scene, waistcoat: Scene | null): Scene {
  const right = Math.max(wide(TROUSERS), waistcoat ? wide(WAISTCOAT) : 0);
  const rightTall = tall(TROUSERS) + (waistcoat ? tall(WAISTCOAT) : 0);
  const gaps = waistcoat ? GAP : 0;
  // As large as fits: across, the jacket beside the other column; down, the taller of the two columns.
  const scale = Math.min(
    (wide(AREA) - GAP) / (wide(JACKET) + right),
    tall(AREA) / tall(JACKET),
    (tall(AREA) - gaps) / rightTall,
  );
  const left = AREA.x0 + (wide(AREA) - GAP - (wide(JACKET) + right) * scale) / 2;
  const column = left + wide(JACKET) * scale + GAP;
  const middle = (AREA.y0 + AREA.y1) / 2;
  const centred = (b: Bounds) => column + (right - wide(b)) * scale / 2;
  const top = middle - (rightTall * scale + gaps) / 2;

  const pieces = [placed(jacket, placeAt(JACKET, scale, left, middle - tall(JACKET) * scale / 2))];
  if (waistcoat) {
    pieces.push(placed(waistcoat, placeAt(WAISTCOAT, scale, centred(WAISTCOAT), top)));
  }
  pieces.push(placed(trousers, placeAt(TROUSERS, scale, centred(TROUSERS), top + (waistcoat ? tall(WAISTCOAT) * scale + GAP : 0))));
  return together(...pieces);
}
