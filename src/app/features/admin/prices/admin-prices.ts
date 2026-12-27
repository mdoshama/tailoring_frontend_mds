import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { usd } from '../../../core/config/money';
import { ApiProblem, apiUrl } from '../../../core/http/api';

type Garment = 'SUIT' | 'THREE_PIECE' | 'JACKET' | 'TROUSER' | 'WAISTCOAT' | 'SHIRT';
type Canvas = 'FUSED' | 'HALF_CANVAS' | 'FULL_CANVAS';

interface GarmentPrice { garment: Garment; makingPrice: number; clothMetres: number; liningMetres: number; active: boolean; usesCanvas: boolean; usesLining: boolean }
interface CanvasPrice { construction: Canvas; price: number; active: boolean }
interface Prices { garments: GarmentPrice[]; canvases: CanvasPrice[] }

/** A row as it is being typed: numbers are kept as text so half-typed figures are never rewritten. */
interface GarmentRow { garment: Garment; makingPrice: string; clothMetres: string; liningMetres: string; active: boolean; usesCanvas: boolean; usesLining: boolean }
interface CanvasRow { construction: Canvas; price: string; active: boolean }

const GARMENT_NAME: Record<Garment, string> = {
  SUIT: 'Suit', THREE_PIECE: 'Three-piece suit', JACKET: 'Jacket', TROUSER: 'Pant (trousers)', WAISTCOAT: 'Waistcoat', SHIRT: 'Shirt',
};
const CANVAS_NAME: Record<Canvas, string> = { FUSED: 'Fused', HALF_CANVAS: 'Half canvas', FULL_CANVAS: 'Full canvas' };

const money = (text: string): number | null => (/^\d{1,8}(\.\d{1,2})?$/.test(text.trim()) ? Number(text) : null);
const metres = (text: string, min: number): number | null => {
  const n = /^\d{1,2}(\.\d{1,2})?$/.test(text.trim()) ? Number(text) : NaN;
  return Number.isFinite(n) && n >= min && n <= 10 ? n : null;
};

/**
 * The shop's price list on one page. There is one making charge per garment and one price per canvas:
 * the rows are fixed, so there is nothing to add or delete, only figures to change.
 * A customer's price = cloth + lining + buttons + the making charge + the chosen canvas.
 */
