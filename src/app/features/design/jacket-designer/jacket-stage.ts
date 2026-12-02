import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { INSIDE_PARTS } from './jacket-close-ups';
import { buildGeometry } from './jacket-geometry';
import { Cloth, DesignOptions, JacketDesign, Lining, SAMPLE_OPTIONS, View, monoLettering } from './jacket-options';
import { JacketPreview } from './jacket-preview';
import { Camera, JacketRenderer } from './render/jacket-renderer';
import { Scene, buildScene } from './render/jacket-scene';

/** The whole garment with a little air round it. */
export const FULL: Camera = { x: 78, y: 6, w: 444, h: 628 };
const MAX_ZOOM = 40;

const UNAVAILABLE_CLOTH: Cloth = { id: '', label: 'Unavailable', note: '', base: '#9a968e', accent: '#a5a199', edge: '#6f6b64', pattern: 'solid', grain: [1.3, 1.3, 0.5] };
const UNAVAILABLE_LINING: Lining = { id: '', label: 'Unavailable', base: '#cfcac0', accent: '#cfcac0', pattern: 'solid' };

function pick<T extends { id: string }>(items: readonly T[], id: string): T | undefined {
  return id ? items.find((i) => i.id === id) : items[0];
}

/** Everything the renderer needs to draw one design from the given stock. */
export function sceneOf(d: JacketDesign, o: DesignOptions, view: View): Scene {
  const cloth = pick(o.fabrics, d.fabric) ?? UNAVAILABLE_CLOTH;
  const button = pick(o.buttons, d.buttons);
  const mono = monoLettering(d);
  return buildScene({
    geo: buildGeometry(d), design: d, view, cloth,
    lining: pick(o.linings, d.lining) ?? UNAVAILABLE_LINING,
    button: { base: button?.base ?? (button?.swatch?.startsWith('#') ? button.swatch : '#4a3a2e'), rim: button?.rim ?? '#2a1f18', material: button?.kind, photo: button?.photo },
    thread: o.threads.find((t) => t.id === d.thread)?.colour || cloth.edge,
    monoColour: pick(o.monoThreads, d.monoThread)?.colour ?? '#d0aa4a',
    monoText: mono.text,
    monoFont: mono.family,
    monoItalic: mono.italic,
  });
}

/**
 * The main jacket picture: woven cloth under studio light, redrawn on every change.
 * Scroll, pinch or use the buttons to zoom down to single threads; drag to move.
 * Browsers without WebGL 2 get the drawn jacket instead.
 */
