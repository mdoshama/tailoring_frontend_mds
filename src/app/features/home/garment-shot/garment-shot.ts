import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { GarmentArt, FlatGarment } from '../../../shared/garment-art/garment-art';
import { JacketStage } from '../../design/jacket-designer/jacket-stage';
import { Cloth, DEFAULT_DESIGN, FABRICS, JacketDesign } from '../../design/jacket-designer/jacket-options';

const find = (id: string): Cloth => FABRICS.find((f) => f.id === id) ?? FABRICS[0];

/** Pale blue end-on-end shirting, for the shirt drawing only. */
const SHIRTING: Cloth = { id: 'shirting', label: 'Blue shirting', note: 'Cotton', base: '#a9c3de', accent: '#c4d7ea', edge: '#6f8cab', pattern: 'twill', grain: [0.9, 0.9, 0.35] };

/** A studio product shot: the garment drawn on a soft backdrop, in place of a photograph. */
@Component({
  selector: 'app-garment-shot',
  imports: [GarmentArt, JacketStage],
  template: `
    <div class="shot" [class.shot--dark]="dark()" role="img" [attr.aria-label]="label()">
      @if (jacket(); as d) {
        <div class="shot__jacket"><app-jacket-stage class="shot__stage" [design]="d" [interactive]="false" [label]="label()" /></div>
      } @else {
        <app-garment-art class="shot__art" [kind]="flat()" [cloth]="flatCloth()" [label]="label()" />
      }
    </div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; }
    .shot {
      position: relative; flex: 1 1 auto; display: grid; place-items: end center; overflow: hidden;
      background: radial-gradient(ellipse 70% 60% at 50% 38%, #fbfaf7 0%, #ece8e0 70%, #e2ddd3 100%);
    }
    .shot--dark { background: radial-gradient(ellipse 70% 60% at 50% 38%, #3a3a3d 0%, #232325 70%, #151516 100%); }
    .shot__art { width: min(56%, 340px); align-self: center; margin: 4% 0; }
    .shot__jacket { position: absolute; inset: 5% 0 -16%; }
    .shot__stage { width: 100%; height: 100%; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GarmentShot {
  readonly garment = input.required<string>();
  readonly label = input('Garment');
  readonly dark = input(false);

  protected readonly jacket = computed<JacketDesign | null>(() => {
    switch (this.garment()) {
      case 'suit': return { ...DEFAULT_DESIGN, fabric: 'charcoal-pinstripe', closure: 'sb2', lining: 'burgundy' };
      case 'three-piece': return { ...DEFAULT_DESIGN, fabric: 'grey-flannel', lining: 'navy' };
      case 'jacket': return { ...DEFAULT_DESIGN, fabric: 'navy-herringbone', buttons: 'horn-dark' };
      default: return null;
    }
  });
  protected readonly flat = computed<FlatGarment>(() => {
    const g = this.garment();
    return g === 'shirt' ? 'shirt' : g === 'waistcoat' ? 'waistcoat' : 'trouser';
  });
  protected readonly flatCloth = computed(() => {
    switch (this.garment()) {
      case 'shirt': return SHIRTING;
      case 'waistcoat': return find('brown-herringbone');
      default: return find('charcoal-twill');
    }
  });
}
