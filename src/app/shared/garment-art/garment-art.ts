import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Cloth, Weave } from '../../features/design/jacket-designer/jacket-options';

export type FlatGarment = 'shirt' | 'trouser' | 'waistcoat';

const TILE: Record<Weave, number> = { solid: 8, twill: 5, pinstripe: 20, chalkstripe: 28, herringbone: 16, windowpane: 36, birdseye: 5, fleck: 26, linen: 4, poplin: 4, oxford: 6, endonend: 4, bengal: 14, gingham: 24 };
let nextId = 0;

/** Studio-style front drawings of the garments that have no designer yet (shirt, trouser, waistcoat). */
@Component({
  selector: 'app-garment-art',
  templateUrl: './garment-art.html',
  styles: ':host{display:block;aspect-ratio:400/524;min-height:0}svg{display:block;width:100%;height:100%;overflow:visible}',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GarmentArt {
  readonly kind = input.required<FlatGarment>();
  readonly cloth = input.required<Cloth>();
  readonly label = input('Garment');

  protected readonly uid = `ga${nextId++}`;
  protected readonly tile = computed(() => TILE[this.cloth().pattern]);
  protected readonly grainFreq = computed(() => `${this.cloth().grain[0]} ${this.cloth().grain[1]}`);
  protected readonly grainMatrix = computed(() => {
    const c = this.cloth();
    const rgb = [1, 3, 5].map((i) => parseInt(c.base.slice(i, i + 2), 16) / 255);
    const dark = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2] < 0.3;
    const tone = dark ? 1 : 0;
    const k = c.grain[2] * (dark ? 0.2 : 0.6);
    return `0 0 0 0 ${tone} 0 0 0 0 ${tone} 0 0 0 0 ${tone} ${k} 0 0 0 ${-0.3 * k}`;
  });
  protected readonly mirror = 'translate(400 0) scale(-1 1)';

  protected url(name: string): string {
    return `url(#${this.uid}-${name})`;
  }
}
