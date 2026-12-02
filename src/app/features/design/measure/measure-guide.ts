import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Where the tape goes: a plain figure with one measurement drawn on it.
 * Solid line: in front of the body. Dashed line: the tape passes behind, or runs down the back.
 * Codes it does not know are shown as the figure alone.
 */
@Component({
  selector: 'app-measure-guide',
  template: `
    <svg viewBox="0 0 300 470" role="img" [attr.aria-label]="label()">
      <!-- figure -->
      <g class="body">
        <ellipse cx="150" cy="50" rx="25" ry="31" />
        <path d="M138,78 L138,96 Q118,104 88,114 Q72,122 70,150 L62,238 Q58,270 56,300 Q52,326 60,330 Q70,332 74,318 L84,246 Q92,210 100,168
                 L104,236 Q98,280 96,330 L100,470 L144,470 L150,352 L156,470 L200,470 L204,330 Q202,280 196,236
                 L200,168 Q208,210 216,246 L226,318 Q230,332 240,330 Q248,326 244,300 Q242,270 238,238 L230,150 Q228,122 212,114 Q182,104 162,96 L162,78 Z" />
      </g>
      <!-- the measurement -->
      <g class="tape">
        @switch (code()) {
          @case ('neck') {
            <path class="behind" d="M135,93 Q150,84 165,93" />
            <path d="M135,93 Q150,104 165,93" />
            <circle cx="135" cy="93" r="3.2" /><circle cx="165" cy="93" r="3.2" />
          }
          @case ('shoulder') {
            <path class="behind" d="M86,116 Q150,90 214,116" />
            <circle cx="86" cy="116" r="4" /><circle cx="214" cy="116" r="4" />
          }
          @case ('chest') {
            <path class="behind" d="M100,160 Q150,142 200,160" />
            <path d="M100,160 Q150,180 200,160" />
            <circle cx="100" cy="160" r="3.2" /><circle cx="200" cy="160" r="3.2" />
          }
          @case ('waist') {
            <path class="behind" d="M104,232 Q150,216 196,232" />
            <path d="M104,232 Q150,250 196,232" />
            <circle cx="104" cy="232" r="3.2" /><circle cx="196" cy="232" r="3.2" />
          }
          @case ('hip') {
            <path class="behind" d="M97,306 Q150,288 203,306" />
            <path d="M97,306 Q150,326 203,306" />
            <circle cx="97" cy="306" r="3.2" /><circle cx="203" cy="306" r="3.2" />
          }
          @case ('sleeve_length') {
            <path d="M214,116 Q232,170 233,238 L241,300" />
            <circle cx="214" cy="116" r="4" /><circle cx="241" cy="300" r="4" />
          }
          @case ('jacket_length') {
            <path class="behind" d="M150,92 L150,322" />
            <path d="M138,92 h24 M138,322 h24" />
            <circle cx="150" cy="92" r="4" /><circle cx="150" cy="322" r="4" />
          }
        }
      </g>
    </svg>
    @if (note[code()]; as n) { <p>{{ n }}</p> }
  `,
  styles: `
    :host { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; min-height: 0; }
    svg { flex: 1 1 auto; min-height: 0; width: 100%; max-height: 100%; }
    .body { fill: #e6e6eb; stroke: #c4c4cc; stroke-width: 1.5; stroke-linejoin: round; }
    .tape { fill: none; stroke: #a88a5a; stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; }
    .tape circle { fill: #fff; stroke-width: 2.5; }
    .tape .behind { stroke-dasharray: 2 8; }
    .tape path:not(.behind) { animation: draw 0.7s ease-out both; }
    p { flex: none; margin: 0 0 6px; font-size: 12.5px; color: #6e6e73; text-align: center; }
    @keyframes draw { from { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .tape path { animation: none; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MeasureGuide {
  readonly code = input.required<string>();
  readonly label = input('Where to measure');

  protected readonly note: Record<string, string | undefined> = {
    shoulder: 'Dotted line: across your back.',
    jacket_length: 'Dotted line: down the centre of your back.',
    chest: 'Dotted line: the tape goes round your back.',
    waist: 'Dotted line: the tape goes round your back.',
    hip: 'Dotted line: the tape goes round your back.',
    neck: 'Dotted line: the tape goes round the back of your neck.',
  };
}
