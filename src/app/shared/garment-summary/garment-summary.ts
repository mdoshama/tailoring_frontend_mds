import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { CatalogueService } from '../../core/api/catalogue.service';
import { OrderItem, isAccessory } from '../../core/api/order.service';
import { designSections, glance } from '../../features/checkout/order-lines';
import { fromCm } from '../../features/design/measure/measurements';
import { GarmentPicture } from '../../features/design/stage/garment-picture';
import { orderPictures } from '../order-picture/order-picture';

/** One picture in the gallery: a side of the garment, or the cloth as the shop photographed it. */
interface Shot { view: string; label: string; url: string; cloth?: boolean }

/**
 * One designed garment as a customer reads it in the bag, at checkout and on their order: a gallery of the
 * garment (and the cloth's own photo) on one side; its name, cloth and the few choices that say what it is on
 * the other. Every other choice is kept one press away under "Full design", in short groups, so the page
 * stays short. Whatever the page adds (a bill, "Change", "Remove") is placed under the details.
 */
@Component({
  selector: 'app-garment-summary',
  template: `
    <article class="gs">
      <div class="gs__media">
        @if (current(); as shot) {
          <div class="gs__main" [class.gs__main--cloth]="shot.cloth">
            <img [src]="shot.url" [alt]="shot.view === 'accessory' ? item().title : shot.cloth ? 'The cloth: ' + clothName() : shot.label + ' of your ' + noun()" />
          </div>
          @if (shots().length > 1) {
            <div class="gs__thumbs" role="group" aria-label="Pictures of this garment">
              @for (s of shots(); track s.view) {
                <button type="button" class="gs__thumb" [class.is-on]="s.view === shot.view" [attr.aria-pressed]="s.view === shot.view" [attr.aria-label]="'Show ' + s.label.toLowerCase()" (click)="chosen.set(s.view)">
                  <img [src]="s.url" alt="" loading="lazy" />
                </button>
              }
            </div>
            <p class="gs__view">{{ shot.label }}</p>
          }
        } @else if (!drawn()) {
          <div class="gs__main gs__main--wait" aria-hidden="true"></div>
        }
      </div>

      <div class="gs__body">
        <header class="gs__head">
          <h2>{{ item().title }}</h2>
          @if (price()) { <span class="gs__price">{{ price() }}</span> }
        </header>

        @if (cloth(); as c) {
          <button type="button" class="gs__cloth" (click)="chosen.set('cloth')" [disabled]="!c.photo" [attr.aria-label]="c.photo ? 'Show the cloth: ' + clothName() : null">
            @if (c.photo) { <img [src]="c.thumb" alt="" loading="lazy" /> }
            <span><small>Your cloth</small><b>{{ c.name }}</b><i>{{ c.brand }}</i></span>
          </button>
        }

        <dl class="gs__facts">
          @for (row of facts(); track row.name) { <div><dt>{{ row.name }}</dt><dd>{{ row.value }}</dd></div> }
        </dl>

        @if (sections().length) {
          <details class="gs__more">
            <summary><span>Full design</span><small>{{ count() }} details</small></summary>
            @for (s of sections(); track s.title) {
              <section>
                <h3>{{ s.title }}</h3>
                <dl>
                  @for (row of s.rows; track row.name) { <div><dt>{{ row.name }}</dt><dd>{{ row.value }}</dd></div> }
                </dl>
              </section>
            }
          </details>
        }

        <ng-content />
      </div>
    </article>
  `,
  styles: `
    :host { display: block; container-type: inline-size; }
    .gs { display: grid; grid-template-columns: minmax(0, var(--gs-picture, 280px)) minmax(0, 1fr); gap: 32px; align-items: start; }
    .gs__media { min-width: 0; }
    .gs__main { aspect-ratio: 444 / 628; border-radius: 16px; background: #fff; overflow: hidden; outline: 1px solid rgba(0, 0, 0, 0.06); outline-offset: -1px; }
    .gs__main img { display: block; width: 100%; height: 100%; object-fit: cover; }
    /* The cloth is shown whole, as the shop photographed it: never cropped or enlarged. */
    .gs__main--cloth { padding: 10px; }
    .gs__main--cloth img { object-fit: contain; border-radius: 8px; }
    .gs__main--wait { background: #ececf0; animation: gs-wait 1.4s ease-in-out infinite alternate; }
    @keyframes gs-wait { to { opacity: 0.55; } }
    /* Every picture fits in one row under the large one, however many pieces the garment has. */
    .gs__thumbs { display: flex; gap: 6px; margin-top: 10px; padding: 2px; }
    .gs__thumb { flex: 1 1 0; min-width: 0; max-width: 46px; aspect-ratio: 46 / 58; padding: 0; border: 0; border-radius: 9px; background: #fff; overflow: hidden; cursor: pointer; outline: 1px solid rgba(0, 0, 0, 0.1); }
    .gs__thumb img { display: block; width: 100%; height: 100%; object-fit: cover; }
    .gs__thumb.is-on { outline: 2px solid #1d1d1f; }
    .gs__thumb:focus-visible { outline: 2px solid #0071e3; outline-offset: 2px; }
    .gs__view { margin: 8px 0 0; font-size: 12.5px; color: #6e6e73; }

    .gs__body { min-width: 0; }
    .gs__head { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; margin-bottom: 14px; }
    h2 { margin: 0; font-size: 21px; line-height: 1.2; font-weight: 600; letter-spacing: -0.012em; }
    .gs__price { font-size: 19px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }

    .gs__cloth { display: flex; align-items: center; gap: 12px; width: 100%; margin: 0 0 14px; padding: 8px; border: 1px solid #e3e3e8; border-radius: 14px; background: #fff; color: inherit; font: inherit; text-align: left; cursor: pointer; }
    .gs__cloth:disabled { cursor: default; padding: 12px 14px; }
    .gs__cloth:hover:not(:disabled) { border-color: #1d1d1f; }
    .gs__cloth:focus-visible { outline: 2px solid #0071e3; outline-offset: 2px; }
    .gs__cloth img { flex: none; width: 60px; height: 60px; border-radius: 9px; object-fit: cover; background: #f5f5f7; }
    .gs__cloth span { display: grid; gap: 1px; min-width: 0; }
    .gs__cloth small { font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: #a88a5a; }
    .gs__cloth b { font-size: 16px; font-weight: 600; overflow-wrap: anywhere; }
    .gs__cloth i { font-style: normal; font-size: 13.5px; color: #6e6e73; }

    dl { margin: 0; }
    dd { margin: 0; overflow-wrap: anywhere; }
    dt { color: #6e6e73; }
    .gs__facts { font-size: 14.5px; }
    .gs__facts div { display: grid; grid-template-columns: 116px minmax(0, 1fr); gap: 12px; padding: 5px 0; }

    .gs__more { margin-top: 12px; border-top: 1px solid #e3e3e8; }
    .gs__more summary { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 13px 0; font-size: 15px; font-weight: 600; cursor: pointer; list-style: none; }
    .gs__more summary::-webkit-details-marker { display: none; }
    .gs__more summary small { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 400; color: #6e6e73; }
    .gs__more summary small::after { content: ''; width: 7px; height: 7px; border-right: 1.5px solid currentColor; border-bottom: 1.5px solid currentColor; transform: translateY(-2px) rotate(45deg); transition: transform 0.2s; }
    .gs__more[open] summary small::after { transform: translateY(2px) rotate(-135deg); }
    .gs__more summary:focus-visible { outline: 2px solid #0071e3; outline-offset: 2px; border-radius: 6px; }
    .gs__more section { padding: 2px 0 14px; }
    .gs__more h3 { margin: 0 0 6px; font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: #a88a5a; }
    .gs__more section dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 18px; font-size: 13.5px; }
    .gs__more section dt { font-size: 12px; }

    /* Narrow: the picture sits above, kept short so the details are not pushed off the screen. */
    /* Wide: three to a row, so the full design opens short. */
    @container (min-width: 820px) {
      .gs__more section dl { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    }
    @container (max-width: 660px) {
      .gs { grid-template-columns: minmax(0, 210px) minmax(0, 1fr); gap: 22px; }
    }
    @container (max-width: 470px) {
      .gs { grid-template-columns: 1fr; gap: 18px; }
      .gs__media { display: grid; grid-template-columns: minmax(0, 150px) minmax(0, 1fr); gap: 0 14px; align-items: end; }
      .gs__thumb { flex: none; width: 42px; }
      .gs__thumbs { margin-top: 0; flex-wrap: wrap; overflow: visible; grid-column: 2; grid-row: 1; align-self: end; }
      .gs__view { grid-column: 2; grid-row: 2; }
      .gs__main { grid-row: 1 / span 2; }
    }
    @container (max-width: 340px) {
      .gs__more section dl { grid-template-columns: 1fr; }
    }
    @media (prefers-reduced-motion: reduce) { .gs__main--wait { animation: none; } .gs__more summary small::after { transition: none; } }
    @media print { .gs__thumbs, .gs__view { display: none; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GarmentSummary {
  readonly item = input.required<OrderItem>();
  /** The garment's price, already written out ("$1,250"); left out where prices are not shown. */
  readonly price = input<string>('');

  private readonly catalogue = inject(CatalogueService);
  private readonly pictures = signal<GarmentPicture[]>([]);
  /** True once drawing has finished, with or without pictures. */
  protected readonly drawn = signal(false);
  /** The picture the customer asked to see; the front of the garment until they choose. */
  protected readonly chosen = signal<string | null>(null);

  protected readonly noun = computed(() => this.item().title.split(' in ')[0].toLowerCase());
  protected readonly facts = computed(() => glance(this.item()).filter((row) => row.name !== 'Cloth' || !this.cloth()));
  protected readonly sections = computed(() => {
    const item = this.item();
    const sections = designSections(item);
    if (item.measurementMode === 'OWN' && item.measurements.length) {
      const unit = item.measurementUnit === 'IN' ? 'in' : 'cm';
      sections.push({ title: 'Your measurements', rows: item.measurements.map((m) => ({ name: m.name, value: `${fromCm(m.valueCm, unit)} ${unit}` })) });
    }
    return sections;
  });
  protected readonly count = computed(() => this.sections().reduce((n, s) => n + s.rows.length, 0));

  /** The ordered cloth as the shop lists it today, with its photo. Falls back to the name on the order. */
  protected readonly cloth = computed(() => {
    const option = this.item().options.find((o) => o.key === 'fabric');
    if (!option) {
      return null;
    }
    const stock = (this.catalogue.data()?.fabrics ?? []).find((f) => f.id === option.value);
    const [name, ...brand] = option.label.split(', ');
    const photo = stock?.imageUrl ?? stock?.thumbUrl ?? null;
    return { name: stock?.name ?? name, brand: stock?.brandName ?? brand.join(', '), photo, thumb: stock?.thumbUrl ?? photo };
  });
  protected readonly clothName = computed(() => [this.cloth()?.name, this.cloth()?.brand].filter(Boolean).join(', '));

  /** An accessory is not drawn: the shop's own photo of it is shown instead. */
  private readonly accessoryPhoto = computed(() => {
    const id = isAccessory(this.item()) ? this.item().options.find((o) => o.key === 'accessory')?.value : undefined;
    const stock = id ? (this.catalogue.data()?.accessories ?? []).find((a) => a.id === id) : undefined;
    return stock?.imageUrl ?? stock?.thumbUrl ?? null;
  });

  protected readonly shots = computed<Shot[]>(() => {
    // A suit's pieces each have a front and a back, so a picture is named by its place in the row, not by its view.
    const accessory = this.accessoryPhoto();
    if (accessory) {
      return [{ view: 'accessory', label: 'Photo', url: accessory, cloth: true }];
    }
    const shots: Shot[] = this.pictures().map((p, i) => ({ view: `p${i}`, label: p.label, url: p.url }));
    const photo = this.cloth()?.photo;
    return photo ? [...shots, { view: 'cloth', label: 'The cloth', url: photo, cloth: true }] : shots;
  });
  protected readonly current = computed(() => {
    const shots = this.shots();
    // Until the garment is drawn, nothing is shown in its place: the cloth photo alone would read as the garment.
    return shots.find((s) => s.view === this.chosen()) ?? (this.drawn() ? shots[0] ?? null : null);
  });

  constructor() {
    // An accessory's photo comes from the shop's list, which nothing else on the page may have asked for yet.
    if (!this.catalogue.data()) {
      void this.catalogue.load();
    }
    effect((onCleanup) => {
      const item = this.item();
      let live = true;
      onCleanup(() => (live = false));
      this.drawn.set(false);
      // Untracked: the catalogue arriving must not start a second drawing.
      void untracked(() => orderPictures(item, this.catalogue)).then((pictures) => {
        if (live) {
          this.pictures.set(pictures);
          this.drawn.set(true);
        }
      }).catch(() => live && this.drawn.set(true));
    });
  }
}
