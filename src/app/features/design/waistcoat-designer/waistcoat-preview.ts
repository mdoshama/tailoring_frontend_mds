import { buttonToDraw, clothToDraw, liningToDraw } from '../jacket-designer/jacket-options';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DEFAULT_SUIT_BUTTON, UNAVAILABLE_SUITING } from '../stage/garment-parts';
import { PartsPreview } from '../stage/parts-preview';
import { buildWaistcoatGeometry } from './waistcoat-geometry';
import { SAMPLE_WAISTCOAT_OPTIONS, WaistcoatDesign, WaistcoatOptions, WaistcoatView } from './waistcoat-options';

/** A light drawing of the waistcoat, cropped to one detail, to picture each choice beside its name. */
@Component({
  selector: 'app-waistcoat-preview',
  imports: [PartsPreview],
  template: '<app-parts-preview [geo]="geo()" [cloth]="cloth()" [lining]="lining()" [button]="button()" [thread]="design().thread" [box]="box()" [label]="label()" />',
  styles: ':host{display:block;min-height:0}app-parts-preview{height:100%}',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WaistcoatPreview {
  readonly design = input.required<WaistcoatDesign>();
  readonly options = input<WaistcoatOptions>(SAMPLE_WAISTCOAT_OPTIONS);
  readonly view = input<WaistcoatView>('front');
  readonly label = input('Waistcoat preview');
  /** Crop of the drawing (an SVG viewBox). */
  readonly box = input('160 70 280 390');

  protected readonly geo = computed(() => buildWaistcoatGeometry(this.design(), this.view()));
  protected readonly cloth = computed(() => clothToDraw(this.options().fabrics, this.design().fabric) ?? UNAVAILABLE_SUITING);
  protected readonly lining = computed(() => liningToDraw(this.options().linings, this.design().lining, this.cloth()) ?? null);
  protected readonly button = computed(() => buttonToDraw(this.options().buttons, this.design().buttons, this.cloth()) ?? DEFAULT_SUIT_BUTTON);
}
