import { ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, computed, input, viewChild } from '@angular/core';
import { Cloth, Lining, Weave } from '../jacket-options';
import { clothMaterial, liningMaterial } from '../render/jacket-scene';
import { canPaintCloth, paintCloth } from '../render/swatch-painter';

let nextId = 0;
const TILE: Record<Weave, number> = { solid: 8, twill: 5, pinstripe: 20, chalkstripe: 28, herringbone: 16, windowpane: 36, birdseye: 5, fleck: 26, linen: 4, poplin: 4, oxford: 6, endonend: 4, bengal: 14, gingham: 24 };

export interface SwatchLike { base: string; accent: string; pattern: Weave | 'stripe' | 'dot'; grain?: readonly [number, number, number]; thumb?: string }

/** A square of cloth: the uploaded photo when there is one, otherwise the cloth woven on the spot (or drawn, without WebGL). */
@Component({
  selector: 'app-cloth-swatch',
  template: `
    @if (cloth().thumb; as src) {
      <img [src]="src" alt="" loading="lazy" />
    } @else if (woven) {
      <canvas #c width="176" height="176" aria-hidden="true"></canvas>
    } @else {
      <svg viewBox="0 0 60 60" aria-hidden="true">
        <defs>
          <pattern [attr.id]="uid" patternUnits="userSpaceOnUse" [attr.width]="tile()" [attr.height]="tile()" [attr.patternTransform]="'scale(' + scale() + ')'">
            <rect [attr.width]="tile()" [attr.height]="tile()" [attr.fill]="cloth().base" />
            @switch (cloth().pattern) {
              @case ('twill') { <path d="M-1,6 L6,-1" [attr.stroke]="cloth().accent" stroke-width="1" /> }
              @case ('pinstripe') { <path d="M10,0 V20" [attr.stroke]="cloth().accent" stroke-width="0.9" /> }
              @case ('chalkstripe') { <path d="M14,0 V28" [attr.stroke]="cloth().accent" stroke-width="1.8" stroke-dasharray="1.6 0.8" opacity="0.55" /> }
              @case ('herringbone') { <path d="M0,8 L8,0 M0,16 L8,8 M8,0 L16,8 M8,8 L16,16" [attr.stroke]="cloth().accent" stroke-width="1.1" fill="none" /> }
              @case ('windowpane') { <path d="M18,0 V36 M0,18 H36" [attr.stroke]="cloth().accent" stroke-width="1.1" opacity="0.8" /> }
              @case ('birdseye') { <circle cx="2.5" cy="2.5" r="0.8" [attr.fill]="cloth().accent" /> }
              @case ('linen') { <path d="M0,2 H4 M2,0 V4" [attr.stroke]="cloth().accent" stroke-width="0.5" opacity="0.6" /> }
              @case ('fleck') {
                <path d="M-1,6 L6,-1 M12,19 L19,12" [attr.stroke]="cloth().accent" stroke-width="1" />
                <circle cx="4" cy="16" r="0.9" fill="#c98b4a" /><circle cx="17" cy="3" r="0.8" fill="#e9dfc8" />
                <circle cx="11" cy="22" r="0.9" fill="#7c2f2a" /><circle cx="22" cy="12" r="0.8" fill="#3f6d7a" />
              }
              @case ('stripe') { <rect x="3" width="2" height="8" [attr.fill]="cloth().accent" /> }
              @case ('dot') { <circle cx="4" cy="4" r="1.2" [attr.fill]="cloth().accent" /> }
            }
          </pattern>
          <filter [attr.id]="uid + 'g'" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" [attr.baseFrequency]="freq()" numOctaves="2" seed="7" />
            <feColorMatrix type="matrix" [attr.values]="matrix()" />
            <feComposite in2="SourceAlpha" operator="in" result="g" />
            <feMerge><feMergeNode in="SourceGraphic" /><feMergeNode in="g" /></feMerge>
          </filter>
          <radialGradient [attr.id]="uid + 'l'" cx="0.3" cy="0.25" r="0.9">
            <stop offset="0" stop-color="#fff" stop-opacity="0.12" /><stop offset="1" stop-color="#000" stop-opacity="0.18" />
          </radialGradient>
        </defs>
        <rect width="60" height="60" [attr.fill]="'url(#' + uid + ')'" [attr.filter]="'url(#' + uid + 'g)'" />
        <rect width="60" height="60" [attr.fill]="'url(#' + uid + 'l)'" />
      </svg>
    }
  `,
  styles: ':host{display:block;overflow:hidden}img,svg,canvas{display:block;width:100%;height:100%;object-fit:cover}',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClothSwatch {
  readonly cloth = input.required<SwatchLike>();
  /** Swatches show the weave a little larger than on the jacket. */
  readonly scale = input(1.4);

  protected readonly uid = `sw${nextId++}`;
  protected readonly woven = canPaintCloth();
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('c');

  constructor() {
    afterRenderEffect(() => {
      const el = this.canvas()?.nativeElement;
      const c = this.cloth();
      if (!el) {
        return;
      }
      const lining = c.pattern === 'stripe' || c.pattern === 'dot' || !c.grain;
      const mat = lining
        ? liningMaterial({ id: '', label: '', base: c.base, accent: c.accent, pattern: c.pattern === 'stripe' || c.pattern === 'dot' ? c.pattern : 'solid' } as Lining)
        : clothMaterial({ id: '', label: '', note: '', edge: c.base, base: c.base, accent: c.accent, pattern: c.pattern, grain: c.grain } as Cloth);
      // about 6.5 cm of cloth at the default scale, less when a closer look is asked for
      paintCloth(el, mat, 9 / this.scale());
    });
  }
  protected readonly tile = computed(() => {
    const p = this.cloth().pattern;
    return p === 'stripe' || p === 'dot' ? 8 : TILE[p];
  });
  protected readonly freq = computed(() => {
    const g = this.cloth().grain ?? [1.3, 1.3, 0.5];
    return `${g[0]} ${g[1]}`;
  });
  protected readonly matrix = computed(() => {
    const c = this.cloth();
    const g = c.grain ?? [1.3, 1.3, 0.5];
    const rgb = [1, 3, 5].map((i) => parseInt(c.base.slice(i, i + 2), 16) / 255);
    const dark = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2] < 0.3;
    const tone = dark ? 1 : 0;
    const k = g[2] * (dark ? 0.2 : 0.6);
    return `0 0 0 0 ${tone} 0 0 0 0 ${tone} 0 0 0 0 ${tone} ${k} 0 0 0 ${-0.3 * k}`;
  });
}
