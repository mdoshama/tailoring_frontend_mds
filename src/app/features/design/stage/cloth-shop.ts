import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { usd } from '../../../core/config/money';
import { bookName } from '../../../core/config/book';
import { Cloth, runningLow, soldOut } from '../jacket-designer/jacket-options';
import { lengthCost } from '../jacket-designer/jacket-pricing';
import { ClothSwatch } from '../jacket-designer/parts/cloth-swatch';

export type ClothSort = 'featured' | 'low' | 'high' | 'name';
export interface ClothBrand { id: string; name: string }

const SORTS: readonly { id: ClothSort; label: string }[] = [
  { id: 'featured', label: 'Featured' },
  { id: 'low', label: 'Price: low to high' },
  { id: 'high', label: 'Price: high to low' },
  { id: 'name', label: 'Name: A to Z' },
];

/** Everything a customer might type to find a cloth, in lower case. */
function words(c: Cloth): string {
  return [c.label, c.brand, c.collection, c.colourName, c.patternName, c.composition, c.note].filter(Boolean).join(' ').toLowerCase();
}

/** The cloths that match a search, a brand and a sort order. Featured keeps the shop's own order. */
export function shelve(cloths: readonly Cloth[], query: string, brandId: string, sort: ClothSort, metres: number | null = null): Cloth[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const list = cloths.filter((c) => (!brandId || c.brandId === brandId) && terms.every((t) => words(c).includes(t)));
  let sorted: Cloth[];
  if (sort === 'featured') {
    sorted = list;
  } else if (sort === 'name') {
    sorted = [...list].sort((a, b) => a.label.localeCompare(b.label));
  } else {
    // A cloth with no price is listed last either way.
    const price = (c: Cloth) => c.pricePerMetre ?? (sort === 'low' ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY);
    sorted = [...list].sort((a, b) => (sort === 'low' ? 1 : -1) * (price(a) - price(b)));
  }
  // Sold-out cloths stay in view, at the end, so a customer who knows one can still find it.
  return [...sorted.filter((c) => !soldOut(c, metres)), ...sorted.filter((c) => soldOut(c, metres))];
}

/**
 * The cloth step of every studio, laid out as a shop: search, brands and sorting over a grid of cloths, each
 * with its brand and price. Opening a cloth puts it on the garment and shows its page: the shop's own photo of
 * the cloth, the description and the full specification.
 */
