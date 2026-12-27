import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Measurements shown on the figure from the waist down. */
const LOWER: ReadonlySet<string> = new Set(['trouser_waist', 'seat', 'thigh', 'knee', 'leg_opening', 'rise', 'inseam', 'outseam', 'trouser_length']);

/**
 * Where the tape goes: a plain figure with one measurement drawn on it.
 * Solid line: in front of the body. Dashed line: the tape passes behind, or runs down the back.
 * Codes it does not know are shown as the figure alone.
 */
@Component({
  selector: 'app-measure-guide',
  template: `
    <svg viewBox="0 0 300 470" role="img" [attr.aria-label]="label()">
      <!-- figure: the whole body, or from the waist down for the trouser measurements -->
      @if (lower()) {
        <g class="body">
          <path d="M98,24 L202,24 Q210,70 212,112 L209,240 L201,438 Q212,446 214,454 L160,454 L153,186 L147,186 L140,454 L86,454 Q88,446 99,438 L91,240 L88,112 Q90,70 98,24 Z" />
        </g>
      } @else {
      <g class="body">
        <ellipse cx="150" cy="50" rx="25" ry="31" />
        <path d="M138,78 L138,96 Q118,104 88,114 Q72,122 70,150 L62,238 Q58,270 56,300 Q52,326 60,330 Q70,332 74,318 L84,246 Q92,210 100,168
                 L104,236 Q98,280 96,330 L100,470 L144,470 L150,352 L156,470 L200,470 L204,330 Q202,280 196,236
                 L200,168 Q208,210 216,246 L226,318 Q230,332 240,330 Q248,326 244,300 Q242,270 238,238 L230,150 Q228,122 212,114 Q182,104 162,96 L162,78 Z" />
      </g>
      }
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
          @case ('bicep') {
            <path class="behind" d="M206,176 Q219,168 232,174" />
            <path d="M206,176 Q219,186 232,174" />
            <circle cx="206" cy="176" r="3.2" /><circle cx="232" cy="174" r="3.2" />
          }
          @case ('wrist') {
            <path class="behind" d="M225,296 Q234,289 243,293" />
            <path d="M225,296 Q234,303 243,293" />
            <circle cx="225" cy="296" r="3.2" /><circle cx="243" cy="293" r="3.2" />
          }
          @case ('shirt_length') {
            <path class="behind" d="M150,92 L150,338" />
            <path d="M138,92 h24 M138,338 h24" />
            <circle cx="150" cy="92" r="4" /><circle cx="150" cy="338" r="4" />
          }
          @case ('trouser_waist') {
            <path class="behind" d="M97,34 Q150,20 203,34" />
            <path d="M97,34 Q150,52 203,34" />
            <circle cx="97" cy="34" r="3.2" /><circle cx="203" cy="34" r="3.2" />
          }
          @case ('seat') {
            <path class="behind" d="M88,112 Q150,96 212,112" />
            <path d="M88,112 Q150,132 212,112" />
            <circle cx="88" cy="112" r="3.2" /><circle cx="212" cy="112" r="3.2" />
          }
          @case ('thigh') {
            <path class="behind" d="M154,206 Q182,196 210,206" />
            <path d="M154,206 Q182,220 210,206" />
            <circle cx="154" cy="206" r="3.2" /><circle cx="210" cy="206" r="3.2" />
          }
          @case ('knee') {
            <path class="behind" d="M156,312 Q181,303 206,312" />
            <path d="M156,312 Q181,325 206,312" />
            <circle cx="156" cy="312" r="3.2" /><circle cx="206" cy="312" r="3.2" />
          }
          @case ('leg_opening') {
            <path class="behind" d="M159,430 Q180,422 201,430" />
            <path d="M159,430 Q180,441 201,430" />
            <circle cx="159" cy="430" r="3.2" /><circle cx="201" cy="430" r="3.2" />
          }
          @case ('rise') {
            <path d="M150,28 L150,184" />
            <path class="behind" d="M150,184 Q138,150 132,28" />
            <circle cx="150" cy="28" r="4" /><circle cx="132" cy="28" r="4" />
          }
          @case ('inseam') {
            <path d="M155,190 L161,452" />
            <path d="M149,452 h24" />
            <circle cx="155" cy="190" r="4" /><circle cx="161" cy="452" r="4" />
          }
          @case ('trouser_length') {
            <path d="M206,30 Q214,112 211,240 L203,440" />
            <path d="M191,440 h24" />
            <circle cx="206" cy="30" r="4" /><circle cx="203" cy="440" r="4" />
          }
          @case ('half_back') {
            <path class="behind" d="M150,128 L207,128" />
            <path d="M150,118 v20 M207,118 v20" />
            <circle cx="150" cy="128" r="4" /><circle cx="207" cy="128" r="4" />
          }
          @case ('outseam') {
            <path d="M206,30 Q214,112 211,240 L203,452" />
            <path d="M191,452 h24" />
            <circle cx="206" cy="30" r="4" /><circle cx="203" cy="452" r="4" />
          }
          @case ('waistcoat_length') {
            <path d="M162,96 L162,262" />
            <path d="M150,262 h24" />
            <circle cx="162" cy="96" r="4" /><circle cx="162" cy="262" r="4" />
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
  protected readonly lower = computed(() => LOWER.has(this.code()));

  protected readonly note: Record<string, string | undefined> = {
    shoulder: 'Dotted line: across your back.',
    half_back: 'Dotted line: across your back, from your spine to where the sleeve is sewn on.',
    jacket_length: 'Dotted line: down the centre of your back.',
    shirt_length: 'Dotted line: down the centre of your back.',
    bicep: 'Dotted line: the tape goes round the back of your arm.',
    wrist: 'Dotted line: the tape goes round the back of your wrist.',
    chest: 'Dotted line: the tape goes round your back.',
    waist: 'Dotted line: the tape goes round your back.',
    hip: 'Dotted line: the tape goes round your back.',
    neck: 'Dotted line: the tape goes round the back of your neck.',
    trouser_waist: 'Dotted line: the tape goes round your back.',
    seat: 'Dotted line: the tape goes round your back.',
    thigh: 'Dotted line: the tape goes round the back of your leg.',
    knee: 'Dotted line: the tape goes round the back of your knee.',
    leg_opening: 'Dotted line: round the back of the trouser bottom.',
    rise: 'Dotted line: between your legs and up to the back of the waist.',
  };
}
