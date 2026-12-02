import { Camera } from './render/jacket-renderer';

/** A part of the picture worth looking at closely. Heights and widths keep the shape of the whole picture. */
const box = (x: number, y: number, h: number): Camera => ({ x, y, w: (h * 444) / 628, h });

/**
 * Close-up views of the jacket picture. The studio moves to one of these when the customer changes something
 * small (a cuff, a button, the monogram), so that the change can be seen without hunting for it.
 */
export const CLOSE_UPS = {
  /** Front view: the cuff of the sleeve on the viewer's right. */
  cuff: box(378, 400, 150),
  /** Front view: the front buttons. */
  buttons: box(236, 240, 190),
  /** Inside view: the monogram and the breast pocket under it. */
  monogram: box(140, 196, 140),
  insideLeft: box(52, 84, 330),
  insideBack: box(184, 70, 330),
  insideRight: box(315, 84, 330),
} as const satisfies Record<string, Camera>;

/** The parts of the inside view a customer can jump to. */
export const INSIDE_PARTS: readonly { label: string; cam: Camera | null }[] = [
  { label: 'Whole', cam: null },
  { label: 'Left front', cam: CLOSE_UPS.insideLeft },
  { label: 'Back', cam: CLOSE_UPS.insideBack },
  { label: 'Right front', cam: CLOSE_UPS.insideRight },
  { label: 'Monogram', cam: CLOSE_UPS.monogram },
];
