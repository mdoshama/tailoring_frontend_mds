import { ChangeDetectionStrategy, Component, Injectable, output, signal } from '@angular/core';

export type Wearer = 'men' | 'women';

const KEY = 'mds.wearer.v1';
export const WEARER_LABEL: Record<Wearer, string> = { men: 'Men', women: 'Women' };

/**
 * Who the garment is for. Asked once when a customer starts designing, and remembered across every studio:
 * it is the same person ordering a shirt as ordered the suit. Empty until they have answered.
 */
@Injectable({ providedIn: 'root' })
export class WearerService {
  readonly wearer = signal<Wearer | ''>(remembered());

  choose(wearer: Wearer): void {
    this.wearer.set(wearer);
    try { localStorage.setItem(KEY, wearer); } catch { /* private browsing */ }
  }

  /** Asked again the next time a studio opens. */
  clear(): void {
    this.wearer.set('');
    try { localStorage.removeItem(KEY); } catch { /* private browsing */ }
  }
}

function remembered(): Wearer | '' {
  try {
    const saved = localStorage.getItem(KEY);
    return saved === 'men' || saved === 'women' ? saved : '';
  } catch {
    return '';
  }
}

/** The first thing a studio asks: who are we tailoring for? */
@Component({
  selector: 'app-wearer-gate',
  template: `
    <div class="gate" role="dialog" aria-modal="true" aria-labelledby="gate-title">
      <div class="gate__box">
        <p class="gate__eyebrow">Before we begin</p>
        <h2 id="gate-title">Who are we tailoring for?</h2>
        <p class="gate__lede">Your garment is cut and shown for the person who will wear it.</p>
        <div class="gate__choices">
          <button type="button" class="gate__card" (click)="chosen.emit('men')">
            <svg viewBox="0 0 64 96" width="64" height="96" aria-hidden="true"><circle cx="32" cy="14" r="10" /><path d="M14 34 Q32 24 50 34 L52 62 H44 L42 94 H22 L20 62 H12 Z" /></svg>
            <span>Men</span>
          </button>
          <button type="button" class="gate__card" (click)="chosen.emit('women')">
            <svg viewBox="0 0 64 96" width="64" height="96" aria-hidden="true"><path d="M20 16 Q20 2 32 2 Q44 2 44 16 Q45 24 42 28 H22 Q19 24 20 16 Z" /><circle cx="32" cy="15" r="9" class="gate__face" /><path d="M18 36 Q32 27 46 36 L44 54 Q42 60 46 66 L44 94 H20 L18 66 Q22 60 20 54 Z" /></svg>
            <span>Women</span>
          </button>
        </div>
      </div>
    </div>
  `,
  styles: `
    :host { position: fixed; inset: 0; z-index: 250; display: grid; place-items: center; padding: 20px; background: rgba(245, 245, 247, 0.92); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); animation: in 0.25s ease-out both; }
    @keyframes in { from { opacity: 0; } }
    .gate__box { width: min(560px, 100%); padding: clamp(28px, 5vw, 44px); border-radius: 28px; background: #fff; box-shadow: 0 20px 60px rgba(0, 0, 0, 0.12); text-align: center; }
    .gate__eyebrow { margin: 0 0 8px; font-size: 12px; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; color: #9a7b3f; }
    h2 { margin: 0; font-size: clamp(26px, 4vw, 34px); line-height: 1.1; font-weight: 600; letter-spacing: -0.02em; color: #1d1d1f; }
    .gate__lede { margin: 10px 0 26px; font-size: 16px; color: #6e6e73; }
    .gate__choices { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    .gate__card {
      display: grid; justify-items: center; gap: 14px; padding: 26px 12px 20px; border: 1px solid #d2d2d7; border-radius: 20px; background: #fff;
      font: inherit; font-size: 19px; font-weight: 600; color: #1d1d1f; cursor: pointer; transition: border-color 0.2s, box-shadow 0.2s, transform 0.2s;
    }
    .gate__card:hover { border-color: #1d1d1f; transform: translateY(-2px); box-shadow: 0 10px 24px rgba(0, 0, 0, 0.1); }
    .gate__card:focus-visible { outline: 2px solid #0071e3; outline-offset: 3px; }
    .gate__card svg { fill: #1d1d1f; }
    .gate__face { fill: #fff; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WearerGate {
  readonly chosen = output<Wearer>();
}
