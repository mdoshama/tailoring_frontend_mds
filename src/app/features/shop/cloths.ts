import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CatalogueService, PublicFabric, PublicMakingPrice } from '../../core/api/catalogue.service';
import { bookName } from '../../core/config/book';
import { usd } from '../../core/config/money';
import { lengthCost } from '../design/jacket-designer/jacket-pricing';

type Sort = 'featured' | 'low' | 'high' | 'name';
type Use = '' | 'SUITING' | 'SHIRTING';

const SEASONS: Record<string, string> = { ALL_SEASON: 'All seasons', SPRING_SUMMER: 'Spring and summer', AUTUMN_WINTER: 'Autumn and winter', SUMMER: 'High summer' };
const isShirting = (f: PublicFabric) => f.use === 'SHIRTING';

/** Everything a customer might type to find a cloth, in lower case. */
const words = (f: PublicFabric) => [f.name, f.brandName, f.collection, f.colourName, f.composition, f.bunchCode].filter(Boolean).join(' ').toLowerCase();

/** The cloths that match a search, a use and a brand, in the order asked for. "Featured" keeps the shop's own order. */
export function shelveCloths(all: readonly PublicFabric[], query: string, use: Use, brandId: string, sort: Sort): PublicFabric[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const list = all.filter((f) => (!use || (use === 'SHIRTING') === isShirting(f)) && (!brandId || f.brandId === brandId) && terms.every((t) => words(f).includes(t)));
  if (sort === 'name') {
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  }
  return sort === 'featured' ? list : [...list].sort((a, b) => (sort === 'low' ? 1 : -1) * (a.pricePerMetre - b.pricePerMetre));
}

/** What can be made from a cloth: a shirting makes shirts; a suiting makes everything else. */
export const MADE_FROM: Record<'SUITING' | 'SHIRTING', readonly { garment: string; label: string; path: string }[]> = {
  SUITING: [
    { garment: 'SUIT', label: 'Suit', path: '/design/suit' }, { garment: 'THREE_PIECE', label: 'Three-piece suit', path: '/design/three-piece' },
    { garment: 'JACKET', label: 'Jacket', path: '/design/jacket' }, { garment: 'TROUSER', label: 'Trousers', path: '/design/trouser' },
    { garment: 'WAISTCOAT', label: 'Waistcoat', path: '/design/waistcoat' },
  ],
  SHIRTING: [{ garment: 'SHIRT', label: 'Shirt', path: '/design/shirt' }],
};

/**
 * What a garment costs in a cloth before lining, buttons and any extra for size: the cloth it takes and the least
 * the shop charges to make it. Null when the shop has not priced that garment.
 */
export function fromPrice(cloth: Pick<PublicFabric, 'pricePerMetre'>, garment: string, making: readonly PublicMakingPrice[] | undefined): number | null {
  const prices = (making ?? []).filter((m) => m.garment === garment).map((m) => lengthCost(cloth.pricePerMetre, m.clothMetres) + m.makingPrice);
  return prices.length ? Math.round(Math.min(...prices) * 100) / 100 : null;
}

/**
 * The cloth collection: every cloth the shop offers, to browse before designing anything. A customer finds a cloth
 * they like, opens it, and chooses what to have made from it. Search, kind, brand and order live in the address,
 * so a view can be shared and Back returns to it.
 */
