import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

/** One banner in the sliding picture at the top of the home page. */
export interface Slide {
  id: string;
  eyebrow: string | null;
  title: string;
  body: string | null;
  buttons: readonly { label: string; link: { path: string; query: Record<string, string> | null; fragment: string | undefined }; primary: boolean }[];
  image: { url: string; alt: string; width: number | null; height: number | null } | null;
  light: boolean;
}

/** The slide `step` places on from `index`, going round at either end. */
export function wrap(index: number, step: number, count: number): number {
  return count <= 0 ? 0 : (((index + step) % count) + count) % count;
}

const PAUSE_MS = 6000;
/** A drag shorter than this many pixels is a tap, not a swipe. */
const SWIPE = 48;

/**
 * Full-width photos that slide past one after another, each with its own words and buttons.
 * Staff add them in Admin → Home page with the layout "Sliding banner". It moves on by itself every
 * few seconds, stops while the customer is pointing at it, reading it with the keyboard or has asked
 * their device for less motion, and can be swiped, clicked or stepped with the arrow keys.
 */
@Component({
  selector: 'app-home-slider',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(pointerenter)': 'hover($event, true)', '(pointerleave)': 'hover($event, false)',
    '(focusin)': 'focus($event)', '(focusout)': 'focused = false',
    '(keydown.arrowLeft)': 'go(-1)', '(keydown.arrowRight)': 'go(1)',
  },
  template: `
    <section class="slider" [class.slider--light]="current()?.light" aria-roledescription="carousel" aria-label="Featured">
      <div class="slider__track" [style.transform]="'translate3d(' + offset() + '%, 0, 0)'" [class.is-dragging]="dragging()"
        (pointerdown)="down($event)" (pointermove)="move($event)" (pointerup)="up($event)" (pointercancel)="up($event)">
        @for (s of slides(); track s.id; let i = $index) {
          <div class="slide" [class.slide--light]="s.light" role="group" aria-roledescription="slide"
            [attr.aria-label]="(i + 1) + ' of ' + slides().length" [attr.aria-hidden]="i === index() ? null : 'true'" [attr.inert]="i === index() ? null : ''">
            @if (s.image; as img) {
              <img class="slide__photo" [src]="img.url" [alt]="img.alt" [attr.width]="img.width" [attr.height]="img.height" draggable="false"
                [attr.loading]="i === 0 ? 'eager' : 'lazy'" [attr.fetchpriority]="i === 0 ? 'high' : null" decoding="async" />
            }
            <div class="slide__words">
              @if (s.eyebrow) { <p class="slide__eyebrow">{{ s.eyebrow }}</p> }
              @if (i === 0 && heading()) { <h1 class="slide__title">{{ s.title }}</h1> } @else { <h2 class="slide__title">{{ s.title }}</h2> }
              @if (s.body) { <p class="slide__body">{{ s.body }}</p> }
              @if (s.buttons.length) {
                <div class="slide__actions">
                  @for (b of s.buttons; track b.label) {
                    <a class="btn" [class.btn--primary]="b.primary" [class.btn--secondary]="!b.primary"
                      [routerLink]="b.link.path" [queryParams]="b.link.query" [fragment]="b.link.fragment">{{ b.label }}</a>
                  }
                </div>
              }
            </div>
          </div>
        }
      </div>
      @if (slides().length > 1) {
        <button type="button" class="slider__arrow slider__arrow--prev" aria-label="Previous picture" (click)="go(-1)">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
        </button>
        <button type="button" class="slider__arrow slider__arrow--next" aria-label="Next picture" (click)="go(1)">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
        </button>
        <div class="slider__dots">
          @for (s of slides(); track s.id; let i = $index) {
            <button type="button" class="slider__dot" [class.is-on]="i === index()" [attr.aria-label]="'Picture ' + (i + 1) + ': ' + s.title"
              [attr.aria-current]="i === index() ? 'true' : null" (click)="show(i)"></button>
          }
        </div>
      }
    </section>
  `,
  styles: `
    :host { display: block; outline: none; }
    .slider { position: relative; overflow: hidden; height: clamp(520px, calc(100vh - 49px), 940px); height: clamp(520px, calc(100svh - 49px), 940px); background: #f5f5f7; color: #1d1d1f; }
    .slider__track { display: flex; height: 100%; transition: transform 0.7s cubic-bezier(0.22, 0.61, 0.36, 1); touch-action: pan-y; will-change: transform; }
    .slider__track.is-dragging { transition: none; cursor: grabbing; }
    .slide { position: relative; flex: 0 0 100%; height: 100%; overflow: hidden; display: flex; flex-direction: column; align-items: center; text-align: center; isolation: isolate; }
    .slide__photo { position: absolute; inset: 0; z-index: 0; width: 100%; height: 100%; object-fit: cover; user-select: none; -webkit-user-drag: none; }
    /* A wash behind the words so they stay readable on any photo. */
    .slide::before { content: ''; position: absolute; inset: 0 0 45%; z-index: 1; background: linear-gradient(180deg, rgba(255, 255, 255, 0.72), rgba(255, 255, 255, 0)); pointer-events: none; }
    .slide--light { color: #fff; }
    .slide--light::before { background: linear-gradient(180deg, rgba(0, 0, 0, 0.5), rgba(0, 0, 0, 0)); }
    .slide__words { position: relative; z-index: 2; width: 100%; padding: clamp(36px, 7vh, 84px) 22px 0; }
    .slide__eyebrow { margin: 0 0 10px; font-size: 13px; font-weight: 600; letter-spacing: 0.16em; text-transform: uppercase; color: #9a7b3f; }
    .slide--light .slide__eyebrow { color: #e6d3a8; }
    .slide__title { margin: 0; font-size: clamp(44px, 8.5vw, 104px); font-weight: 700; letter-spacing: -0.04em; line-height: 1; }
    .slide__body { margin: 12px auto 0; max-width: 34ch; font-size: clamp(19px, 2vw, 24px); line-height: 1.25; color: #6e6e73; }
    .slide--light .slide__body { color: rgba(255, 255, 255, 0.86); }
    .slide__actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; margin-top: 22px; }
    .slider__arrow { position: absolute; top: 50%; z-index: 3; display: grid; place-items: center; width: 44px; height: 44px; margin-top: -22px; border: 0; border-radius: 50%;
      background: rgba(255, 255, 255, 0.72); color: #1d1d1f; backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); cursor: pointer; opacity: 0; transition: opacity 0.25s, background-color 0.2s; }
    .slider__arrow--prev { left: 18px; }
    .slider__arrow--next { right: 18px; }
    .slider:hover .slider__arrow, .slider__arrow:focus-visible { opacity: 1; }
    .slider__arrow:hover { background: #fff; }
    .slider__dots { position: absolute; left: 0; right: 0; bottom: 18px; z-index: 3; display: flex; justify-content: center; gap: 4px; }
    /* A small dot inside a finger-sized button. */
    .slider__dot { width: 28px; height: 28px; padding: 0; border: 0; background: none; cursor: pointer; display: grid; place-items: center; }
    .slider__dot::before { content: ''; width: 8px; height: 8px; border-radius: 8px; background: rgba(29, 29, 31, 0.32); transition: width 0.3s, background-color 0.3s; }
    .slider__dot.is-on::before { width: 22px; background: #1d1d1f; }
    .slider--light .slider__dot::before { background: rgba(255, 255, 255, 0.5); }
    .slider--light .slider__dot.is-on::before { background: #fff; }
    @media (hover: none) { .slider__arrow { display: none; } }
    @media (prefers-reduced-motion: reduce) { .slider__track { transition: none; } }
  `,
})
export class HomeSlider {
  readonly slides = input.required<readonly Slide[]>();
  /** True when this is the first thing on the page, so its first title is the page's main heading. */
  readonly heading = input(true);