@Component({
  selector: 'app-cloth-shop',
  imports: [RouterLink, ClothSwatch],
  template: `
    @if (loading()) {
      <ul class="grid grid--wait" aria-label="Loading the collection">
        @for (i of [1, 2, 3, 4, 5, 6]; track i) { <li><span class="card__swatch"></span><span class="wait wait--a"></span><span class="wait wait--b"></span></li> }
      </ul>
    } @else if (!cloths().length) {
      <div class="none">
        <h2>{{ emptyTitle() }}</h2>
        <p>Book a fitting to choose from our cloth books in person.</p>
        <a class="btn btn--primary" routerLink="/contact">Book a fitting</a>
      </div>
    } @else if (opened(); as c) {
      <!-- One cloth: its page -->
      <article class="page" aria-labelledby="cloth-page-name">
        <button type="button" class="page__back" (click)="close()">‹ All cloths</button>
        <!-- The cloth as the shop photographed it: whole, not enlarged or cropped -->
        <figure class="page__photo">
          @if (c.photo; as src) {
            <img [src]="src" [alt]="'Photo of ' + c.label + (c.brand ? ' by ' + c.brand : '')" decoding="async" />
          } @else {
            <app-cloth-swatch class="page__woven" [cloth]="c" />
          }
        </figure>
        <div class="page__head">
          <div>
            @if (c.brand) { <p class="brand">{{ c.brand }}</p> }
            <h2 class="page__name" id="cloth-page-name" tabindex="-1">{{ c.label }}</h2>
            @if (subline(c); as s) { <p class="page__sub">{{ s }}</p> }
          </div>
          <div class="page__price">
            @if (cost(c); as total) {
              <strong>{{ usd(total) }}</strong><span>cloth for this {{ noun() }}</span>
            } @else if (c.pricePerMetre !== undefined) {
              <strong>{{ usd(c.pricePerMetre) }}</strong><span>per metre</span>
            }
          </div>
        </div>
        @if (c.description) { <p class="page__text">{{ c.description }}</p> }
        <dl class="page__spec">
          @for (row of rows(c); track row.label) {
            <div><dt>{{ row.label }}</dt><dd>{{ row.value }}</dd></div>
          }
        </dl>
        @if (out(c)) {
          <p class="page__out" role="status">This cloth is sold out for now. Please choose another, or ask us when it will be back.</p>
          <div class="page__actions">
            <button type="button" class="btn btn--primary" (click)="close()">See other cloths</button>
          </div>
        } @else {
          <p class="page__on" role="status">
            <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="currentColor" /><path d="M5.6 10.3l2.9 2.9 5.9-6.2" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
            This cloth is on your {{ noun() }}.@if (low(c)) { Only a little is left, so order soon. }
          </p>
          <div class="page__actions">
            <button type="button" class="btn btn--primary" (click)="done.emit()">Continue with this cloth</button>
            <button type="button" class="btn btn--secondary" (click)="close()">See other cloths</button>
          </div>
        }
      </article>
    } @else {
      <!-- The shelf -->
      <div class="tools">
        <label class="search">
          <span class="sr">Search cloths</span>
          <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="1.6" /><path d="M12.8 12.8L17 17" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
          <input type="search" placeholder="Search cloth, brand or colour" autocomplete="off" enterkeyhint="search" [value]="query()" (input)="query.set(box.value)" #box />
        </label>
        <label class="sorter">
          <span>Sort</span>
          <select [value]="sort()" (change)="sort.set($any(pick.value))" #pick>
            @for (s of sorts; track s.id) { <option [value]="s.id" [selected]="sort() === s.id">{{ s.label }}</option> }
          </select>
        </label>
      </div>
      @if (brands().length > 1) {
        <div class="brands" role="group" aria-label="Brand">
          <button type="button" class="chip" [class.is-on]="!brandId()" [attr.aria-pressed]="!brandId()" (click)="brandId.set('')">All brands</button>
          @for (b of brands(); track b.id) {
            <button type="button" class="chip" [class.is-on]="brandId() === b.id" [attr.aria-pressed]="brandId() === b.id" (click)="brandId.set(b.id)">{{ b.name }}</button>
          }
        </div>
      }
      <p class="count" aria-live="polite">
        {{ shelf().length }} {{ shelf().length === 1 ? 'cloth' : 'cloths' }}
        @if (!selected()) { <span>· Choose one to see it on your {{ noun() }}</span> }
      </p>
      @if (shelf().length) {
        <ul class="grid" aria-label="Cloths">
          @for (c of shelf(); track c.id) {
            <li>
              <button type="button" class="card" [class.is-on]="c.id === selected()" [class.is-out]="out(c)" [attr.aria-pressed]="c.id === selected()" (click)="open(c)">
                <span class="card__frame">
                  <app-cloth-swatch class="card__swatch" [cloth]="c" />
                  @if (c.id === selected()) {
                    <span class="card__tick"><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="#1d1d1f" /><path d="M5.6 10.3l2.9 2.9 5.9-6.2" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg><span class="sr">On your {{ noun() }}</span></span>
                  }
                </span>
                @if (c.brand) { <span class="brand">{{ c.brand }}</span> }
                @if (out(c)) { <span class="card__flag card__flag--out">Sold out</span> }
                @else if (low(c)) { <span class="card__flag">Only a little left</span> }
                <span class="card__name">{{ c.label }}</span>
                @if (subline(c); as s) { <span class="card__sub">{{ s }}</span> }
                @if (cost(c); as total) { <span class="card__price">{{ usd(total) }}</span> }
                @else if (c.pricePerMetre !== undefined) { <span class="card__price">{{ usd(c.pricePerMetre) }} <small>per metre</small></span> }
              </button>
            </li>
          }
        </ul>
      } @else {
        <div class="none none--small">
          <p>No cloth matches that.</p>
          <button type="button" class="btn btn--secondary" (click)="clear()">Show all cloths</button>
        </div>
      }
      @if (sample()) { <p class="fine">Development preview: sample cloths, not the shop's stock.</p> }
    }
  `,
  styles: `
    :host { display: block; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .brand { margin: 0; font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted, #6e6e73); }

    /* search and sort */
    .tools { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 14px; }
    .search {
      flex: 1 1 220px; display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 14px;
      border-radius: 12px; background: var(--soft, #f5f5f7); color: var(--muted, #6e6e73);
    }
    .search:focus-within { outline: 2px solid #0071e3; outline-offset: 1px; }
    .search input { flex: 1; min-width: 0; border: 0; background: none; font: inherit; font-size: 16px; color: var(--ink, #1d1d1f); outline: none; }
    .sorter { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 6px 0 14px; border-radius: 12px; background: var(--soft, #f5f5f7); font-size: 14px; color: var(--muted, #6e6e73); }
    .sorter select { border: 0; background: none; font: inherit; font-size: 14px; color: var(--ink, #1d1d1f); min-height: 40px; padding-right: 4px; cursor: pointer; }
    .brands { display: flex; gap: 8px; margin: 0 -4px 14px; padding: 2px 4px; overflow-x: auto; scrollbar-width: none; }
    .brands::-webkit-scrollbar { display: none; }
    .chip {
      flex: none; min-height: 36px; padding: 0 16px; border-radius: 980px; border: 1px solid #d2d2d7; background: #fff;
      font: inherit; font-size: 14px; color: var(--ink, #1d1d1f); cursor: pointer; transition: background-color 0.2s, border-color 0.2s, color 0.2s;
    }
    .chip:hover { border-color: #86868b; }
    .chip.is-on { background: #1d1d1f; border-color: #1d1d1f; color: #fff; }
    .count { margin: 0 0 14px; font-size: 13px; color: var(--muted, #6e6e73); }

    /* the shelf */
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(148px, 1fr)); gap: 24px 14px; margin: 0 0 24px; padding: 0; list-style: none; }
    .card { display: grid; gap: 3px; width: 100%; padding: 0; border: 0; background: none; color: var(--ink, #1d1d1f); font: inherit; text-align: left; cursor: pointer; }
    .card__frame { position: relative; display: block; margin-bottom: 8px; border-radius: 14px; overflow: hidden; transition: box-shadow 0.2s, transform 0.2s; }
    .card__swatch { display: block; aspect-ratio: 4 / 5; }
    .card:hover .card__frame { transform: translateY(-2px); box-shadow: 0 8px 20px rgba(0, 0, 0, 0.12); }
    .card:focus-visible { outline: none; }
    .card:focus-visible .card__frame { box-shadow: 0 0 0 2px #fff, 0 0 0 4px #0071e3; }
    .card.is-on .card__frame { box-shadow: 0 0 0 2px #fff, 0 0 0 4px #1d1d1f; }
    .card__tick { position: absolute; top: 8px; right: 8px; display: block; border-radius: 50%; box-shadow: 0 0 0 2px #fff; line-height: 0; }
    .card__name { font-size: 14px; font-weight: 600; line-height: 1.25; }
    .card__flag { justify-self: start; font-size: 11px; font-weight: 600; color: #b25000; }
    .card__flag--out { color: #6e6e73; }
    .card.is-out .card__swatch { opacity: 0.45; filter: grayscale(0.6); }
    .page__out { margin: 18px 0 0; padding: 12px 14px; border-radius: 12px; background: #f5f5f7; color: #1d1d1f; font-size: 15px; }
    .card__sub { font-size: 12px; line-height: 1.3; color: var(--muted, #6e6e73); }
    .card__price { margin-top: 3px; font-size: 14px; font-weight: 600; font-variant-numeric: tabular-nums; }
    .card__price small { font-size: 12px; font-weight: 400; color: var(--muted, #6e6e73); }
    .grid--wait li { display: grid; gap: 8px; }
    .grid--wait .card__swatch, .wait { border-radius: 14px; background: linear-gradient(90deg, #ececf0, #f7f7f9, #ececf0); background-size: 200% 100%; animation: shimmer 1.2s infinite linear; }
    .wait { height: 12px; border-radius: 6px; }
    .wait--a { width: 80%; }
    .wait--b { width: 45%; }
    @keyframes shimmer { to { background-position: -200% 0; } }

    /* one cloth */
    .page { animation: in 0.25s ease-out both; }
    @keyframes in { from { opacity: 0; transform: translateY(8px); } }
    .page__back { min-height: 40px; margin: -8px 0 8px -4px; padding: 0 4px; border: 0; background: none; font: inherit; font-size: 15px; color: #0066cc; cursor: pointer; }
    .page__back:hover { text-decoration: underline; }
    .page__photo { margin: 0; padding: 8px; border: 1px solid #d2d2d7; border-radius: 20px; background: #fff; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.05); }
    .page__photo img { display: block; width: 100%; height: auto; max-height: min(62vh, 520px); object-fit: contain; border-radius: 12px; background: var(--soft, #f5f5f7); }
    .page__woven { display: block; aspect-ratio: 4 / 3; border-radius: 12px; overflow: hidden; }
    .page__head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px 24px; margin-top: 18px; }
    .page__name { margin: 2px 0 0; font-size: clamp(24px, 3vw, 30px); line-height: 1.12; font-weight: 600; letter-spacing: -0.02em; outline: none; }
    .page__sub { margin: 4px 0 0; font-size: 15px; color: var(--muted, #6e6e73); }
    .page__price { display: grid; text-align: right; }
    .page__price strong { font-size: 24px; font-weight: 600; letter-spacing: -0.01em; font-variant-numeric: tabular-nums; }
    .page__price span { font-size: 12px; color: var(--muted, #6e6e73); }
    .page__text { margin: 16px 0 0; font-size: 16px; line-height: 1.5; white-space: pre-line; }
    .page__spec { margin: 18px 0 0; border-top: 1px solid #e8e8ed; font-size: 14px; }
    .page__spec div { display: grid; grid-template-columns: minmax(96px, 34%) 1fr; gap: 12px; padding: 10px 0; border-bottom: 1px solid #e8e8ed; }
    .page__spec dt { color: var(--muted, #6e6e73); }
    .page__spec dd { margin: 0; }
    .page__on { display: flex; align-items: center; gap: 8px; margin: 18px 0 0; font-size: 14px; color: #1a7f37; }
    .page__on svg { flex: none; }
    .page__actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }

    .none { padding: 40px 24px; border-radius: 18px; background: var(--soft, #f5f5f7); text-align: center; }
    .none h2 { margin: 0 0 6px; font-size: 22px; font-weight: 600; }
    .none p { margin: 0 0 16px; color: var(--muted, #6e6e73); }
    .none--small { padding: 28px 20px; }
    .fine { font-size: 12px; color: var(--muted, #6e6e73); }

    @media (max-width: 480px) {
      .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .page__price { text-align: left; }
      .page__actions .btn { flex: 1 1 100%; }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClothShop {
  readonly cloths = input.required<readonly Cloth[]>();
  readonly brands = input<readonly ClothBrand[]>([]);
  /** The id of the cloth on the garment; empty while none has been chosen. */
  readonly selected = input('');
  /** Metres of cloth the garment takes, so each price is for the whole garment. Without it, prices are per metre. */
  readonly metres = input<number | null>(null);
  /** What is being made, as in "this jacket". */
  readonly noun = input('garment');
  readonly loading = input(false);
  readonly sample = input(false);
  readonly emptyTitle = input('Our cloth collection is being prepared.');

  /** A cloth was opened: put it on the garment. */
  readonly choose = output<string>();
  /** The customer is happy with the cloth and wants the next step. */
  readonly done = output<void>();

  protected readonly usd = usd;
  protected readonly sorts = SORTS;
  protected readonly query = signal('');
  protected readonly brandId = signal('');
  protected readonly sort = signal<ClothSort>('featured');
  private readonly openedId = signal('');

  protected readonly shelf = computed(() => shelve(this.cloths(), this.query(), this.brandId(), this.sort(), this.metres()));
  protected readonly opened = computed(() => this.cloths().find((c) => c.id === this.openedId()) ?? null);

  constructor() {
    // A brand that has left the collection is no longer a filter.
    effect(() => {
      const brands = this.brands();
      untracked(() => {
        if (this.brandId() && !brands.some((b) => b.id === this.brandId())) {
          this.brandId.set('');
        }
      });
    });
  }

  /** Not enough left for this garment. */
  protected out(c: Cloth): boolean {
    return soldOut(c, this.metres());
  }

  protected low(c: Cloth): boolean {
    return runningLow(c, this.metres());
  }

  protected open(c: Cloth): void {
    this.openedId.set(c.id);
    // A sold-out cloth can be looked at, but is not put on the garment.
    if (c.id !== this.selected() && !this.out(c)) {
      this.choose.emit(c.id);
    }
    // The page replaces the shelf, so reading starts at its top.
    setTimeout(() => document.getElementById('cloth-page-name')?.focus({ preventScroll: false }));
  }

  protected close(): void {
    this.openedId.set('');
  }

  protected clear(): void {
    this.query.set('');
    this.brandId.set('');
  }

  protected cost(c: Cloth): number | undefined {
    const metres = this.metres();
    return c.pricePerMetre === undefined || !metres ? undefined : lengthCost(c.pricePerMetre, metres);
  }

  /** The line under a cloth's name: what it is made of and how heavy it is, or the book it comes from when the shop has not said. */
  protected subline(c: Cloth): string {
    return [c.composition ?? c.note, c.weight].filter(Boolean).join(' · ') || (c.book ? bookName(c.book) : '');
  }

  protected rows(c: Cloth): { label: string; value: string }[] {
    const rows: [string, string | undefined][] = [
      ['Brand', c.brand],
      ['Collection', c.collection],
      ['Pattern', c.patternName ?? c.note],
      ['Colour', c.colourName],
      ['Composition', c.composition],
      ['Weight', c.weight],
      ['Fineness', c.grade],
      ['Season', c.season],
      ['Cloth book', c.book],
      ['Price', c.pricePerMetre === undefined ? undefined : `${usd(c.pricePerMetre)} per metre`],
    ];
    return rows.filter((r): r is [string, string] => !!r[1]).map(([label, value]) => ({ label, value }));
  }
}
