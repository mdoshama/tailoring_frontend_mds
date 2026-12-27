import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { CatalogueService, PublicAccessory } from '../../core/api/catalogue.service';
import { ACCESSORY_KINDS, AccessorySort, KindShelf, kindBySlug, kindOf, shelveAccessories, sortAccessories } from '../../core/config/accessory-kinds';
import { OrderService } from '../../core/api/order.service';
import { CustomerAuthService } from '../../core/auth/customer-auth.service';
import { usd } from '../../core/config/money';
import { ApiProblem } from '../../core/http/api';

/** The most of one accessory in one go; the server allows no more. */
const MAX_EACH = 20;

/**
 * Accessories, the section's front page: a card for each kind (ties, cufflinks, scarves ...) that opens the kind's
 * own page, and under them what has most recently been put on the shelves.
 */
@Component({
  selector: 'app-accessories',
  imports: [RouterLink],
  template: `
    <section class="shop">
      <p class="eyebrow">Accessories</p>
      <h1>The finishing touches.</h1>
      <p class="lede">Ties, pocket squares, cufflinks, scarves and more, chosen to go with what we make. They are delivered with your order.</p>

      <ul class="kinds" aria-label="Kinds of accessory">
        @for (s of shelves(); track s.kind.id) {
          <li>
            <a class="kind" [routerLink]="['/accessories', s.kind.slug]">
              <span class="kind__art" [class.kind__art--photo]="!!s.photo">
                @if (s.photo; as src) {
                  <img [src]="src" alt="" loading="lazy" />
                } @else {
                  <svg viewBox="0 0 48 48" aria-hidden="true"><path [attr.d]="s.kind.icon" /></svg>
                }
              </span>
              <span class="kind__text">
                <b>{{ s.kind.label }}</b>
                <span>{{ s.kind.blurb }}</span>
                <small>{{ note(s) }}</small>
              </span>
            </a>
          </li>
        }
      </ul>

      @if (latest().length) {
        <h2 class="shop__sub">On the shelves now</h2>
        <ul class="grid">
          @for (a of latest(); track a.id) {
            <li>
                <a class="tile" [routerLink]="['/accessories', a.id]">
                  @if (a.thumbUrl ?? a.imageUrl; as src) {
                    <span class="tile__photo"><img [src]="src" [alt]="a.name" loading="lazy" /></span>
                  } @else {
                    <span class="tile__photo tile__photo--none">Photo to come</span>
                  }
                  <span class="tile__text">
                    <span class="tile__kind">{{ a.categoryLabel }}</span>
                    <span class="tile__name">{{ a.name }}</span>
                    @if (a.brand || a.colourName) { <span class="tile__note">{{ a.brand }}{{ a.brand && a.colourName ? ' · ' : '' }}{{ a.colourName }}</span> }
                    <span class="tile__price">{{ money(a.price) }}</span>
                  </span>
                </a>
              </li>
          }
        </ul>
      } @else if (catalogue.failed()) {
        <p class="empty">We could not load the accessories just now. Please refresh the page.</p>
      }
    </section>
  `,
  styleUrl: './shop.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Accessories {
  protected readonly catalogue = inject(CatalogueService);

  protected readonly all = computed(() => this.catalogue.data()?.accessories ?? []);
  protected readonly shelves = computed(() => shelveAccessories(this.all()));
  /** A first look at what there is: up to eight, in the shop's order. */
  protected readonly latest = computed(() => this.all().slice(0, 8));

  constructor() {
    void this.catalogue.load();
  }

  protected money(value: number): string {
    return usd(value);
  }

  /** "12 pieces · from $45", or that the shelf is still being filled. */
  protected note(s: KindShelf<PublicAccessory>): string {
    if (!this.catalogue.data()) {
      return '';
    }
    return s.from === null ? 'Coming soon' : `${s.items.length} ${s.items.length === 1 ? 'piece' : 'pieces'} · from ${usd(s.from)}`;
  }
}

/**
 * One kind's own page: the ties, the cufflinks, the scarves. The kind comes from the address
 * (/accessories/ties), and the other kinds are one tap away along the top.
 */
@Component({
  selector: 'app-accessory-kind',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <section class="shop">
      <p class="eyebrow"><a routerLink="/accessories">‹ Accessories</a></p>
      <h1>{{ kind().label }}</h1>
      <p class="lede">{{ kind().lede }}</p>

      <nav class="kindbar" aria-label="Kinds of accessory">
        <a routerLink="/accessories" routerLinkActive="is-on" [routerLinkActiveOptions]="{ exact: true }">All</a>
        @for (k of kinds; track k.id) { <a [routerLink]="['/accessories', k.slug]" routerLinkActive="is-on">{{ k.label }}</a> }
      </nav>

      @if (catalogue.data()) {
        @if (items().length) {
          <div class="tools">
            <p class="count" style="margin: 0; flex: 1">{{ items().length }} {{ items().length === 1 ? 'piece' : 'pieces' }}</p>
            @if (items().length > 1) {
              <label>
                <span class="visually-hidden">Sort</span>
                <select class="sort" #by [value]="sort()" (change)="sort.set($any(by.value))">
                  <option value="shop">Our order</option>
                  <option value="low">Price: low to high</option>
                  <option value="high">Price: high to low</option>
                  <option value="name">Name</option>
                </select>
              </label>
            }
          </div>
          <ul class="grid">
            @for (a of shown(); track a.id) {
              <li>
                <a class="tile" [routerLink]="['/accessories', a.id]">
                  @if (a.thumbUrl ?? a.imageUrl; as src) {
                    <span class="tile__photo"><img [src]="src" [alt]="a.name" loading="lazy" /></span>
                  } @else {
                    <span class="tile__photo tile__photo--none">Photo to come</span>
                  }
                  <span class="tile__text">
                    <span class="tile__name">{{ a.name }}</span>
                    @if (a.brand || a.colourName) { <span class="tile__note">{{ a.brand }}{{ a.brand && a.colourName ? ' · ' : '' }}{{ a.colourName }}</span> }
                    <span class="tile__price">{{ money(a.price) }}</span>
                  </span>
                </a>
              </li>
            }
          </ul>
        } @else {
          <div class="soon">
            <svg viewBox="0 0 48 48" aria-hidden="true"><path [attr.d]="kind().icon" /></svg>
            <h2>Our {{ kind().label.toLowerCase() === 'more' ? 'other pieces are' : kind().label.toLowerCase() + ' are' }} on their way.</h2>
            <p>We are choosing them now. In the meantime, see the <a routerLink="/accessories">other accessories</a>, or <a routerLink="/contact">ask us</a> for something in particular.</p>
          </div>
        }
      } @else if (catalogue.failed()) {
        <p class="empty">We could not load the accessories just now. Please refresh the page.</p>
      } @else {
        <ul class="grid" aria-hidden="true">@for (i of [1, 2, 3, 4]; track i) { <li class="wait"></li> }</ul>
      }
    </section>
  `,
  styleUrl: './shop.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccessoryKindPage {
  /** From the route: "ties", "cufflinks" ... */
  readonly slug = input.required<string>();

  protected readonly catalogue = inject(CatalogueService);
  protected readonly kinds = ACCESSORY_KINDS;
  protected readonly sort = signal<AccessorySort>('shop');

  protected readonly kind = computed(() => kindBySlug(this.slug()) ?? ACCESSORY_KINDS[0]);
  protected readonly items = computed(() => (this.catalogue.data()?.accessories ?? []).filter((a) => kindOf(a.category) === this.kind()));
  protected readonly shown = computed(() => sortAccessories(this.items(), this.sort()));

  constructor() {
    void this.catalogue.load();
  }

  protected money(value: number): string {
    return usd(value);
  }
}

/** One accessory: its photo, what it is, and how many to add to the bag. */
@Component({
  selector: 'app-accessory',
  imports: [RouterLink],
  template: `
    <section class="shop">
      @if (accessory(); as a) {
        <p class="eyebrow"><a routerLink="/accessories">Accessories</a> › <a [routerLink]="['/accessories', kind().slug]">{{ kind().label }}</a></p>
        <div class="item">
          @if (a.imageUrl ?? a.thumbUrl; as src) {
            <figure class="item__photo"><img [src]="src" [alt]="a.name" /></figure>
          } @else {
            <figure class="item__photo item__photo--none">Photo to come</figure>
          }
          <div>
            <h1>{{ a.name }}</h1>
            <p class="item__price">{{ money(a.price) }}</p>
            @if (a.description) { <p class="item__say">{{ a.description }}</p> }

            @if (added()) {
              <p class="note" role="status">Added to your bag. <a routerLink="/bag">Open your bag</a> or <a [routerLink]="['/accessories', kind().slug]">keep looking</a>.</p>
            }
            @if (error()) { <p class="note note--bad" role="alert">{{ error() }}</p> }
            <div class="buy">
              <div class="qty" role="group" aria-label="How many">
                <button type="button" aria-label="One fewer" [disabled]="count() <= 1" (click)="count.set(count() - 1)">−</button>
                <output aria-live="polite">{{ count() }}</output>
                <button type="button" aria-label="One more" [disabled]="count() >= max" (click)="count.set(count() + 1)">+</button>
              </div>
              <button type="button" class="go" [disabled]="busy()" (click)="add(a)">{{ busy() ? 'Adding…' : 'Add to bag · ' + money(a.price * count()) }}</button>
            </div>
            <p class="fine" style="margin-bottom: 28px">Delivered with the rest of your order. You pay for everything together at checkout.</p>

            @if (spec().length) {
              <h2>Details</h2>
              <dl class="spec">
                @for (row of spec(); track row.name) { <div><dt>{{ row.name }}</dt><dd>{{ row.value }}</dd></div> }
              </dl>
            }
          </div>
        </div>
        @if (others().length) {
          <h2 class="shop__sub">More {{ kind().label === 'More' ? 'to see' : kind().label.toLowerCase() }}</h2>
          <ul class="grid">
            @for (o of others(); track o.id) {
              <li>
                <a class="tile" [routerLink]="['/accessories', o.id]">
                  @if (o.thumbUrl ?? o.imageUrl; as src) {
                    <span class="tile__photo"><img [src]="src" [alt]="o.name" loading="lazy" /></span>
                  } @else {
                    <span class="tile__photo tile__photo--none">Photo to come</span>
                  }
                  <span class="tile__text"><span class="tile__name">{{ o.name }}</span><span class="tile__price">{{ money(o.price) }}</span></span>
                </a>
              </li>
            }
          </ul>
        }
      } @else if (catalogue.data()) {
        <p class="eyebrow"><a routerLink="/accessories">‹ Accessories</a></p>
        <h1>This accessory is no longer available.</h1>
        <p class="lede"><a routerLink="/accessories">See what we have now.</a></p>
      } @else if (catalogue.failed()) {
        <p class="empty">We could not load this just now. Please refresh the page.</p>
      } @else {
        <div class="item" aria-hidden="true"><div class="wait"></div><div></div></div>
      }
    </section>
  `,
  styleUrl: './shop.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccessoryPage {
  /** Route parameter. */
  readonly id = input.required<string>();

  protected readonly catalogue = inject(CatalogueService);
  private readonly orders = inject(OrderService);
  private readonly customer = inject(CustomerAuthService);
  private readonly router = inject(Router);

  protected readonly max = MAX_EACH;
  protected readonly count = signal(1);
  protected readonly busy = signal(false);
  protected readonly added = signal(false);
  protected readonly error = signal('');
  protected readonly accessory = computed(() => (this.catalogue.data()?.accessories ?? []).find((a) => a.id === this.id()) ?? null);
  protected readonly kind = computed(() => kindOf(this.accessory()?.category ?? 'OTHER'));
  /** Up to four more of the same kind. */
  protected readonly others = computed(() => {
    const a = this.accessory();
    return a ? (this.catalogue.data()?.accessories ?? []).filter((o) => o.id !== a.id && kindOf(o.category) === this.kind()).slice(0, 4) : [];
  });
  protected readonly spec = computed(() => {
    const a = this.accessory();
    return a ? [{ name: 'Kind', value: a.categoryLabel }, { name: 'Brand', value: a.brand ?? '' }, { name: 'Material', value: a.material ?? '' }, { name: 'Colour', value: a.colourName ?? '' }].filter((row) => row.value) : [];
  });

  constructor() {
    void this.catalogue.load();
  }

  protected money(value: number): string {
    return usd(value);
  }

  /** The bag is kept with the account, so a visitor signs in first and comes straight back here. */
  protected async add(a: PublicAccessory): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.error.set('');
    this.added.set(false);
    if (!(await this.customer.restore())) {
      await this.router.navigate(['/sign-in'], { queryParams: { next: `/accessories/${a.id}` } });
      return;
    }
    this.busy.set(true);
    try {
      await this.orders.addAccessory(a.id, this.count());
      this.added.set(true);
      this.count.set(1);
    } catch (e) {
      const p = e as Partial<ApiProblem> | null;
      if (p?.status === 401) {
        await this.router.navigate(['/sign-in'], { queryParams: { next: `/accessories/${a.id}` } });
      } else {
        this.error.set(p?.detail ?? 'We could not add that just now. Please try again.');
      }
    } finally {
      this.busy.set(false);
    }
  }
}
