import { TOILE_SHIRTING, buttonToDraw, clothToDraw } from '../jacket-designer/jacket-options';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Cloth, threadColour } from '../jacket-designer/jacket-options';
import { buildShirtGeometry } from './shirt-geometry';
import { SAMPLE_SHIRT_OPTIONS, ShirtDesign, ShirtOptions, ShirtView, shirtLettering } from './shirt-options';

/** How often each weave repeats, in drawing units. */
const TILE: Partial<Record<Cloth['pattern'], number>> = { oxford: 4, endonend: 3, bengal: 8, gingham: 12, twill: 5, herringbone: 12, linen: 4 };
/** A cloth photo is repeated every 10 cm (6 drawing units per cm). */
const PHOTO_TILE = 60;
const UNAVAILABLE: Cloth = { id: '', label: 'Unavailable', note: '', base: '#d9d9d6', accent: '#cfcfcb', edge: '#8d949c', pattern: 'poplin', grain: [1.6, 1.6, 0.3], use: 'SHIRTING' };
const WHITE = '#f6f6f3';
let nextId = 0;

/**
 * A light drawing of the shirt from the same pattern geometry as the studio picture.
 * Used small, cropped to one detail, to picture each choice beside its name.
 */
@Component({
  selector: 'app-shirt-preview',
  templateUrl: './shirt-preview.html',
  styles: ':host{display:block;min-height:0}svg{display:block;width:100%;height:100%}',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShirtPreview {
  readonly design = input.required<ShirtDesign>();
  readonly options = input<ShirtOptions>(SAMPLE_SHIRT_OPTIONS);
  readonly view = input<ShirtView>('front');
  readonly label = input('Shirt preview');
  /** Crop of the drawing (an SVG viewBox). */
  readonly box = input('78 56 444 536');

  protected readonly uid = `sp${nextId++}`;
  protected readonly sides = [null, 'translate(600 0) scale(-1 1)'];
  protected readonly geo = computed(() => buildShirtGeometry(this.design()));
  protected readonly cloth = computed(() => clothToDraw(this.options().fabrics, this.design().fabric, TOILE_SHIRTING) ?? UNAVAILABLE);
  protected readonly tile = computed(() => (this.cloth().photo ? PHOTO_TILE : TILE[this.cloth().pattern] ?? 4));
  protected readonly fabric = `url(#${this.uid}-fabric)`;
  /** Collar and cuffs: the shirt's own cloth, or white when the customer asked for a white collar and cuffs. */
  protected readonly trim = computed(() => (this.design().contrast === 'yes' ? WHITE : this.fabric));
  protected readonly button = computed(() => buttonToDraw(this.options().buttons, this.design().buttons, this.cloth()) ?? { id: '', label: '', base: '#f1efe9', rim: '#cfccc2' });
  protected readonly thread = computed(() => threadColour(this.design().thread, this.cloth().edge));
  protected readonly monoColour = computed(() => threadColour(this.design().monoThread, '#1c2a4a'));
  protected readonly lettering = computed(() => shirtLettering(this.design()));
  protected readonly cuffButtons = computed(() => this.geo().cuff.buttons.flatMap((b) => [b, { ...b, x: 600 - b.x }]));

  protected url(name: string): string {
    return `url(#${this.uid}-${name})`;
  }
}

