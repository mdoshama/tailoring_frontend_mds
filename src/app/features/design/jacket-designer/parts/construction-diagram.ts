import { ChangeDetectionStrategy, Component, input } from '@angular/core';

let nextId = 0;

/**
 * A cut-away of one jacket front, showing what is inside:
 * floating canvas (hatched), the chest piece, and fused interlining (dotted).
 * The outside of the jacket is the same for all three.
 */
@Component({
  selector: 'app-construction-diagram',
  template: `
    <svg viewBox="0 0 180 290" role="img" [attr.aria-label]="label[kind()]">
      <defs>
        <pattern [attr.id]="uid + 'h'" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="6" height="6" fill="#e3cfa6" /><path d="M0,0 V6" stroke="#b8975c" stroke-width="1.1" />
        </pattern>
        <pattern [attr.id]="uid + 'd'" width="5" height="5" patternUnits="userSpaceOnUse">
          <rect width="5" height="5" fill="#dfe3e7" /><circle cx="2.5" cy="2.5" r="0.9" fill="#8794a1" />
        </pattern>
        <pattern [attr.id]="uid + 'p'" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-30)">
          <path d="M1,3.5 h4" stroke="#8a6a35" stroke-width="0.8" stroke-linecap="round" />
        </pattern>
        <clipPath [attr.id]="uid + 'c'"><path [attr.d]="panel" /></clipPath>
      </defs>
      <!-- The outer cloth, cut away to show the inside -->
      <path [attr.d]="panel" fill="#f6f2ea" stroke="#8c826f" stroke-width="1.2" stroke-linejoin="round" />
      <g [attr.clip-path]="'url(#' + uid + 'c)'">
        @switch (kind()) {
          @case ('full') {
            <path [attr.d]="canvasFull" [attr.fill]="'url(#' + uid + 'h)'" opacity="0.95" />
            <path [attr.d]="chest" fill="#c9a86e" opacity="0.55" />
          }
          @case ('half') {
            <path [attr.d]="front" [attr.fill]="'url(#' + uid + 'd)'" />
            <path [attr.d]="canvasHalf" [attr.fill]="'url(#' + uid + 'h)'" opacity="0.95" />
            <path [attr.d]="chest" fill="#c9a86e" opacity="0.55" />
            <path d="M40,170 Q96,182 150,170" fill="none" stroke="#8c826f" stroke-width="0.8" stroke-dasharray="3 2" />
          }
          @case ('fused') {
            <path [attr.d]="front" [attr.fill]="'url(#' + uid + 'd)'" />
          }
        }
      </g>
      <!-- Lapel, rolled over the front -->
      <path [attr.d]="lapel" fill="#efe9de" stroke="#8c826f" stroke-width="1.1" stroke-linejoin="round" />
      @if (kind() === 'fused') {
        <path [attr.d]="lapel" [attr.fill]="'url(#' + uid + 'd)'" opacity="0.6" />
      } @else {
        <path [attr.d]="lapel" [attr.fill]="'url(#' + uid + 'p)'" />
      }
      <path d="M150,150 Q140,80 128,20" fill="none" stroke="#6f6656" stroke-width="1" stroke-dasharray="3 2.5" />
      <path d="M40,36 C34,70 32,100 36,128" fill="none" stroke="#8c826f" stroke-width="0.8" />
    </svg>
  `,
  styles: ':host{display:block}svg{display:block;width:100%;height:100%}',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConstructionDiagram {
  readonly kind = input.required<string>();

  protected readonly uid = `cd${nextId++}-`;
  protected readonly label: Record<string, string> = {
    full: 'Full canvas: canvas from the shoulder to the hem, with a chest piece and a padded lapel.',
    half: 'Half canvas: canvas and chest piece in the upper front and lapel, fused interlining below.',
    fused: 'Fused: an interlining bonded to the whole front, including the lapel.',
  };

  protected readonly panel = 'M128,18 L40,34 C34,66 30,98 34,128 C40,170 44,210 38,262 Q88,280 140,266 L150,150 L128,18 Z';
  protected readonly front = 'M128,18 L40,34 C34,66 30,98 34,128 C40,170 44,210 38,262 Q88,280 140,266 L150,150 Z';
  protected readonly canvasFull = 'M124,24 L48,38 C42,70 40,100 44,130 C50,170 52,210 50,262 Q92,272 136,260 L148,152 Z';
  protected readonly canvasHalf = 'M124,24 L48,38 C42,70 40,100 44,130 C46,150 46,160 44,172 Q98,184 150,172 L148,152 Z';
  protected readonly chest = 'M120,28 L52,40 C46,70 46,100 52,126 Q96,138 142,124 L140,90 Z';
  protected readonly lapel = 'M150,150 L128,18 L116,22 L100,66 L112,74 Q136,110 150,150 Z';
}