@Component({
  selector: 'app-admin-prices',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['../admin-ui.scss', './admin-prices.scss'],
  template: `
    <header class="pg__head">
      <div>
        <h1>Prices</h1>
        <p>What you charge to make each garment, and what each canvas adds. Change a figure and save: new orders use it at once. Orders already placed keep the price they were placed at.</p>
      </div>
    </header>

    @if (loadError()) { <p class="msg text-danger" role="alert">{{ loadError() }}</p> }

    @if (loaded()) {
      <form (submit)="$event.preventDefault(); save()" novalidate>
        <section class="card card-body" aria-labelledby="making-title">
          <h2 class="card-title" id="making-title">Making charges</h2>
          <p class="text-body-secondary sm">Your labour for one garment, without cloth, lining or buttons. “Cloth” is what a regular size takes at 150 cm width; larger and taller customers are given more automatically (see below).</p>
          <div class="rows" role="table" aria-label="Making charges">
            <div class="rows__head" role="row">
              <span role="columnheader">Garment</span><span role="columnheader">Making (USD)</span><span role="columnheader">Cloth (m)</span>
              <span role="columnheader">Lining (m)</span><span role="columnheader">Take orders online</span>
            </div>
            @for (g of garments(); track g.garment; let i = $index) {
              <div class="rows__row" role="row" [class.is-off]="!g.active">
                <span class="rows__name" role="cell">{{ garmentName[g.garment] }}</span>
                <label role="cell"><span class="lbl">Making (USD)</span>
                  <input class="form-control" #mk type="text" inputmode="decimal" [value]="g.makingPrice" [attr.aria-invalid]="bad(g).making" [attr.aria-label]="garmentName[g.garment] + ': making charge in dollars'"
                    (input)="setGarment(i, { makingPrice: mk.value })" /></label>
                <label role="cell"><span class="lbl">Cloth (m)</span>
                  <input class="form-control" #cl type="text" inputmode="decimal" [value]="g.clothMetres" [attr.aria-invalid]="bad(g).cloth" [attr.aria-label]="garmentName[g.garment] + ': cloth in metres'"
                    (input)="setGarment(i, { clothMetres: cl.value })" /></label>
                @if (g.usesLining) {
                  <label role="cell"><span class="lbl">Lining (m)</span>
                    <input class="form-control" #li type="text" inputmode="decimal" [value]="g.liningMetres" [attr.aria-invalid]="bad(g).lining" [attr.aria-label]="garmentName[g.garment] + ': lining in metres'"
                      (input)="setGarment(i, { liningMetres: li.value })" /></label>
                } @else {
                  <span class="rows__none" role="cell">No lining</span>
                }
                <label class="tick" role="cell">
                  <input class="form-check-input" #on type="checkbox" [checked]="g.active" (change)="setGarment(i, { active: on.checked })" />
                  <span>{{ g.active ? 'On' : 'Off' }}</span>
                </label>
              </div>
            }
          </div>
        </section>

        <section class="card card-body" aria-labelledby="canvas-title">
          <h2 class="card-title" id="canvas-title">Canvas</h2>
          <p class="text-body-secondary sm">Added to the making charge of a jacket, a suit or a three-piece suit, whichever the customer chooses. Enter 0 for a canvas that is included. Switch one off and customers are no longer offered it.</p>
          <div class="rows rows--canvas" role="table" aria-label="Canvas prices">
            <div class="rows__head" role="row"><span role="columnheader">Canvas</span><span role="columnheader">Adds (USD)</span><span role="columnheader">Offer to customers</span></div>
            @for (c of canvases(); track c.construction; let i = $index) {
              <div class="rows__row" role="row" [class.is-off]="!c.active">
                <span class="rows__name" role="cell">{{ canvasName[c.construction] }}</span>
                <label role="cell"><span class="lbl">Adds (USD)</span>
                  <input class="form-control" #cp type="text" inputmode="decimal" [value]="c.price" [attr.aria-invalid]="canvasBad(c)" [attr.aria-label]="canvasName[c.construction] + ': price in dollars'"
                    (input)="setCanvas(i, { price: cp.value })" /></label>
                <label class="tick" role="cell">
                  <input class="form-check-input" #con type="checkbox" [checked]="c.active" (change)="setCanvas(i, { active: con.checked })" />
                  <span>{{ c.active ? 'On' : 'Off' }}</span>
                </label>
              </div>
            }
          </div>
        </section>

        <div class="savebar">
          <button type="submit" class="btn btn-primary" [disabled]="saving() || !dirty()">{{ saving() ? 'Saving…' : 'Save prices' }}</button>
          @if (dirty() && !saving()) { <button type="button" class="btn btn-light border" (click)="reset()">Undo changes</button> }
          @if (error()) { <p class="msg text-danger" role="alert">{{ error() }}</p> }
          @else if (notice()) { <p class="msg text-success" role="status">{{ notice() }}</p> }
          @else if (dirty()) { <p class="msg text-body-secondary">You have changes that are not saved yet.</p> }
        </div>
      </form>

      <section class="card card-body" aria-labelledby="check-title">
        <h2 class="card-title" id="check-title">What a customer is charged for making</h2>
        <p class="text-body-secondary sm">With the figures above, before cloth, lining and buttons are added.</p>
        <dl class="dl">
          @for (line of preview(); track line.name) {
            <div><dt>{{ line.name }}</dt><dd>{{ line.value }}</dd></div>
          }
        </dl>
      </section>

      <section class="card card-body" aria-labelledby="size-title">
        <h2 class="card-title" id="size-title">Larger and taller sizes</h2>
        <p class="text-body-secondary sm">Once a customer gives height, weight or measurements, the system adds cloth by itself, the bill goes up by that cloth, and the order tells the tailor how much to cut and why.</p>
        <dl class="dl">
          <div><dt>Jacket, shirt, waistcoat</dt><dd>Chest or waist from 117 cm (46 in): one step. From 132 cm (52 in): two steps.</dd></div>
          <div><dt>Pant</dt><dd>Waist or seat from 112 cm (44 in): one step. From 127 cm (50 in): two steps.</dd></div>
          <div><dt>Height</dt><dd>From 190 cm (6 ft 3 in): one more step on every piece. From 200 cm (6 ft 7 in): two.</dd></div>
          <div><dt>No measurements yet</dt><dd>For a customer to be measured at a fitting, height and weight are used instead: a heavy build for the height counts as one or two steps.</dd></div>
          <div><dt>One step</dt><dd>0.25 m for a jacket, a shirt or a pant; 0.1 m for a waistcoat. A suit is its jacket plus its pant. At most three steps a piece.</dd></div>
        </dl>
      </section>
    } @else if (!loadError()) {
      <p class="empty card card-body">Loading the prices…</p>
    }
  `,
})
export class AdminPrices {
  private readonly http = inject(HttpClient);

  protected readonly garmentName = GARMENT_NAME;
  protected readonly canvasName = CANVAS_NAME;
  protected readonly loaded = signal(false);
  protected readonly loadError = signal('');
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');

  /** What the server holds, to tell which rows have changed. */
  private readonly saved = signal<Prices>({ garments: [], canvases: [] });
  protected readonly garments = signal<GarmentRow[]>([]);
  protected readonly canvases = signal<CanvasRow[]>([]);

