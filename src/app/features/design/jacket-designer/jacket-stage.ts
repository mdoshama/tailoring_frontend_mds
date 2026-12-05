import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { FULL, GarmentStage, StagePart } from '../stage/garment-stage';
import { INSIDE_PARTS } from './jacket-close-ups';
import { buildGeometry } from './jacket-geometry';
import { Cloth, DesignOptions, JacketDesign, Lining, SAMPLE_OPTIONS, View, monoLettering, pipingColour, threadColour, buttonToDraw, clothToDraw, liningToDraw } from './jacket-options';
import { JacketPreview } from './jacket-preview';
import { Camera, JacketRenderer } from './render/jacket-renderer';
import { Scene, buildScene } from './render/jacket-scene';

export { FULL };

const UNAVAILABLE_CLOTH: Cloth = { id: '', label: 'Unavailable', note: '', base: '#9a968e', accent: '#a5a199', edge: '#6f6b64', pattern: 'solid', grain: [1.3, 1.3, 0.5] };
const UNAVAILABLE_LINING: Lining = { id: '', label: 'Unavailable', base: '#cfcac0', accent: '#cfcac0', pattern: 'solid' };


/** Everything the renderer needs to draw one design from the given stock. */
export function sceneOf(d: JacketDesign, o: DesignOptions, view: View): Scene {
  const cloth = clothToDraw(o.fabrics, d.fabric) ?? UNAVAILABLE_CLOTH;
  const button = buttonToDraw(o.buttons, d.buttons, cloth);
  const mono = monoLettering(d);
  const lining = liningToDraw(o.linings, d.lining, cloth) ?? UNAVAILABLE_LINING;
  return buildScene({
    geo: buildGeometry(d), design: d, view, cloth, lining,
    button: { base: button?.base ?? (button?.swatch?.startsWith('#') ? button.swatch : '#4a3a2e'), rim: button?.rim ?? '#2a1f18', material: button?.kind, photo: button?.photo },
    thread: threadColour(d.thread, cloth.edge),
    piping: pipingColour(d.piping, lining.base),
    monoColour: threadColour(d.monoThread, '#c9a23f'),
    monoText: mono.text,
    monoFont: mono.family,
    monoItalic: mono.italic,
  });
}

/**
 * The jacket on the studio stage: builds the jacket's scene from the design and hands it to the shared stage.
 * Browsers without WebGL 2 get the drawn jacket instead.
 */
@Component({
  selector: 'app-jacket-stage',
  imports: [GarmentStage, JacketPreview],
  template: `
    <app-garment-stage [scene]="scene()" [view]="view()" [label]="label()" [interactive]="interactive()" [focus]="focus()" [parts]="parts()">
      @if (!webgl) { <app-jacket-preview class="fallback" [design]="design()" [options]="options()" [view]="view()" [label]="label()" /> }
    </app-garment-stage>
  `,
  styles: `
    :host { position: relative; display: block; min-height: 0; overflow: hidden; }
    app-garment-stage { position: absolute; inset: 0; }
    .fallback { position: absolute; inset: 4% 6%; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JacketStage {
  readonly design = input.required<JacketDesign>();
  readonly options = input<DesignOptions>(SAMPLE_OPTIONS);
  readonly view = input<View>('front');
  readonly label = input('Jacket preview');
  /** Off for a picture only (the home page): no zoom controls, and scrolling passes straight through. */
  readonly interactive = input(true);
  /** A part of the picture to move to, for example the cuff after a cuff is chosen. Null shows the whole jacket. */
  readonly focus = input<Camera | null>(null);

  protected readonly webgl = JacketRenderer.supported();
  protected readonly scene = computed(() => sceneOf(this.design(), this.options(), this.view()));
  /** The inside view offers its parts as close-ups; the monogram only when there is one. */
  protected readonly parts = computed<readonly StagePart[]>(() =>
    this.view() === 'inside' ? INSIDE_PARTS.filter((p) => p.label !== 'Monogram' || !!this.design().monogram) : []);
}
