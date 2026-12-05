import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { Scene } from '../jacket-designer/render/jacket-scene';
import { GarmentPicture, garmentPictures } from './garment-picture';

/** One garment of the design, drawn from each side the studio can draw it. A waistcoat has no side view. */
export interface SpinPiece { title: string; front: Scene; back: Scene; side?: Scene }
/** One thing the customer chose, named under the preview. */
export interface SpinChoice { label: string; value: string }

/** One face of a turning garment: a picture, and the angle of the turn at which it faces the customer. */
interface Face { url: string; at: number; mirrored: boolean }
interface Turning { title: string; faces: Face[] }

/** The difference between two angles, from -180 to 180. */
export function turnBetween(angle: number, face: number): number {
  return ((((angle - face) % 360) + 540) % 360) - 180;
}

/**
 * How a face is shown at a given turn: swung away by the angle it is off, and faded out as the next face takes
 * over. `reach` is half the gap to the neighbouring face (45 with four faces, 90 with two).
 */
export function faceAt(angle: number, face: number, reach: number): { turn: number; opacity: number } {
  const turn = turnBetween(angle, face);
  const off = Math.abs(turn);
  const opacity = off >= 90 ? 0 : Math.max(0, Math.min(1, (reach + 7 - off) / 14));
  return { turn, opacity };
}

/**
 * Everything the customer designed, side by side, turning together. Each garment is the studio's own drawing of
 * its front, side and back, turned in perspective as the customer drags, so it reads as walking round the
 * garments. They are drawings seen from four sides, not solid models: between two sides one fades into the next.
 */