  private readonly changedGarments = computed(() => this.garments().filter((g) => {
    const s = this.saved().garments.find((x) => x.garment === g.garment);
    return !s || money(g.makingPrice) !== s.makingPrice || metres(g.clothMetres, 0.1) !== s.clothMetres
      || (g.usesLining && metres(g.liningMetres, 0) !== s.liningMetres) || g.active !== s.active;
  }));
  private readonly changedCanvases = computed(() => this.canvases().filter((c) => {
    const s = this.saved().canvases.find((x) => x.construction === c.construction);
    return !s || money(c.price) !== s.price || c.active !== s.active;
  }));
  protected readonly dirty = computed(() => this.changedGarments().length + this.changedCanvases().length > 0);

  /** The making charge customers meet for each garment: one figure, or one per canvas on offer. */
  protected readonly preview = computed(() => {
    const offered = this.canvases().filter((c) => c.active && money(c.price) !== null);
    return this.garments().map((g) => {
      const making = money(g.makingPrice);
      const name = GARMENT_NAME[g.garment];
      if (!g.active) {
        return { name, value: 'Not taking orders online' };
      }
      if (making === null) {
        return { name, value: 'Enter a making charge' };
      }
      if (!g.usesCanvas) {
        return { name, value: usd(making) };
      }
      return {
        name,
        value: offered.length
          ? offered.map((c) => `${CANVAS_NAME[c.construction]} ${usd(Math.round((making + (money(c.price) as number)) * 100) / 100)}`).join(' · ')
          : 'Switch on at least one canvas',
      };
    });
  });

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      this.apply(await firstValueFrom(this.http.get<Prices>(apiUrl('/admin/catalogue/prices'))));
      this.loaded.set(true);
    } catch (e) {
      this.loadError.set((e as Partial<ApiProblem> | null)?.detail ?? 'The prices could not be loaded. Reload the page to try again.');
    }
  }

  private apply(prices: Prices): void {
    this.saved.set(prices);
    this.reset();
  }

  protected reset(): void {
    const p = this.saved();
    this.garments.set(p.garments.map((g) => ({ ...g, makingPrice: String(g.makingPrice), clothMetres: String(g.clothMetres), liningMetres: String(g.liningMetres) })));
    this.canvases.set(p.canvases.map((c) => ({ ...c, price: String(c.price) })));
    this.error.set('');
  }

  protected setGarment(index: number, change: Partial<GarmentRow>): void {
    this.garments.update((rows) => rows.map((r, i) => (i === index ? { ...r, ...change } : r)));
    this.notice.set('');
  }

  protected setCanvas(index: number, change: Partial<CanvasRow>): void {
    this.canvases.update((rows) => rows.map((r, i) => (i === index ? { ...r, ...change } : r)));
    this.notice.set('');
  }

  protected bad(g: GarmentRow): { making: boolean; cloth: boolean; lining: boolean } {
    return { making: money(g.makingPrice) === null, cloth: metres(g.clothMetres, 0.1) === null, lining: g.usesLining && metres(g.liningMetres, 0) === null };
  }

  protected canvasBad(c: CanvasRow): boolean {
    return money(c.price) === null;
  }

  /** Saves every row that changed. Rows that saved stay saved if a later one fails. */
  protected async save(): Promise<void> {
    if (this.saving() || !this.dirty()) {
      return;
    }
    const garments = this.changedGarments();
    const canvases = this.changedCanvases();
    if (garments.some((g) => Object.values(this.bad(g)).some(Boolean)) || canvases.some((c) => this.canvasBad(c))) {
      this.error.set('Check the figures marked in red: prices in dollars and cents, cloth between 0.1 and 10 metres.');
      return;
    }
    this.saving.set(true);
    this.error.set('');
    this.notice.set('');
    let done = 0;
    try {
      for (const g of garments) {
        const body = { makingPrice: money(g.makingPrice), clothMetres: metres(g.clothMetres, 0.1), liningMetres: g.usesLining ? metres(g.liningMetres, 0) : 0, active: g.active };
        const fresh = await firstValueFrom(this.http.put<GarmentPrice>(apiUrl(`/admin/catalogue/prices/garments/${g.garment}`), body));
        this.saved.update((p) => ({ ...p, garments: p.garments.map((x) => (x.garment === fresh.garment ? fresh : x)) }));
        done++;
      }
      for (const c of canvases) {
        const fresh = await firstValueFrom(this.http.put<CanvasPrice>(apiUrl(`/admin/catalogue/prices/canvases/${c.construction}`), { price: money(c.price), active: c.active }));
        this.saved.update((p) => ({ ...p, canvases: p.canvases.map((x) => (x.construction === fresh.construction ? fresh : x)) }));
        done++;
      }
      this.reset();
      this.notice.set(`Saved. New orders use ${done === 1 ? 'this price' : 'these prices'} from now on.`);
    } catch (e) {
      this.error.set(((e as Partial<ApiProblem> | null)?.detail ?? 'That could not be saved.') + (done ? ` ${done} of ${garments.length + canvases.length} changes were saved before it stopped.` : ''));
    } finally {
      this.saving.set(false);
    }
  }
}
