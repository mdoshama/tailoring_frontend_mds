import { buttonToDraw, clothToDraw } from '../jacket-designer/jacket-options';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DEFAULT_SUIT_BUTTON, UNAVAILABLE_SUITING } from '../stage/garment-parts';
import { PartsPreview } from '../stage/parts-preview';
import { buildTrouserGeometry } from './trouser-geometry';
import { SAMPLE_TROUSER_OPTIONS, TrouserDesign, TrouserOptions, TrouserView } from './trouser-options';

/** A light drawing of the trousers, cropped to one detail, to picture each choice beside its name. */
@Component({
  selector: 'app-trouser-preview',
  imports: [PartsPreview],
  template: '<app-parts-preview [geo]="geo()" [cloth]="cloth()" [button]="button()" [thread]="design().thread" [box]="box()" [label]="label()" />',
  styles: ':host{display:block;min-height:0}app-parts-preview{height:100%}',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TrouserPreview {
  readonly design = input.required<TrouserDesign>();
  readonly options = input<TrouserOptions>(SAMPLE_TROUSER_OPTIONS);
  readonly view = input<TrouserView>('front');
  readonly label = input('Trouser preview');
  /** Crop of the drawing (an SVG viewBox). */
  readonly box = input('110 18 380 570');

  protected readonly geo = computed(() => buildTrouserGeometry(this.design(), this.view()));
  protected readonly cloth = computed(() => clothToDraw(this.options().fabrics, this.design().fabric) ?? UNAVAILABLE_SUITING);
  protected readonly button = computed(() => buttonToDraw(this.options().buttons, this.design().buttons, this.cloth()) ?? DEFAULT_SUIT_BUTTON);
}
