import { ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, input, signal, viewChild } from '@angular/core';
import { Cloth } from '../jacket-options';
import { clothMaterial } from '../render/jacket-scene';
import { canPaintCloth, paintCloth } from '../render/swatch-painter';
import { ClothSwatch } from './cloth-swatch';

/** The chosen cloth laid flat under raking light, close enough to see each thread. */
@Component({
  selector: 'app-cloth-loupe',
  imports: [ClothSwatch],
  template: `
    @if (woven) { <canvas #c [width]="size()" [height]="size() * ratio()" aria-hidden="true"></canvas> }
    @else { <app-cloth-swatch [cloth]="cloth()" [scale]="3" /> }
  `,
  styles: ':host{display:block;overflow:hidden}canvas,app-cloth-swatch{display:block;width:100%;height:100%;object-fit:cover}',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClothLoupe {
  readonly cloth = input.required<Cloth>();
  /** Width of cloth shown, in centimetres. */
  readonly cm = input(2.4);
  readonly size = input(640);
  /** Height as a share of the width. */
  readonly ratio = input(0.66);

  protected readonly woven = canPaintCloth();
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('c');
  private readonly photoLoaded = signal(0);

  constructor() {
    afterRenderEffect(() => {
      this.photoLoaded();
      const el = this.canvas()?.nativeElement;
      if (el) {
        paintCloth(el, clothMaterial(this.cloth()), this.cm(), () => this.photoLoaded.update((n) => n + 1));
      }
    });
  }
}
