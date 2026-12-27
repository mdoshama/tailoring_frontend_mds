import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { CatalogueService } from '../../core/api/catalogue.service';
import { MeasurementSet } from '../../core/api/customer-record';
import { ApiProblem } from '../../core/http/api';
import { BodySize } from '../design/measure/body-size';
import { MeasureGuide } from '../design/measure/measure-guide';
import {
  EMPTY_PROFILE, MeasurementProfile, MeasurementProfileService, PROFILE_GARMENTS, enteredFromProfile, guideFor, profileFromDraft, profileGroups, readiness,
} from '../design/measure/measurement-profile';
import { MeasureDef, MeasureDraft, Unit, convertEntered, heightError, measureError, weightError } from '../design/measure/measurements';

/**
 * The customer's measurement profile, to read and to change: height and weight, then every measurement the shop
 * asks for, each once, in three parts. Beside the boxes, a figure shows where the tape goes for the measurement
 * being typed. Above them, each garment says whether the profile covers it. Nothing is required: a customer can
 * save what they know today and add the rest later.
 */
@Component({
  selector: 'app-measurement-editor',
  imports: [DatePipe, BodySize, MeasureGuide],
  template: `
    <div class="me">
      <header class="me__bar">
        <div>
          <h2>Measurement profile</h2>
          <p>
            Give each measurement once. It fills in the measurement step of every garment you design, and your tailor sees it with your orders.
            @if (profile().updatedAt; as at) { <span class="me__when">Last saved {{ at | date: 'd MMMM y' }}.</span> }
          </p>
        </div>
        <div class="me__unit" role="group" aria-label="Unit">
          <button type="button" [class.is-on]="draft().unit === 'in'" [attr.aria-pressed]="draft().unit === 'in'" (click)="setUnit('in')">Inches</button>
          <button type="button" [class.is-on]="draft().unit === 'cm'" [attr.aria-pressed]="draft().unit === 'cm'" (click)="setUnit('cm')">Centimetres</button>
        </div>
      </header>

      @if (seeded()) { <p class="me__note" role="status">Filled in from the measurements on your past orders. Check them, then save.</p> }

      <ul class="me__ready" aria-label="What your profile covers">
        @for (g of covers(); track g.label) {
          <li [class.is-ready]="g.ready">
            <b>{{ g.label }}</b>
            <span>{{ g.ready ? 'Ready' : g.have + ' of ' + g.need }}</span>
          </li>
        }
      </ul>

      <div class="me__grid">
        <div class="me__form">
          <section class="me__group">
            <app-body-size [draft]="draft()" (changed)="set($event.key, $event.value)" (unit)="setUnit($event)" />
          </section>

          @for (group of groups(); track group.id) {
            <section class="me__group">
              <h3>{{ group.title }}</h3>
              <p class="me__blurb">{{ group.blurb }}</p>
              <div class="me__fields">
                @for (d of group.defs; track d.code) {
                  <label class="me__field" [class.is-on]="active()?.code === d.code" [class.is-bad]="!!problem(d)">
                    <span class="me__name">{{ d.name }}</span>
                    <span class="me__box">
                      <input #box type="text" inputmode="decimal" autocomplete="off" maxlength="8" placeholder="—"
                        [value]="draft().entered[d.code] ?? ''" (focus)="activeCode.set(d.code)" (input)="set(d.code, box.value)" [attr.aria-invalid]="!!problem(d)" />
                      <em>{{ draft().unit }}</em>
                    </span>
                    @if (problem(d); as why) { <span class="me__err" role="alert">{{ why }}</span> }
                  </label>
                }
              </div>
            </section>
          }
        </div>

        <!-- Where the tape goes, for the measurement being typed. -->
        @if (active(); as d) {
          <aside class="me__guide" aria-live="polite">
            <p class="me__eyebrow">How to measure</p>
            <h3>{{ d.name }}</h3>
            @if (d.imageUrl; as photo) {
              <img [src]="photo" [alt]="'How to measure: ' + d.name" />
            } @else {
              <app-measure-guide class="me__figure" [code]="d.code" [label]="'Where to measure: ' + d.name" />
            }
            <p>{{ d.instructions }}</p>
            @if (d.tip) { <p class="me__tip">{{ d.tip }}</p> }
          </aside>
        }
      </div>

      <footer class="me__save">
        <p class="me__msg" [class.me__msg--bad]="!!error()" [class.me__msg--ok]="saved()" role="status">
          {{ error() || (saved() ? 'Saved. Your next design starts with these.' : dirty() ? 'You have changes that are not saved.' : 'Use a soft tape measure over a shirt and thin trousers.') }}
        </p>
        <button type="button" class="me__btn" [disabled]="busy() || !dirty()" (click)="save()">{{ busy() ? 'Saving…' : 'Save measurements' }}</button>
      </footer>
    </div>
  `,
  styleUrl: './measurement-editor.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MeasurementEditor {
  /** Measurements given with past orders: a profile that is still empty starts from them. */
  readonly past = input<readonly MeasurementSet[]>([]);

  private readonly catalogue = inject(CatalogueService);
  private readonly profiles = inject(MeasurementProfileService);

  protected readonly profile = signal<MeasurementProfile>(EMPTY_PROFILE);
  protected readonly draft = signal<MeasureDraft>({ mode: 'own', unit: 'in', entered: {} });
  protected readonly activeCode = signal<string | null>(null);
  protected readonly dirty = signal(false);
  protected readonly seeded = signal(false);
  protected readonly busy = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal('');

  protected readonly groups = computed(() => profileGroups(this.catalogue.data()?.measurements));
  private readonly defs = computed(() => this.groups().flatMap((g) => g.defs));
  /** The measurement whose guide is shown: the one being typed, or the first until one is chosen. */
  protected readonly active = computed<MeasureDef | null>(() => this.defs().find((d) => d.code === this.activeCode()) ?? this.defs()[0] ?? null);
  /** Each garment, and whether the measurements typed so far cover it. */
  protected readonly covers = computed(() => {
    const list = this.catalogue.data()?.measurements;
    const m = this.draft();
    return PROFILE_GARMENTS.map((g) => {
      const defs = guideFor(list, g.garment);
      return { label: g.label, ...readiness(defs, (code) => {
        const def = defs.find((d) => d.code === code);
        return !!def && !!(m.entered[code] ?? '').trim() && measureError(def, m.entered[code], m.unit) === null;
      }) };
    });
  });

  constructor() {
    void this.catalogue.load();
    void this.profiles.load().then((p) => this.start(p ?? EMPTY_PROFILE));
  }

  protected problem(def: MeasureDef): string | null {
    return measureError(def, this.draft().entered[def.code], this.draft().unit);
  }

  protected set(code: string, raw: string): void {
    this.draft.update((m) => ({ ...m, entered: { ...m.entered, [code]: raw.slice(0, 8) } }));
    this.touched();
  }

  /** Switching unit converts what has been typed, so nothing needs entering twice. */
  protected setUnit(unit: Unit): void {
    if (this.draft().unit !== unit) {
      this.draft.update((m) => ({ ...m, unit, entered: convertEntered(m, unit) }));
      this.touched();
    }
  }

  protected async save(): Promise<void> {
    const m = this.draft();
    const wrong = this.defs().find((d) => this.problem(d) !== null);
    if (wrong || heightError(m) || weightError(m)) {
      this.error.set(wrong ? `Please check ${wrong.name.toLowerCase()}: ${this.problem(wrong)}` : (heightError(m) ?? weightError(m) ?? ''));
      if (wrong) {
        this.activeCode.set(wrong.code);
      }
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      this.profile.set(await this.profiles.save(profileFromDraft(m, this.defs())));
      this.dirty.set(false);
      this.seeded.set(false);
      this.saved.set(true);
    } catch (e) {
      const p = e as Partial<ApiProblem> | null;
      this.error.set(p?.status === 404 ? 'Measurement profiles are not switched on yet. Please try again later.'
        : p?.detail ?? (p?.errors ? Object.values(p.errors)[0] : '') ?? 'We could not save your measurements just now. Please try again.');
      this.error.update((text) => text || 'We could not save your measurements just now. Please try again.');
    } finally {
      this.busy.set(false);
    }
  }

  private touched(): void {
    this.dirty.set(true);
    this.saved.set(false);
    this.error.set('');
  }

  /** Opens on the saved profile; an empty one starts from the newest measurements on the customer's orders. */
  private start(p: MeasurementProfile): void {
    this.profile.set(p);
    if (p.values.length || p.heightCm !== null || p.weightKg !== null) {
      const unit: Unit = p.unit === 'CM' ? 'cm' : 'in';
      this.draft.set({ mode: 'own', unit, entered: enteredFromProfile(p, unit) });
      return;
    }
    const sets = this.past();
    if (!sets.length) {
      return;
    }
    // Newest first: the first value met for a measurement is the latest.
    const values = new Map<string, number>();
    [...sets].sort((a, b) => b.givenAt.localeCompare(a.givenAt)).forEach((s) => s.measurements.forEach((x) => values.has(x.code) || values.set(x.code, x.valueCm)));
    const unit: Unit = sets[0].unit === 'CM' ? 'cm' : 'in';
    this.draft.set({ mode: 'own', unit, entered: enteredFromProfile({ ...EMPTY_PROFILE, values: [...values].map(([code, valueCm]) => ({ code, valueCm })) }, unit) });
    this.seeded.set(true);
    this.dirty.set(true);
  }
}