@Component({
  selector: 'app-jacket-stage',
  imports: [JacketPreview],
  template: `
    @if (webgl) {
      <canvas #canvas role="img" [class.still]="!interactive()" [attr.aria-label]="label()"
        (wheel)="onWheel($event)" (pointerdown)="onDown($event)" (pointermove)="onMove($event)"
        (pointerup)="onUp($event)" (pointercancel)="onUp($event)" (dblclick)="onDouble($event)"></canvas>
      @if (interactive() && view() === 'inside') {
        <div class="parts" role="group" aria-label="Part of the inside to look at">
          @for (p of parts; track p.label) {
            @if (p.label !== 'Monogram' || design().monogram) {
              <button type="button" [class.is-on]="shown(p.cam)" [attr.aria-pressed]="shown(p.cam)" (click)="look(p.cam)">{{ p.label }}</button>
            }
          }
        </div>
      }
      @if (interactive()) {
      <div class="zoom">
        <button type="button" (click)="step(1.7)" [disabled]="zoom() <= 1.01" aria-label="Zoom out">−</button>
        <span aria-live="polite">{{ zoom() < 1.05 ? 'Scroll or pinch to zoom' : zoom().toFixed(1) + '×' }}</span>
        <button type="button" (click)="step(1 / 1.7)" [disabled]="zoom() >= MAX" aria-label="Zoom in">+</button>
        @if (zoom() > 1.05) { <button type="button" class="zoom__reset" (click)="reset()">Reset</button> }
        @if (canFill) { <button type="button" class="zoom__reset" (click)="fill()" [attr.aria-pressed]="filled()">{{ filled() ? 'Close' : 'Full screen' }}</button> }
      </div>
      }
    } @else {
      <app-jacket-preview class="fallback" [design]="design()" [options]="options()" [view]="view()" [label]="label()" />
    }
  `,
  styles: `
    :host { position: relative; display: block; min-height: 0; overflow: hidden; }
    canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; cursor: grab; }
    canvas:active { cursor: grabbing; }
    canvas.still { pointer-events: none; touch-action: auto; cursor: default; }
    .fallback { position: absolute; inset: 4% 6%; }
    .parts { position: absolute; top: 12px; left: 50%; transform: translateX(-50%); display: flex; gap: 2px; padding: 3px; border-radius: 999px; background: rgba(255, 255, 255, 0.82); backdrop-filter: blur(12px); box-shadow: 0 1px 6px rgba(0, 0, 0, 0.08); white-space: nowrap; max-width: calc(100% - 16px); overflow-x: auto; }
    .parts button { border: 0; background: none; font: inherit; font-size: 12.5px; color: #48484a; padding: 6px 11px; border-radius: 999px; cursor: pointer; }
    .parts button:hover { color: #1d1d1f; }
    .parts button.is-on { background: #1d1d1f; color: #fff; }
    .parts button:focus-visible { outline: 2px solid #0071e3; outline-offset: 1px; }
    :host(:fullscreen) { background: #f5f5f7; }
    .zoom { position: absolute; left: 50%; bottom: 6px; transform: translateX(-50%); display: flex; align-items: center; gap: 6px; padding: 4px; border-radius: 999px; background: rgba(255, 255, 255, 0.78); box-shadow: 0 1px 4px rgba(0, 0, 0, 0.1); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); color: #1c1b19; font-size: 12px; white-space: nowrap; }
    .zoom span { padding: 0 6px; min-width: 44px; text-align: center; }
    .zoom button { width: 30px; height: 30px; border-radius: 50%; border: 0; background: rgba(28, 27, 25, 0.06); color: inherit; font-size: 16px; line-height: 1; cursor: pointer; }
    .zoom button:hover:not(:disabled) { background: rgba(28, 27, 25, 0.12); }
    .zoom button:disabled { opacity: 0.35; cursor: default; }
    .zoom .zoom__reset { width: auto; padding: 0 12px; font-size: 12px; }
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

  protected readonly parts = INSIDE_PARTS;
  /** The close-up the camera was last sent to, so its button shows as chosen; null once the customer moves away. */
  protected readonly at = signal<Camera | null>(null);
  protected readonly canFill = typeof document !== 'undefined' && !!document.fullscreenEnabled;
  protected readonly filled = signal(false);
  private glideFrame = 0;

  protected readonly webgl = JacketRenderer.supported();
  protected readonly MAX = MAX_ZOOM;
  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private renderer: JacketRenderer | null = null;
  private readonly cam = signal<Camera>({ ...FULL });
  protected readonly zoom = computed(() => FULL.h / this.cam().h);
  private readonly photoLoaded = signal(0);
  private readonly resized = signal(0);
  private frame = 0;
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private pinch = 0;

  private readonly scene = computed(() => sceneOf(this.design(), this.options(), this.view()));

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const canvas = this.canvasRef()?.nativeElement;
      if (!canvas) {
        return;
      }
      try {
        this.renderer = new JacketRenderer(canvas, matchMedia('(max-width: 760px)').matches ? 'medium' : 'high');
      } catch {
        return;
      }
      this.renderer.onInvalidate = () => this.photoLoaded.update((n) => n + 1);
      const ro = new ResizeObserver(() => this.resized.update((n) => n + 1));
      ro.observe(this.host.nativeElement);
      destroy.onDestroy(() => { ro.disconnect(); cancelAnimationFrame(this.frame); this.renderer?.dispose(); });
      this.resized.update((n) => n + 1);
    });
    // A new design or view: rebuild the garment, then draw.
    effect(() => {
      const scene = this.scene();
      this.resized();
      if (this.renderer) {
        this.renderer.setScene(scene);
        this.draw();
      }
    });
    // Camera, size or a loaded photo: draw only.
    effect(() => {
      this.cam(); this.photoLoaded();
      this.draw();
    });
    // Changing view starts again from the whole garment, unless the studio asked for a close-up.
    effect(() => {
      this.view();
      const focus = this.focus();
      untracked(() => (focus ? this.look(focus) : this.jump(null)));
    });
    const onFill = () => this.filled.set(document.fullscreenElement === this.host.nativeElement);
    document.addEventListener('fullscreenchange', onFill);
    destroy.onDestroy(() => { document.removeEventListener('fullscreenchange', onFill); cancelAnimationFrame(this.glideFrame); });
  }

  protected reset(): void {
    this.look(null);
  }

  /** Whether the picture is at this close-up ("Whole" counts only while nothing is zoomed). */
  protected shown(cam: Camera | null): boolean {
    return cam ? this.at() === cam : this.zoom() < 1.05;
  }

  /** Fills the screen with the picture, drawn at the screen's own resolution (up to 4K), and back. */
  protected fill(): void {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void this.host.nativeElement.requestFullscreen?.().catch(() => undefined);
    }
  }

  /** Glides the camera to a close-up, or back to the whole jacket. */
  protected look(target: Camera | null): void {
    cancelAnimationFrame(this.glideFrame);
    const from = this.cam(), to = target ?? FULL;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.jump(target);
      return;
    }
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 420);
      const k = 1 - Math.pow(1 - t, 3);
      const mix = (a: number, b: number) => a + (b - a) * k;
      this.cam.set({ x: mix(from.x, to.x), y: mix(from.y, to.y), w: mix(from.w, to.w), h: mix(from.h, to.h) });
      if (t < 1) {
        this.glideFrame = requestAnimationFrame(tick);
      }
    };
    this.at.set(target);
    this.glideFrame = requestAnimationFrame(tick);
  }

  private jump(target: Camera | null): void {
    cancelAnimationFrame(this.glideFrame);
    this.at.set(target);
    this.cam.set({ ...(target ?? FULL) });
  }

  protected step(factor: number): void {
    const r = this.host.nativeElement.getBoundingClientRect();
    this.zoomAt(r.left + r.width / 2, r.top + r.height / 2, factor);
  }

  protected onWheel(e: WheelEvent): void {
    e.preventDefault();
    this.zoomAt(e.clientX, e.clientY, Math.exp(e.deltaY * 0.0022));
  }

  protected onDown(e: PointerEvent): void {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.pinch = 0;
  }

  protected onMove(e: PointerEvent): void {
    const prev = this.pointers.get(e.pointerId);
    if (!prev) {
      return;
    }
    if (this.pointers.size === 1 && this.zoom() > 1.01) {
      const s = this.fitted().s;
      const c = this.cam();
      this.setCam({ ...c, x: c.x - (e.clientX - prev.x) * s, y: c.y - (e.clientY - prev.y) * s });
    }
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (this.pinch) {
        this.zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, this.pinch / d);
      }
      this.pinch = d;
    }
  }

  protected onUp(e: PointerEvent): void {
    this.pointers.delete(e.pointerId);
    this.pinch = 0;
  }

  protected onDouble(e: MouseEvent): void {
    if (this.zoom() > 1.05) {
      this.reset();
    } else {
      this.zoomAt(e.clientX, e.clientY, 1 / 6);
    }
  }

  /** The camera rectangle widened to the canvas shape, and world units per CSS pixel. */
  private fitted(): { x: number; y: number; s: number } {
    const r = this.host.nativeElement.getBoundingClientRect();
    const ar = r.width / Math.max(1, r.height);
    let { x, y, w, h } = this.cam();
    if (w / h < ar) { const nw = h * ar; x -= (nw - w) / 2; w = nw; } else { const nh = w / ar; y -= (nh - h) / 2; h = nh; }
    return { x, y, s: w / Math.max(1, r.width) };
  }

  private zoomAt(cx: number, cy: number, factor: number): void {
    const r = this.host.nativeElement.getBoundingClientRect();
    const f = this.fitted();
    const c = this.cam();
    const wx = f.x + (cx - r.left) * f.s, wy = f.y + (cy - r.top) * f.s;
    const h = Math.min(FULL.h, Math.max(FULL.h / MAX_ZOOM, c.h * factor));
    const k = h / c.h;
    const w = h * (FULL.w / FULL.h);
    const mx = wx + (c.x + c.w / 2 - wx) * k, my = wy + (c.y + c.h / 2 - wy) * k;
    this.setCam({ x: mx - w / 2, y: my - h / 2, w, h });
  }

  private setCam(c: Camera): void {
    cancelAnimationFrame(this.glideFrame);
    this.at.set(null);
    if (c.h >= FULL.h * 0.999) {
      this.cam.set({ ...FULL });
      return;
    }
    const x = Math.min(FULL.x + FULL.w - c.w * 0.5, Math.max(FULL.x - c.w * 0.5, c.x));
    const y = Math.min(FULL.y + FULL.h - c.h * 0.5, Math.max(FULL.y - c.h * 0.5, c.y));
    this.cam.set({ ...c, x, y });
  }

  /** At most one draw per frame, at the device's own resolution up to 4K. */
  private draw(): void {
    if (!this.renderer || this.frame) {
      return;
    }
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      const r = this.host.nativeElement.getBoundingClientRect();
      if (!this.renderer || r.width < 2 || r.height < 2) {
        return;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const k = Math.min(1, 3840 / (Math.max(r.width, r.height) * dpr));
      this.renderer.render(Math.round(r.width * dpr * k), Math.round(r.height * dpr * k), this.cam());
    });
  }
}
