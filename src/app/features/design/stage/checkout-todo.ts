import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** One thing standing between a design and checkout, with the step that settles it when there is one. */
export interface Todo {
  text: string;
  /** What the button says; none when the customer can do nothing about it. */
  action?: string;
  /** The studio step the button opens. */
  step?: string;
  /** The button loads the shop's stock again instead. */
  retry?: boolean;
}

export interface TodoState {
  loading: boolean;
  failed: boolean;
  source: 'live' | 'sample' | 'empty';
  stillToChoose: readonly { key: string; label: string; step: string }[];
  unavailable: readonly { key: string; label: string; step: string }[];
  /** Prices the bill could not find, as the pricing sums name them: 'making price', 'cloth price' ... */
  missing: readonly string[];
}

/** The stock a missing price belongs to, so a price is not reported missing for something not chosen yet. */
const PRICE_OF: Record<string, string> = { 'cloth price': 'fabric', 'lining price': 'lining', 'button price': 'buttons' };
const PRICE_WORD: Record<string, string> = { 'making price': 'making', 'cloth price': 'this cloth', 'lining price': 'this lining', 'button price': 'these buttons' };

/**
 * Why a design cannot go to checkout yet, in the order to deal with it. Empty when nothing stands in the way.
 * The review step shows this in place of the checkout buttons, so it never ends with nothing to press.
 */
export function checkoutTodos(s: TodoState): Todo[] {
  if (s.loading) {
    return [{ text: 'Loading the shop’s cloths and prices…' }];
  }
  if (s.failed || s.source === 'sample') {
    return [{ text: 'We cannot reach the shop’s cloths and prices right now, so this cannot be ordered online at the moment. Your design is kept.', action: 'Try again', retry: true }];
  }
  if (s.source === 'empty') {
    return [{ text: 'The shop has no cloths to order online yet. Book a fitting and your tailor will help you choose.' }];
  }
  const out: Todo[] = [
    ...s.unavailable.map((u) => ({ text: `The ${u.label} you chose is no longer available.`, action: `Choose ${u.label}`, step: u.step })),
    ...s.stillToChoose.map((m) => ({ text: `Choose your ${m.label}.`, action: `Choose ${m.label}`, step: m.step })),
  ];
  const open = new Set([...s.unavailable, ...s.stillToChoose].map((x) => x.key));
  const unpriced = s.missing.filter((m) => !open.has(PRICE_OF[m] ?? ''));
  if (unpriced.length) {
    const words = unpriced.map((m) => PRICE_WORD[m] ?? m);
    out.push({ text: `The shop has not set a price for ${list(words)} yet, so this design cannot be ordered online for now.` });
  }
  return out;
}

function list(words: readonly string[]): string {
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

/** Shown at the end of the review while the design cannot be checked out: what is left, each with its button. */
@Component({
  selector: 'app-checkout-todo',
  template: `
    <section class="todo" role="status">
      <h2 class="todo__h">Before you can check out</h2>
      <ul>
        @for (t of todos(); track t.text) {
          <li>
            <span>{{ t.text }}</span>
            @if (t.action) {
              <button type="button" class="todo__btn" (click)="t.retry ? retry.emit() : go.emit(t.step!)">{{ t.action }}</button>
            }
          </li>
        }
      </ul>
      <button type="button" class="todo__next" disabled>Continue to checkout</button>
    </section>
  `,
  styles: `
    .todo { margin-top: 18px; padding: 18px 20px 20px; border-radius: 18px; background: #f5f5f7; }
    .todo__h { margin: 0 0 6px; font-size: 17px; font-weight: 600; }
    ul { list-style: none; margin: 0 0 16px; padding: 0; }
    li { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 12px 0; border-bottom: 1px solid #e2e2e7; font-size: 15px; line-height: 1.4; }
    .todo__btn { flex: none; padding: 8px 16px; border: 0; border-radius: 980px; background: #1d1d1f; color: #fff; font: inherit; font-size: 14px; cursor: pointer; }
    .todo__btn:hover { background: #000; }
    .todo__btn:focus-visible { outline: 2px solid #0071e3; outline-offset: 2px; }
    .todo__next { width: 100%; padding: 14px; border: 0; border-radius: 980px; background: #d2d2d7; color: #6e6e73; font: inherit; font-size: 16px; }
    @media (max-width: 520px) { li { flex-direction: column; align-items: flex-start; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckoutTodo {
  readonly todos = input.required<readonly Todo[]>();
  /** Open this studio step. */
  readonly go = output<string>();
  /** Load the shop's stock again. */
  readonly retry = output<void>();
}
