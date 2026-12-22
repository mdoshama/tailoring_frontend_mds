import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Allowance, NO_ALLOWANCE } from './cloth-allowance';
import { HEIGHT, MeasureDraft, Unit, heightError, weightError } from './measurements';

/**
 * Height and weight, asked for beside the measurements in every studio. They tell the shop how much cloth the
 * garment takes: a taller or larger size takes a little more, and the bill says so as soon as it is known.
 * The values live in the studio's measurement draft under "height" and "weight"; this only shows and edits them.
 */
@Component({
  selector: 'app-body-size',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="body">
      <div class="body__head">
        <h3 class="body__title">Height and weight{{ required() ? '' : ' (optional)' }}</h3>
        <div class="body__unit" role="group" aria-label="Unit">
          <button type="button" [class.is-on]="draft().unit === 'in'" [attr.aria-pressed]="draft().unit === 'in'" (click)="unit.emit('in')">ft · lb</button>
          <button type="button" [class.is-on]="draft().unit === 'cm'" [attr.aria-pressed]="draft().unit === 'cm'" (click)="unit.emit('cm')">cm · kg</button>
        </div>
      </div>
      <div class="body__fields">
        @if (draft().unit === 'in') {
          <label class="body__field">
            <span>Height</span>
            <span class="body__pair">
              <input #ft type="text" inputmode="numeric" autocomplete="off" maxlength="1" placeholder="5" aria-label="Height, feet"
                [value]="feet()" (input)="setFeetInches(ft.value, inch.value)" [attr.aria-invalid]="!!heightProblem()" />
              <em>ft</em>
              <input #inch type="text" inputmode="numeric" autocomplete="off" maxlength="2" placeholder="10" aria-label="Height, inches"
                [value]="inches()" (input)="setFeetInches(ft.value, inch.value)" [attr.aria-invalid]="!!heightProblem()" />
              <em>in</em>
            </span>
          </label>
        } @else {
          <label class="body__field">
            <span>Height</span>
            <span class="body__pair">
              <input #h type="text" inputmode="decimal" autocomplete="off" maxlength="5" placeholder="178"
                [value]="draft().entered['height'] ?? ''" (input)="changed.emit({ key: 'height', value: h.value })" [attr.aria-invalid]="!!heightProblem()" />
              <em>cm</em>
            </span>
          </label>
        }
        <label class="body__field">
          <span>Weight</span>
          <span class="body__pair">
            <input #w type="text" inputmode="decimal" autocomplete="off" maxlength="5" [placeholder]="draft().unit === 'in' ? '180' : '82'"
              [value]="draft().entered['weight'] ?? ''" (input)="changed.emit({ key: 'weight', value: w.value })" [attr.aria-invalid]="!!weightProblem()" />
            <em>{{ draft().unit === 'in' ? 'lb' : 'kg' }}</em>
          </span>
        </label>
      </div>
      @if (heightProblem() || weightProblem(); as problem) {
        <p class="body__msg body__msg--bad" role="status">{{ problem }}</p>
      } @else if (allowance().extraMetres > 0) {
        <p class="body__msg body__msg--note" role="status">
          For your height and build this takes {{ allowance().extraMetres }} m more cloth than a regular size. It is already in your bill.
        </p>
      } @else {
        <p class="body__msg">{{ required() ? 'Needed with your own measurements.' : 'Helps your tailor before the fitting.' }} A taller or larger size takes a little more cloth, and your bill shows it straight away.</p>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .body { margin-top: 18px; padding: 18px 20px; border: 1px solid var(--line, #e5e5ea); border-radius: 18px; background: #fff; }
    .body__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
    .body__title { margin: 0; font-size: 15px; font-weight: 600; }
    .body__unit {
      display: flex; gap: 2px; padding: 3px; border-radius: 980px; background: rgba(120, 120, 128, 0.14);
      button { min-height: 30px; padding: 0 12px; border: 0; border-radius: 980px; background: none; color: inherit; font: inherit; font-size: 12.5px; cursor: pointer; }
      button.is-on { background: #fff; font-weight: 600; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.12); }
    }
    .body__fields { display: flex; flex-wrap: wrap; gap: 14px 28px; margin-top: 14px; }
    .body__field { display: grid; gap: 6px; font-size: 12.5px; color: var(--muted, #6e6e73); }
    .body__pair { display: flex; align-items: baseline; gap: 6px; }
    .body__pair em { font-style: normal; font-size: 14px; color: var(--muted, #6e6e73); margin-right: 4px; }
    input {
      width: 74px; min-height: 44px; padding: 0 10px; border: 1px solid #c7c7cc; border-radius: 12px; background: #fff; color: var(--ink, #1d1d1f);
      font: inherit; font-size: 19px; font-weight: 600; font-variant-numeric: tabular-nums;
    }
    input:focus { outline: 2px solid var(--ink, #1d1d1f); outline-offset: 1px; }
    input[aria-invalid='true'] { border-color: #b3261e; }
    .body__msg { margin: 12px 0 0; font-size: 12.5px; line-height: 1.45; color: var(--muted, #6e6e73); }
    .body__msg--bad { color: #b3261e; }
    .body__msg--note { padding: 10px 12px; border-radius: 12px; background: #f5f5f7; color: var(--ink, #1d1d1f); }
  `,
})
export class BodySize {
  readonly draft = input.required<MeasureDraft>();
  /** The extra cloth the customer's size takes, if any, so it can be explained where it is caused. */
  readonly allowance = input<Allowance>(NO_ALLOWANCE);
  /** True when the customer is giving their own measurements: both figures are then needed. */
  readonly required = input(false);
  readonly changed = output<{ key: string; value: string }>();
  readonly unit = output<Unit>();

  protected readonly heightProblem = computed(() => heightError(this.draft()));
  protected readonly weightProblem = computed(() => weightError(this.draft()));
  private readonly totalInches = computed(() => {
    const raw = (this.draft().entered[HEIGHT] ?? '').trim();
    return /^\d{1,3}$/.test(raw) ? Number(raw) : null;
  });
  protected readonly feet = computed(() => (this.totalInches() === null ? '' : String(Math.floor((this.totalInches() as number) / 12))));
  protected readonly inches = computed(() => (this.totalInches() === null ? '' : String((this.totalInches() as number) % 12)));

  /** Feet and inches are kept as one number of inches, like every other measurement typed in inches. */
  protected setFeetInches(feet: string, inches: string): void {
    const f = feet.trim(), i = inches.trim();
    if (!f && !i) {
      this.changed.emit({ key: HEIGHT, value: '' });
      return;
    }
    const total = (/^\d$/.test(f) ? Number(f) : 0) * 12 + (/^\d{1,2}$/.test(i) ? Number(i) : 0);
    this.changed.emit({ key: HEIGHT, value: String(total) });
  }
}