@Component({
  selector: 'app-cloths',
  imports: [RouterLink],
  template: `
    <section class="shop">
      <p class="eyebrow">The collection</p>
      <h1>Choose your cloth.</h1>
      <p class="lede">Start with the cloth. Open one to see it closely, then have a suit, a jacket, trousers or a shirt made from it.</p>

      <div class="tools">
        <label class="search">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input #box type="search" aria-label="Search cloths" placeholder="Search cloth, brand, colour or number" autocomplete="off" enterkeyhint="search" [value]="q() ?? ''" (input)="search(box.value)" />
        </label>
        <select #s class="sort" aria-label="Order" [value]="sortValue()" (change)="set({ sort: s.value })">
          <option value="featured">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="name">Name: A to Z</option>
        </select>
      </div>
      <ul class="chips" aria-label="Kind and brand">
        <li><button type="button" [class.is-on]="!useValue()" (click)="set({ use: '' })">All cloths</button></li>
        <li><button type="button" [class.is-on]="useValue() === 'SUITING'" (click)="set({ use: 'SUITING' })">Suitings</button></li>
        <li><button type="button" [class.is-on]="useValue() === 'SHIRTING'" (click)="set({ use: 'SHIRTING' })">Shirtings</button></li>
        @for (b of brands(); track b.id) {
          <li><button type="button" [class.is-on]="brand() === b.id" (click)="set({ brand: brand() === b.id ? '' : b.id })">{{ b.name }}</button></li>
        }
      </ul>

      @if (catalogue.data()) {
        @if (shown().length) {
          <p class="count">{{ shown().length === 1 ? '1 cloth' : shown().length + ' cloths' }}</p>
          <ul class="grid">
            @for (f of shown(); track f.id) {
              <li>
                <a class="tile" [routerLink]="['/cloths', f.id]">
                  @if (f.thumbUrl ?? f.imageUrl; as src) {
                    <span class="tile__photo"><img [src]="src" [alt]="f.name + ', ' + f.brandName" loading="lazy" /></span>
                  } @else {
                    <span class="tile__photo tile__photo--none">Photo to come</span>
                  }
                  <span class="tile__text">
                    <span class="tile__kind">{{ f.brandName }}</span>
                    <span class="tile__name">{{ f.name }}</span>
                    <span class="tile__note">{{ note(f) }}</span>
                    <span class="tile__price">{{ money(f.pricePerMetre) }} per metre</span>
                  </span>
                </a>
              </li>
            }
          </ul>
        } @else {
          <p class="empty">{{ all().length ? 'No cloth matches. Try another word, or show all cloths.' : 'Our cloth collection is being prepared.' }}</p>
        }
      } @else if (catalogue.failed()) {
        <p class="empty">We could not load the collection just now. Please refresh the page.</p>
      } @else {
        <ul class="grid" aria-hidden="true">@for (i of [1, 2, 3, 4]; track i) { <li class="wait"></li> }</ul>
      }
    </section>
  `,
  styleUrl: './shop.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Cloths {
  readonly q = input<string>();
  readonly use = input<string>();
  readonly brand = input<string>();
  readonly sort = input<string>();

  protected readonly catalogue = inject(CatalogueService);
  private readonly router = inject(Router);
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** What is being typed, so the list follows the keys before the address does. */
  private readonly typed = signal<string | null>(null);

  protected readonly all = computed(() => this.catalogue.data()?.fabrics ?? []);
  protected readonly brands = computed(() => (this.catalogue.data()?.brands ?? []).filter((b) => this.all().some((f) => f.brandId === b.id)));
  protected readonly useValue = computed<Use>(() => (this.use() === 'SUITING' || this.use() === 'SHIRTING' ? (this.use() as Use) : ''));
  protected readonly sortValue = computed<Sort>(() => (['low', 'high', 'name'].includes(this.sort() ?? '') ? (this.sort() as Sort) : 'featured'));
  protected readonly shown = computed(() => shelveCloths(this.all(), this.typed() ?? this.q() ?? '', this.useValue(), this.brand() ?? '', this.sortValue()));

  constructor() {
    void this.catalogue.load();
  }

  protected money(value: number): string {
    return usd(value);
  }

  protected note(f: PublicFabric): string {
    return [f.composition, f.weightGsm ? `${f.weightGsm} g` : '', f.bunchCode ? bookName(f.bunchCode) : ''].filter(Boolean).join(' · ') || (isShirting(f) ? 'Shirting' : 'Suiting');
  }

  protected set(change: { q?: string; use?: string; brand?: string; sort?: string }): void {
    const next = { q: this.q() ?? '', use: this.useValue() as string, brand: this.brand() ?? '', sort: this.sortValue() as string, ...change };
    void this.router.navigate([], { queryParams: { q: next.q.trim() || null, use: next.use || null, brand: next.brand || null, sort: next.sort === 'featured' ? null : next.sort }, replaceUrl: true });
  }

  /** The list follows the typing at once; the address follows when typing stops. */
  protected search(text: string): void {
    this.typed.set(text);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.set({ q: text });
      this.typed.set(null);
    }, 350);
  }
}

