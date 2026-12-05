import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ButtonOption, Cloth, Lining, Weave, threadColour } from '../jacket-designer/jacket-options';
import { DEFAULT_SUIT_BUTTON, ViewGeo } from './garment-parts';

/** How often each weave repeats, in drawing units. */
const TILE: Partial<Record<Weave, number>> = { twill: 5, pinstripe: 16, chalkstripe: 22, herringbone: 14, windowpane: 30, birdseye: 5, fleck: 22, linen: 4 };
/** A cloth photo is repeated every 16 cm (5 drawing units per cm). */
const PHOTO_TILE = 80;
let nextId = 0;

/**
 * A light drawing of a garment described as parts (see garment-parts.ts), from the same description as the
 * studio picture. Used small, cropped to one detail, to picture each choice beside its name.
 */
@Component({
  selector: 'app-parts-preview',
  templateUrl: './parts-preview.html',
  styles: ':host{display:block;min-height:0}svg{display:block;width:100%;height:100%}',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PartsPreview {
  readonly geo = input.required<ViewGeo>();
  readonly cloth = input.required<Cloth>();
  readonly lining = input<Lining | null | undefined>(null);
  readonly button = input<ButtonOption>(DEFAULT_SUIT_BUTTON);
  /** Buttonhole thread as the design stores it: 'tonal' or "#rrggbb". */
  readonly thread = input('tonal');
  readonly label = input('Preview');
  /** Crop of the drawing (an SVG viewBox). */
  readonly box = input('110 18 380 570');

  protected readonly uid = `pp${nextId++}`;
  protected readonly tile = computed(() => (this.cloth().photo ? PHOTO_TILE : TILE[this.cloth().pattern] ?? 4));
  protected readonly fabric = `url(#${this.uid}-fabric)`;
  /** What lining parts are filled with: the lining's colour, or the cloth when the garment has no lining. */
  protected readonly liningFill = computed(() => this.lining()?.base ?? this.fabric);
  protected readonly holeThread = computed(() => threadColour(this.thread(), this.cloth().edge));
  /** Seams are drawn in a darker shade, or a lighter one on a dark cloth, so they always read. */
  protected readonly line = computed(() => {
    const c = this.cloth();
    const rgb = [1, 3, 5].map((i) => parseInt(c.base.slice(i, i + 2), 16) / 255);
    return 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2] < 0.3 ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.5)';
  });

  protected url(name: string): string {
    return `url(#${this.uid}-${name})`;
  }
}
