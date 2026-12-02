import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { buildGeometry } from './jacket-geometry';
import { Cloth, DesignOptions, JacketDesign, Lining, SAMPLE_OPTIONS, View, Weave, pipingColour, monoLettering } from './jacket-options';

const TILE: Record<Weave, number> = { solid: 8, twill: 5, pinstripe: 20, chalkstripe: 28, herringbone: 16, windowpane: 36, birdseye: 5, fleck: 26, linen: 4 };
/** A cloth photo is repeated every 16 cm (6 drawing units per cm), about a hand's width of cloth. */
const PHOTO_TILE = 96;
let nextId = 0;

/** Drawn when a saved choice is no longer in the collection: a plain neutral cloth, never another product. */
const UNAVAILABLE_CLOTH: Cloth = { id: '', label: 'Unavailable', note: '', base: '#9a968e', accent: '#a5a199', edge: '#6f6b64', pattern: 'solid', grain: [1.3, 1.3, 0.5] };
const UNAVAILABLE_LINING: Lining = { id: '', label: 'Unavailable', base: '#cfcac0', accent: '#cfcac0', pattern: 'solid' };

/** Layered SVG drawing of the jacket: every option is its own layer over real pattern geometry. */
@Component({
  selector: 'app-jacket-preview',
  templateUrl: './jacket-preview.html',
  styles: ':host{display:block;min-height:0}svg{display:block;width:100%;height:100%}',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JacketPreview {
  readonly design = input.required<JacketDesign>();
  /** Stock to draw from: the live catalogue, or the built-in samples. */
  readonly options = input<DesignOptions>(SAMPLE_OPTIONS);
  readonly view = input<View>('front');
  readonly label = input('Jacket preview');
  /** Crop of the drawing (an SVG viewBox), used for the option pictures. */
  readonly box = input('100 66 400 524');

  protected readonly uid = `jp${nextId++}`;
  protected readonly sides = [null, 'translate(600 0) scale(-1 1)'];
  protected readonly geo = computed(() => buildGeometry(this.design()));
  protected readonly cloth = computed(() => pick(this.options().fabrics, this.design().fabric) ?? UNAVAILABLE_CLOTH);
  protected readonly fabricRef = `#${this.uid}-fabric`;
  protected readonly tile = computed(() => (this.cloth().photo ? PHOTO_TILE : TILE[this.cloth().pattern]));
  protected readonly lining = computed(() => pick(this.options().linings, this.design().lining) ?? UNAVAILABLE_LINING);
  protected readonly button = computed(() => pick(this.options().buttons, this.design().buttons) ?? { id: '', label: '', rim: '#2a1f18', base: '#4a3a2e' });
  protected readonly thread = computed(() => this.options().threads.find((t) => t.id === this.design().thread)?.colour || this.cloth().edge);
  protected readonly piping = computed(() => pipingColour(this.design().piping, this.lining().base));
  protected readonly monoColour = computed(() => pick(this.options().monoThreads, this.design().monoThread)?.colour ?? '#d0aa4a');
  private readonly lettering = computed(() => monoLettering(this.design()));
  protected readonly monoText = computed(() => this.lettering().text);
  protected readonly monoFont = computed(() => this.lettering().family);
  protected readonly monoStyle = computed(() => (this.lettering().italic ? 'italic' : null));
  protected readonly grainFreq = computed(() => `${this.cloth().grain[0]} ${this.cloth().grain[1]}`);
  /** Dark cloths get a light grain, light cloths a dark one, so the weave always reads. */
  protected readonly grainMatrix = computed(() => {
    const c = this.cloth();
    const rgb = [1, 3, 5].map((i) => parseInt(c.base.slice(i, i + 2), 16) / 255);
    const dark = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2] < 0.3;
    const tone = dark ? 1 : 0;
    // A real photo already carries its own texture, so no generated grain is added on top.
    const k = c.photo ? 0 : c.grain[2] * (dark ? 0.05 : 0.16);
    return `0 0 0 0 ${tone} 0 0 0 0 ${tone} 0 0 0 0 ${tone} ${k} 0 0 0 ${-0.3 * k}`;
  });

  protected readonly isSide = computed(() => this.view() === 'side');

  protected url(name: string): string {
    return `url(#${this.uid}-${name})`;
  }
}

/** The chosen item; with nothing chosen yet, the first in the collection. A missing id finds nothing. */
function pick<T extends { id: string }>(items: readonly T[], id: string): T | undefined {
  return id ? items.find((i) => i.id === id) : items[0];
}