@Component({
  selector: 'app-spin-view',
  template: `
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="spin-title">
      <header class="sheet__head">
        <h2 id="spin-title">Your {{ noun() }}, all round</h2>
        <button type="button" class="sheet__close" (click)="closed.emit()" aria-label="Close">
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" /></svg>
        </button>
      </header>

      <div class="turntable" tabindex="0" role="img" [attr.aria-label]="'Your ' + noun() + ' seen from the ' + facing() + '. Drag, or use the arrow keys, to turn.'"
        [class.is-dragging]="dragging()" (pointerdown)="grab($event)" (pointermove)="drag($event)" (pointerup)="release($event)" (pointercancel)="release($event)"
        (keydown.arrowLeft)="step(-15, $event)" (keydown.arrowRight)="step(15, $event)" [style.--n]="turning().length || 1">
        @if (state() === 'ready') {
          @for (piece of turning(); track piece.title) {
            <figure class="piece">
              <div class="piece__turn">
                @for (face of piece.faces; track face.at) {
                  @let shown = show(face.at, piece.faces.length);
                  <img class="piece__face" [src]="face.url" alt="" draggable="false"
                    [style.opacity]="shown.opacity" [style.transform]="'rotateY(' + shown.turn + 'deg)' + (face.mirrored ? ' scaleX(-1)' : '')" />
                }
              </div>
              <figcaption>{{ piece.title }}</figcaption>
            </figure>
          }
        } @else if (state() === 'drawing') {
          <p class="turntable__wait" role="status">Drawing your {{ noun() }} from every side…</p>
        } @else {
          <p class="turntable__wait" role="alert">This browser cannot draw the preview. Your design is not affected.</p>
        }
      </div>

      <div class="sheet__tools">
        <div class="turn" role="group" aria-label="Turn">
          <button type="button" class="turn__btn" (click)="glide(-90)" aria-label="Turn left">
            <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M12.5 4.5L7 10l5.5 5.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
          </button>
          <span class="turn__facing" aria-live="polite">{{ facing() }}</span>
          <button type="button" class="turn__btn" (click)="glide(90)" aria-label="Turn right">
            <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M7.5 4.5L13 10l-5.5 5.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
          </button>
          <button type="button" class="turn__auto" [class.is-on]="spinning()" [attr.aria-pressed]="spinning()" (click)="toggleSpin()">{{ spinning() ? 'Stop turning' : 'Turn slowly' }}</button>
        </div>
        @if (chosen().length) {
          <dl class="chosen">
            @for (c of chosen(); track c.label) { <div><dt>{{ c.label }}</dt><dd>{{ c.value }}</dd></div> }
          </dl>
        }
        <p class="sheet__note">Drag the picture to turn it. These are drawings of your design from each side.</p>
      </div>
    </div>
  `,
  styles: `
    :host { position: fixed; inset: 0; z-index: 300; display: block; background: #fff; animation: up 0.25s ease-out both; }
    @keyframes up { from { opacity: 0; transform: translateY(12px); } }
    .sheet { height: 100%; display: flex; flex-direction: column; }
    .sheet__head {
      flex: none; display: flex; align-items: center; justify-content: space-between; gap: 12px;
      padding: max(12px, env(safe-area-inset-top)) max(20px, env(safe-area-inset-right)) 12px max(20px, env(safe-area-inset-left)); border-bottom: 1px solid #e8e8ed;
    }
    .sheet__head h2 { margin: 0; font-size: 19px; font-weight: 600; letter-spacing: -0.01em; }
    .sheet__close { display: grid; place-items: center; width: 40px; height: 40px; border: 0; border-radius: 50%; background: #f5f5f7; color: #1d1d1f; cursor: pointer; }
    .sheet__close:hover { background: #e8e8ed; }

    .turntable {
      flex: 1 1 auto; min-height: 0; display: flex; align-items: center; justify-content: center; gap: 0;
      padding: 12px 16px; overflow: hidden; cursor: grab; touch-action: pan-y; user-select: none; -webkit-user-select: none; outline: none;
      background: radial-gradient(ellipse 60% 62% at 50% 46%, #fbfbfc 0%, #f1f1f4 60%, #e9e9ed 100%);
    }
    .turntable:focus-visible { box-shadow: inset 0 0 0 2px #0071e3; }
    .turntable.is-dragging { cursor: grabbing; }
    .turntable__wait { margin: auto; font-size: 15px; color: #6e6e73; }
    .piece { flex: none; height: 100%; margin: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; }
    /* Each garment turns about its own middle, seen from a little way off. */
    /* As tall as the window allows, and never so wide that the last garment is pushed off the side. */
    .piece__turn { position: relative; height: min(calc(100% - 26px), 680px, calc((100vw - 32px) / var(--n, 1) * 1.414)); aspect-ratio: 444 / 628; perspective: 1400px; }
    .piece__face { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; backface-visibility: hidden; will-change: transform, opacity; pointer-events: none; }
    .piece figcaption { font-size: 13px; font-weight: 600; color: #1d1d1f; }

    .sheet__tools {
      flex: none; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 10px 28px;
      padding: 12px max(20px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(20px, env(safe-area-inset-left)); border-top: 1px solid #e8e8ed;
    }
    .turn { display: flex; align-items: center; gap: 8px; }
    .turn__btn { display: grid; place-items: center; width: 40px; height: 40px; border: 1px solid #d2d2d7; border-radius: 50%; background: #fff; color: #1d1d1f; cursor: pointer; }
    .turn__btn:hover { border-color: #86868b; }
    .turn__facing { min-width: 64px; text-align: center; font-size: 14px; font-weight: 600; text-transform: capitalize; }
    .turn__auto { min-height: 40px; margin-left: 6px; padding: 0 16px; border: 1px solid #d2d2d7; border-radius: 980px; background: #fff; font: inherit; font-size: 14px; color: #1d1d1f; cursor: pointer; }
    .turn__auto.is-on { background: #1d1d1f; border-color: #1d1d1f; color: #fff; }
    .chosen { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 20px; margin: 0; font-size: 13px; }
    .chosen div { display: flex; gap: 6px; }
    .chosen dt { color: #6e6e73; }
    .chosen dd { margin: 0; font-weight: 600; color: #1d1d1f; }
    .sheet__note { flex: 1 1 100%; margin: 0; text-align: center; font-size: 12px; color: #6e6e73; }

    @media (prefers-reduced-motion: reduce) { :host { animation: none; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closed.emit()' },
})
export class SpinView {
  /** The garments to show, in the order they are laid out. Read once, when the preview opens. */
  readonly pieces = input.required<readonly SpinPiece[]>();
  /** Cloth, lining and button photos the drawings use: fetched before anything is drawn. */
  readonly photos = input<readonly string[]>([]);
  readonly chosen = input<readonly SpinChoice[]>([]);
  readonly noun = input('design');
  readonly closed = output<void>();

  protected readonly state = signal<'drawing' | 'ready' | 'failed'>('drawing');
  protected readonly turning = signal<Turning[]>([]);
  /** How far the garments are turned, in degrees: 0 faces the customer, 180 shows the back. */
  protected readonly angle = signal(0);
  protected readonly dragging = signal(false);
  protected readonly spinning = signal(false);
  protected readonly facing = computed(() => ['front', 'side', 'back', 'side'][Math.round((((this.angle() % 360) + 360) % 360) / 90) % 4]);

  private from = { x: 0, angle: 0 };
  private frame = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.frame));
    // Drawn after the sheet is on screen, so it opens at once and says what it is doing.
    setTimeout(() => void this.draw(), 60);
  }

  protected show(face: number, faces: number): { turn: number; opacity: number } {
    return faceAt(this.angle(), face, faces > 2 ? 45 : 90);
  }

  private async draw(): Promise<void> {
    const pieces = this.pieces();
    const shots = pieces.flatMap((p, i) => [
      { view: `${i}:0`, label: p.title, scene: p.front },
      ...(p.side ? [{ view: `${i}:90`, label: p.title, scene: p.side }] : []),
      { view: `${i}:180`, label: p.title, scene: p.back },
    ]);
    const pictures = await garmentPictures(shots, this.photos(), 900, true);
    if (!pictures.length) {
      this.state.set('failed');
      return;
    }
    this.turning.set(pieces.map((p, i) => ({ title: p.title, faces: faces(pictures.filter((x) => x.view.startsWith(`${i}:`))) })));
    this.state.set('ready');
  }

  protected grab(e: PointerEvent): void {
    if (this.state() !== 'ready') {
      return;
    }
    this.stop();
    this.from = { x: e.clientX, angle: this.angle() };
    this.dragging.set(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  protected drag(e: PointerEvent): void {
    if (this.dragging()) {
      // A drag across about half the picture turns the garments right round.
      this.angle.set(this.from.angle + (e.clientX - this.from.x) * 0.6);
    }
  }

  protected release(e: PointerEvent): void {
    if (this.dragging()) {
      this.dragging.set(false);
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    }
  }

  protected step(by: number, e?: Event): void {
    e?.preventDefault();
    this.stop();
    this.angle.update((a) => a + by);
  }

  /** Turns smoothly to the next side. */
  protected glide(by: number): void {
    this.stop();
    const start = this.angle(), end = Math.round((start + by) / 90) * 90, began = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - began) / 520);
      this.angle.set(start + (end - start) * (1 - Math.pow(1 - t, 3)));
      if (t < 1) {
        this.frame = requestAnimationFrame(tick);
      }
    };
    this.frame = requestAnimationFrame(tick);
  }

  protected toggleSpin(): void {
    if (this.spinning()) {
      this.stop();
      return;
    }
    this.spinning.set(true);
    let last = performance.now();
    const tick = (now: number) => {
      this.angle.update((a) => a + ((now - last) / 1000) * 40);
      last = now;
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }

  private stop(): void {
    cancelAnimationFrame(this.frame);
    this.spinning.set(false);
  }
}

/** The faces of one garment round the turn. The side picture, mirrored, serves for the other side. */
function faces(pictures: readonly GarmentPicture[]): Face[] {
  const at = (p: GarmentPicture) => Number(p.view.split(':')[1]);
  const list: Face[] = pictures.map((p) => ({ url: p.url, at: at(p), mirrored: false }));
  const side = pictures.find((p) => at(p) === 90);
  return side ? [...list, { url: side.url, at: 270, mirrored: true }] : list;
}