/**
 * One cloth: the shop's own photo of it, whole and uncropped, what it is, and what can be made from it. Each
 * garment opens its studio with this cloth already chosen.
 */
@Component({
  selector: 'app-cloth',
  imports: [RouterLink],
  template: `
    <section class="shop">
      <p class="eyebrow"><a routerLink="/cloths">‹ All cloths</a></p>
      @if (cloth(); as f) {
        <div class="item">
          @if (f.imageUrl ?? f.thumbUrl; as src) {
            <figure class="item__photo"><img [src]="src" [alt]="f.name + ', ' + f.brandName" /></figure>
          } @else {
            <figure class="item__photo item__photo--none">Photo to come</figure>
          }
          <div>
            <p class="eyebrow">{{ f.brandName }}</p>
            <h1>{{ f.name }}</h1>
            <p class="item__price">{{ money(f.pricePerMetre) }} <small>per metre</small></p>
            @if (f.description) { <p class="item__say">{{ f.description }}</p> }

            <h2>Design in this cloth</h2>
            <p class="item__hint">Choose what to have made. The studio opens with this cloth already on the garment.</p>
            <ul class="make">
              @for (g of garments(); track g.garment) {
                <li>
                  <a [routerLink]="g.path" [queryParams]="{ cloth: f.id }">
                    <b>{{ g.label }}</b>
                    <span>{{ g.from === null ? 'Priced in the studio' : 'From ' + money(g.from) }}</span>
                  </a>
                </li>
              }
            </ul>
            <p class="fine" style="margin: 12px 0 28px">"From" is the cloth and the making for a regular size. Lining, buttons and a larger size are added as you choose them.</p>

            <h2>About this cloth</h2>
            <dl class="spec">
              @for (row of spec(); track row.name) { <div><dt>{{ row.name }}</dt><dd>{{ row.value }}</dd></div> }
            </dl>
          </div>
        </div>
      } @else if (catalogue.data()) {
        <h1>This cloth is no longer in the collection.</h1>
        <p class="lede">It may have sold out. <a routerLink="/cloths">See the cloths we have now.</a></p>
      } @else if (catalogue.failed()) {
        <p class="empty">We could not load this cloth just now. Please refresh the page.</p>
      } @else {
        <div class="item" aria-hidden="true"><div class="wait"></div><div></div></div>
      }
    </section>
  `,
  styleUrl: './shop.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClothPage {
  /** Route parameter. */
  readonly id = input.required<string>();

  protected readonly catalogue = inject(CatalogueService);
  protected readonly cloth = computed(() => (this.catalogue.data()?.fabrics ?? []).find((f) => f.id === this.id()) ?? null);
  protected readonly garments = computed(() => {
    const f = this.cloth();
    return f ? MADE_FROM[isShirting(f) ? 'SHIRTING' : 'SUITING'].map((g) => ({ ...g, from: fromPrice(f, g.garment, this.catalogue.data()?.making) })) : [];
  });
  protected readonly spec = computed(() => {
    const f = this.cloth();
    if (!f) {
      return [];
    }
    return [
      { name: 'Brand', value: f.brandName }, { name: 'Number', value: f.name }, { name: 'Book', value: f.bunchCode ? bookName(f.bunchCode) : '' },
      { name: 'Collection', value: f.collection ?? '' }, { name: 'For', value: isShirting(f) ? 'Shirts' : 'Suits, jackets, trousers and waistcoats' },
      { name: 'Colour', value: f.colourName ?? '' }, { name: 'Composition', value: f.composition ?? '' }, { name: 'Weight', value: f.weightGsm ? `${f.weightGsm} g per metre` : '' },
      { name: 'Fineness', value: f.superGrade ? `Super ${f.superGrade}s` : f.yarnCount ? `Yarn ${f.yarnCount}` : '' }, { name: 'Season', value: SEASONS[f.season ?? ''] ?? '' },
    ].filter((row) => row.value);
  });

  constructor() {
    void this.catalogue.load();
  }

  protected money(value: number): string {
    return usd(value);
  }
}
