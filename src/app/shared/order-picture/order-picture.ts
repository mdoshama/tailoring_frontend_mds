import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { CatalogueService } from '../../core/api/catalogue.service';
import { OrderItem } from '../../core/api/order.service';
import { toDesignOptions } from '../../features/design/jacket-designer/catalogue-adapter';
import { jacketPictures } from '../../features/design/jacket-designer/jacket-picture';
import { JacketPreview } from '../../features/design/jacket-designer/jacket-preview';
import { designFromOrder } from '../../features/design/jacket-designer/order-design';
import { toShirtOptions } from '../../features/design/shirt-designer/shirt-catalogue';
import { shirtFromOrder } from '../../features/design/shirt-designer/shirt-order';
import { shirtPictures } from '../../features/design/shirt-designer/shirt-picture';
import { GarmentPicture } from '../../features/design/stage/garment-picture';
import { toTrouserOptions } from '../../features/design/trouser-designer/trouser-catalogue';
import { trouserFromOrder } from '../../features/design/trouser-designer/trouser-order';
import { trouserPictures } from '../../features/design/trouser-designer/trouser-picture';
import { partsFromOrder, trouserStock, trousersOf, waistcoatOf, waistcoatStock } from '../../features/design/suit-designer/suit-parts';
import { toWaistcoatOptions } from '../../features/design/waistcoat-designer/waistcoat-catalogue';
import { waistcoatFromOrder } from '../../features/design/waistcoat-designer/waistcoat-order';
import { waistcoatPictures } from '../../features/design/waistcoat-designer/waistcoat-picture';

const NOUNS: Record<string, string> = { JACKET: 'jacket', SHIRT: 'shirt', TROUSER: 'trousers', WAISTCOAT: 'waistcoat', SUIT: 'suit', THREE_PIECE: 'three-piece suit' };
const DRAWN: ReadonlySet<string> = new Set(['JACKET', 'SHIRT', 'TROUSER', 'WAISTCOAT', 'SUIT', 'THREE_PIECE']);

/**
 * Draws the ordered garment from the choices on the order and today's collection.
 * A suit is drawn piece by piece: the jacket, then the trousers, then the waistcoat of a three-piece.
 */
export async function orderPictures(item: OrderItem, catalogue: CatalogueService): Promise<GarmentPicture[]> {
  if (!DRAWN.has(item.garment)) {
    return [];
  }
  if (!catalogue.data()) {
    await catalogue.load();
  }
  if (item.garment === 'SHIRT') {
    const shirtings = toShirtOptions(catalogue.data());
    return shirtings.source === 'live' ? shirtPictures(shirtFromOrder(item), shirtings) : [];
  }
  if (item.garment === 'TROUSER') {
    const cloths = toTrouserOptions(catalogue.data());
    return cloths.source === 'live' ? trouserPictures(trouserFromOrder(item), cloths) : [];
  }
  if (item.garment === 'WAISTCOAT') {
    const stock = toWaistcoatOptions(catalogue.data());
    return stock.source === 'live' ? waistcoatPictures(waistcoatFromOrder(item), stock) : [];
  }
  const options = toDesignOptions(catalogue.data());
  if (options.source !== 'live') {
    return [];
  }
  const jacket = designFromOrder(item);
  const pictures = await jacketPictures(jacket, options);
  if (item.garment === 'SUIT' || item.garment === 'THREE_PIECE') {
    const parts = partsFromOrder(item);
    pictures.push(...await trouserPictures(trousersOf(parts, jacket), trouserStock(options), 1000, 'Trousers '));
    if (item.garment === 'THREE_PIECE') {
      pictures.push(...await waistcoatPictures(waistcoatOf(parts, jacket), waistcoatStock(options)));
    }
  }
  return pictures;
}

/**
 * The garment the customer designed, shown on their order: a jacket's front, back and inside, a shirt's front, back and collar, a pair of trousers' front, side and back, a waistcoat's front and back, or every piece of a suit.
 * Customers, admins and tailors all see the same picture, and it prints with the page.
 */