  protected readonly index = signal(0);
  protected readonly dragging = signal(false);
  /** How far the finger has pulled the track, as a share of its width. */
  private readonly pull = signal(0);
  protected readonly current = computed(() => this.slides()[Math.min(this.index(), this.slides().length - 1)] ?? null);
  protected readonly offset = computed(() => (-Math.min(this.index(), Math.max(this.slides().length - 1, 0)) + this.pull()) * 100);

  /** A mouse is resting on the banner. A finger never "rests", so a tap does not stop it for good. */
  private hovering = false;
  /** The keyboard is inside the banner. */
  protected focused = false;
  /** When the picture last changed, so a slide the customer chose stays for its full time. */
  private changed = Date.now();
  private startX = 0;
  private width = 1;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!still && typeof document !== 'undefined') {
      this.timer = setInterval(() => {
        const resting = this.hovering || this.focused || this.dragging() || document.hidden;
        if (resting) {
          this.changed = Date.now();
        } else if (Date.now() - this.changed >= PAUSE_MS && this.slides().length > 1) {
          this.go(1);
        }
      }, 500);
    }
    inject(DestroyRef).onDestroy(() => this.timer && clearInterval(this.timer));
  }

  protected hover(e: PointerEvent, on: boolean): void {
    if (e.pointerType === 'mouse') {
      this.hovering = on;
    }
  }

  /** Only keyboard focus stops the banner; a button that was tapped or clicked does not. */
  protected focus(e: FocusEvent): void {
    this.focused = e.target instanceof Element && e.target.matches(':focus-visible');
  }

  protected go(step: number): void {
    this.show(wrap(this.index(), step, this.slides().length));
  }

  protected show(i: number): void {
    this.index.set(i);
    this.changed = Date.now();
  }

  protected down(e: PointerEvent): void {
    // A mouse uses the arrows; dragging is for fingers, and must not swallow clicks on the buttons.
    if (e.pointerType === 'mouse' || this.slides().length < 2) {
      return;
    }
    this.startX = e.clientX;
    this.width = (e.currentTarget as HTMLElement).clientWidth || 1;
    this.dragging.set(true);
  }

  protected move(e: PointerEvent): void {
    if (this.dragging()) {
      this.pull.set(Math.max(-1, Math.min(1, (e.clientX - this.startX) / this.width)));
    }
  }

  protected up(e: PointerEvent): void {
    if (!this.dragging()) {
      return;
    }
    const moved = e.clientX - this.startX;
    this.dragging.set(false);
    this.pull.set(0);
    if (Math.abs(moved) > SWIPE) {
      this.go(moved < 0 ? 1 : -1);
    }
  }
}