@Component({
  selector: 'app-order-picture',
  imports: [JacketPreview],
  template: `
    @if (pictures().length) {
      <figure class="op">
        <div class="op__row">
          @for (p of pictures(); track p.view) {
            <button type="button" class="op__pic" [class.is-on]="big() === p.view" (click)="big.set(big() === p.view ? null : p.view)"
              [attr.aria-pressed]="big() === p.view" [attr.aria-label]="p.label + ' of the ' + noun() + '. Press to enlarge.'">
              <img [src]="p.url" [width]="p.width" [height]="p.height" alt="" />
              <span>{{ p.label }}</span>
            </button>
          }
        </div>
        @if (enlarged(); as p) {
          <img class="op__big" [src]="p.url" [width]="p.width" [height]="p.height" [alt]="p.label + ' of the ' + noun() + ', enlarged'" />
        }
        @if (missing()) { <figcaption>This cloth is no longer in the collection, so the picture shows the cut in a plain grey cloth.</figcaption> }
      </figure>
    } @else if (drawn() && fallback(); as f) {
      <figure class="op">
        <div class="op__row">
          <div class="op__pic op__pic--drawn"><app-jacket-preview [design]="f.design" [options]="f.options" view="front" label="Front of the jacket" /><span>Front</span></div>
          <div class="op__pic op__pic--drawn"><app-jacket-preview [design]="f.design" [options]="f.options" view="back" label="Back of the jacket" /><span>Back</span></div>
        </div>
      </figure>
    } @else if (!drawn()) {
      <div class="op op--wait" aria-hidden="true"><div class="op__row"><i></i><i></i><i></i></div></div>
    }
  `,
  styles: `
    :host { display: block; }
    .op { margin: 0 0 20px; }
    .op__row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
    .op__pic { display: grid; gap: 6px; padding: 0; border: 0; background: none; font: inherit; color: #6e6e73; font-size: 12.5px; text-align: center; cursor: zoom-in; }
    .op__pic img, .op__pic app-jacket-preview, .op--wait i { display: block; width: 100%; height: auto; aspect-ratio: 444 / 628; border-radius: 14px; background: #f5f5f7; }
    .op__pic img { outline: 1px solid rgba(0, 0, 0, 0.06); outline-offset: -1px; }
    .op__pic.is-on { cursor: zoom-out; color: #1d1d1f; }
    .op__pic.is-on img { outline: 2px solid #1d1d1f; }
    .op__pic:focus-visible { outline: 2px solid #0071e3; outline-offset: 3px; border-radius: 14px; }
    .op__pic--drawn { cursor: default; }
    .op__big { display: block; width: 100%; height: auto; margin-top: 10px; border-radius: 18px; }
    figcaption { margin-top: 8px; font-size: 12.5px; color: #6e6e73; }
    .op--wait i { animation: op-wait 1.4s ease-in-out infinite alternate; }
    @keyframes op-wait { to { opacity: 0.55; } }
    @media (prefers-reduced-motion: reduce) { .op--wait i { animation: none; } }
    @media print { .op__big { display: none; } .op__pic img { outline: 1px solid #ccc; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderPicture {
  readonly item = input.required<OrderItem>();

  private readonly catalogue = inject(CatalogueService);
  protected readonly pictures = signal<GarmentPicture[]>([]);
  protected readonly noun = computed(() => NOUNS[this.item().garment] ?? 'garment');
  /** True once drawing has finished, with or without pictures. */
  protected readonly drawn = signal(false);
  protected readonly big = signal<string | null>(null);
  protected readonly enlarged = computed(() => this.pictures().find((p) => p.view === this.big()) ?? null);

  /** The ordered cloth has since been taken out of the collection. */
  protected readonly missing = computed(() => {
    const cloth = this.item().options.find((o) => o.key === 'fabric')?.value;
    return !!cloth && !(this.catalogue.data()?.fabrics ?? []).some((f) => f.id === cloth);
  });

  /** For browsers that cannot draw the cloth: the line drawing instead. */
  protected readonly fallback = computed(() => {
    const options = toDesignOptions(this.catalogue.data());
    return this.item().garment === 'JACKET' && options.source === 'live' ? { design: designFromOrder(this.item()), options } : null;
  });

  constructor() {
    effect((onCleanup) => {
      const item = this.item();
      let current = true;
      onCleanup(() => (current = false));
      this.drawn.set(false);
      // Untracked: the catalogue arriving must not start a second drawing.
      void untracked(() => orderPictures(item, this.catalogue)).then((pictures) => {
        if (current) {
          this.pictures.set(pictures);
          this.drawn.set(true);
        }
      });
    });
  }
}
