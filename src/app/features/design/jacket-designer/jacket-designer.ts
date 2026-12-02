import { ChangeDetectionStrategy, Component, computed, effect, inject, input, isDevMode, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CatalogueService } from '../../../core/api/catalogue.service';
import { CashContact, Order, OrderRequest, OrderService, goToPayment } from '../../../core/api/order.service';
import { CustomerAuthService } from '../../../core/auth/customer-auth.service';
import { SITE_INFO } from '../../../core/config/site-info';
import { usd } from '../../../core/config/money';
import { ApiProblem } from '../../../core/http/api';
import { MeasureGuide } from '../measure/measure-guide';
import { JACKET_MEASURES, MeasureDef, MeasureDraft, Unit, fromCm, measureError, toCm, toMeasureDefs } from '../measure/measurements';
import { toDesignOptions } from './catalogue-adapter';
import { CONSTRUCTIONS, Choice, DEFAULT_DESIGN, Group, JacketDesign, MonoFont, STOCK_KEYS, StockKey, Step, View, buildSteps } from './jacket-options';
import { lengthCost, makingRule, priceJacket } from './jacket-pricing';
import { designFromOrder, sanitise, sanitiseMonogram } from './order-design';
import { CLOSE_UPS } from './jacket-close-ups';
import { Camera } from './render/jacket-renderer';
import { JacketPreview } from './jacket-preview';
import { JacketStage } from './jacket-stage';
import { ClothLoupe } from './parts/cloth-loupe';
import { blockedReason, groupNotes, normalise } from './jacket-rules';
import { ClothSwatch } from './parts/cloth-swatch';
import { ConstructionDiagram } from './parts/construction-diagram';

const STORAGE_KEY = 'mds.jacket-design.v3';
const MEASURE_KEY = 'mds.jacket-measure.v2';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CONSTRUCTION_CODE: Record<string, OrderRequest['construction']> = { full: 'FULL_CANVAS', half: 'HALF_CANVAS', fused: 'FUSED' };

/** How each step introduces itself. */
const STEP_TEXT: Record<string, { name: string; headline: string; lede: string }> = {
  fabric: { name: 'Cloth', headline: 'Choose your cloth.', lede: 'Everything starts here. Each price is the cloth for one jacket.' },
  style: { name: 'Style', headline: 'Shape the cut.', lede: 'The silhouette, the fastening and the length. All included.' },
  structure: { name: 'Construction', headline: 'Choose what is inside.', lede: 'How the jacket is built decides how it wears and what it costs to make.' },
  lapels: { name: 'Lapels', headline: 'Lapels.', lede: 'Shape, width and height. All included.' },
  pockets: { name: 'Pockets', headline: 'Pockets.', lede: 'Hip, ticket and breast pockets. All included.' },
  sleeves: { name: 'Sleeves', headline: 'Sleeves and back.', lede: 'Cuffs, buttons and vents. All included.' },
  buttons: { name: 'Buttons', headline: 'Buttons.', lede: 'Some are included; finer ones add to the price shown on each.' },
  lining: { name: 'Lining', headline: 'Lining and monogram.', lede: 'Some linings are included; others add to the price shown on each.' },
  measurements: { name: 'Measurements', headline: 'Your measurements.', lede: 'One at a time, each with a guide showing where the tape goes.' },
  summary: { name: 'Review', headline: 'Review and place your order.', lede: 'Check every detail, then choose how to pay. Your tailor confirms it all before any cloth is cut.' },
};

type ClothSort = 'featured' | 'low' | 'high';
type PayBy = 'cash' | 'card';
type Contact = { [K in keyof CashContact]: string };
const EMPTY_CONTACT: Contact = { name: '', phone: '', line1: '', line2: '', city: '', region: '', postalCode: '', country: 'US' };

const STOCK_LABEL: Record<StockKey, string> = { fabric: 'cloth', lining: 'lining', buttons: 'buttons', thread: 'buttonhole thread', monoThread: 'monogram thread' };

/**
 * The bespoke jacket studio: one step at a time beside the live jacket, with the bill always in view.
 * It ends in a real order: the server prices it again from the catalogue and stores it as placed.
 */
/** Choices too small to judge on the whole jacket, and the close-up that shows each one. */
const DETAIL: Partial<Record<keyof JacketDesign, Camera>> = {
  cuff: CLOSE_UPS.cuff, sleeveButtons: CLOSE_UPS.cuff, cuffStitch: CLOSE_UPS.cuff,
  buttons: CLOSE_UPS.buttons,
  monoFont: CLOSE_UPS.monogram, monoThread: CLOSE_UPS.monogram,
  piping: CLOSE_UPS.insideLeft,
};

@Component({
  selector: 'app-jacket-designer',
  imports: [RouterLink, JacketPreview, JacketStage, ClothLoupe, ClothSwatch, ConstructionDiagram, MeasureGuide],
  templateUrl: './jacket-designer.html',
  styleUrl: './jacket-designer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closeOverlays()' },
})
export class JacketDesigner {
  /** From ?fit=men|women. */
  readonly fit = input<string>();
  /** From ?step=review: where to open, used when coming back from signing in. */
  readonly startAt = input<string>(undefined, { alias: 'step' });
  /** From ?order=<id>: an order the customer placed and wants to change. */
  readonly orderId = input<string>(undefined, { alias: 'order' });

  protected readonly catalogue = inject(CatalogueService);
  protected readonly customer = inject(CustomerAuthService);
  private readonly orders = inject(OrderService);
  private readonly router = inject(Router);
  /** Development shows sample cloth when the shop has none; production never does. */
  private readonly allowSamples = isDevMode();

  protected readonly options = computed(() => toDesignOptions(this.catalogue.data(), this.allowSamples));
  protected readonly steps = computed<readonly Step[]>(() => buildSteps(this.options()));
  protected readonly stepIndex = signal(0);
  protected readonly step = computed(() => this.steps()[this.stepIndex()]);
  protected readonly visited = signal<ReadonlySet<string>>(new Set(['fabric']));
  protected readonly view = signal<View>('front');
  /** A close-up for the picture to move to after a small detail is changed; null shows the whole jacket. */
  protected readonly focus = signal<Camera | null>(null);
  protected readonly views: readonly { id: View; label: string }[] = [
    { id: 'front', label: 'Front' }, { id: 'side', label: 'Side' }, { id: 'back', label: 'Back' }, { id: 'inside', label: 'Inside' },
  ];
  protected readonly design = signal<JacketDesign>(loadDesign());
  protected readonly measure = signal<MeasureDraft>(loadMeasure());
  /** The shop's own measurement guide for a jacket; the built-in one until it loads. */
  protected readonly measureDefs = computed<readonly MeasureDef[]>(() => {
    const live = toMeasureDefs(this.catalogue.data()?.measurements, 'JACKET');
    return live.length ? live : JACKET_MEASURES;
  });
  protected readonly measureIndex = signal(0);
  protected readonly activeMeasure = computed(() => this.measureDefs()[Math.min(this.measureIndex(), this.measureDefs().length - 1)]);
  protected readonly measuresDone = computed(() => {
    const m = this.measure();
    return m.mode === 'fitting' || this.measureDefs().every((d) => {
      const text = m.entered[d.code];
      return (text ?? '').trim() ? measureError(d, text, m.unit) === null : !d.required;
    });
  });
  protected readonly brandId = signal('');
  protected readonly clothSort = signal<ClothSort>('featured');
  protected readonly compareOpen = signal(false);
  protected readonly billOpen = signal(false);
  protected readonly note = signal('');
  /** Which ways of paying the shop offers; cash only until the server has answered. */
  protected readonly payOptions = signal<{ card: boolean; cash: boolean }>({ card: false, cash: true });
  protected readonly payBy = signal<PayBy>('cash');
  /** Delivery details, asked for here only when paying with cash (card payers give them on the payment page). */
  protected readonly contact = signal<Contact>({ ...EMPTY_CONTACT });
  /** An order already with the tailor (cash, not yet confirmed) is saved again without another checkout. */
  protected readonly alreadyPlaced = computed(() => this.editing()?.status === 'SUBMITTED');
  protected readonly placing = signal(false);
  protected readonly placeError = signal('');
  /** The order being changed, when the studio was opened from one. */
  protected readonly editing = signal<Order | null>(null);
  protected readonly stepText = STEP_TEXT;
  /** Bumped on every change, to replay the preview's change animation. */
  protected readonly changeKey = signal(0);
  protected readonly constructions = CONSTRUCTIONS;

  protected readonly cloth = computed(() => this.find('fabric'));
  protected readonly lining = computed(() => this.find('lining'));
  protected readonly button = computed(() => this.find('buttons'));

  /** Charge and cloth usage for the chosen construction; prices on choices are worked out from it. */
  protected readonly rule = computed(() => makingRule(this.design(), this.options()));

  protected readonly bookCloths = computed(() => {
    const brand = this.brandId();
    const sort = this.clothSort();
    const list = this.options().fabrics.filter((f) => !brand || f.brandId === brand);
    if (sort === 'featured') {
      return list;
    }
    const price = (p: number | undefined) => p ?? Number.POSITIVE_INFINITY;
    return [...list].sort((a, b) => (sort === 'low' ? 1 : -1) * (price(a.pricePerMetre) - price(b.pricePerMetre)));
  });

  protected readonly quote = computed(() => priceJacket(this.design(), this.options()));
  protected readonly priceText = computed(() => {
    const q = this.quote();
    return q.total === null ? null : usd(q.total);
  });

  /** Saved choices that are no longer in the collection. Never swapped silently: the customer chooses again. */
  protected readonly unavailable = computed(() => {
    const o = this.options();
    if (o.source === 'empty' || this.catalogue.loading()) {
      return [];
    }
    const d = this.design();
    const lists: Record<StockKey, readonly Choice[]> = { fabric: o.fabrics, lining: o.linings, buttons: o.buttons, thread: o.threads, monoThread: o.monoThreads };
    return STOCK_KEYS.filter((k) => d[k] && !(k === 'monoThread' && !d.monogram) && !lists[k].some((c) => c.id === d[k]))
      .map((k) => ({ key: k, label: STOCK_LABEL[k], step: k === 'fabric' ? 'fabric' : k === 'lining' || k === 'monoThread' ? 'lining' : 'buttons' }));
  });

  protected readonly constructionPrices = computed(() => {
    const d = this.design();
    const o = this.options();
    const current = this.quote().total;
    return Object.fromEntries(
      CONSTRUCTIONS.map((c) => {
        const total = priceJacket({ ...d, construction: c.id }, o).total;
        const delta = total !== null && current !== null && c.id !== d.construction ? total - current : null;
        return [c.id, { total, delta }];
      }),
    ) as Record<string, { total: number | null; delta: number | null }>;
  });

  protected readonly summary = computed(() => {
    const d = this.design();
    const label = (key: keyof JacketDesign) => {
      for (const s of this.steps()) {
        const g = s.groups.find((x) => x.key === key);
        const c = g?.choices.find((x) => x.id === d[key]);
        if (c) return c.label;
      }
      return '';
    };
    const cloth = this.cloth();
    const lining = this.lining();
    const button = this.button();
    const m = this.measure();
    const rows: { label: string; value: string; step: string }[] = [
      { label: 'Cloth', value: cloth ? `${cloth.label}${cloth.brand ? ', ' + cloth.brand : ''}` : 'Not available', step: 'fabric' },
      { label: 'Cut', value: `${label('house')}, ${label('length').toLowerCase()} length`, step: 'style' },
      { label: 'Fastening', value: label('closure'), step: 'style' },
      { label: 'Construction', value: label('construction'), step: 'structure' },
      { label: 'Lapel', value: `${label('lapel')}, ${label('lapelWidth').toLowerCase()}${d.lapel === 'shawl' ? '' : ', ' + label('gorge').toLowerCase() + ' gorge'}${d.lapelStitch === 'yes' ? ', hand stitched edge' : ''}`, step: 'lapels' },
      { label: 'Pockets', value: [label('pocket'), d.pocket === 'patch' ? '' : label('pocketSlant').toLowerCase(), d.ticket === 'yes' ? 'ticket pocket' : '', `${label('breast').toLowerCase()} breast pocket`, d.pocketStitch === 'yes' ? 'hand stitched' : ''].filter(Boolean).join(', '), step: 'pockets' },
      { label: 'Sleeves', value: `${label('cuff')}, ${label('sleeveButtons').toLowerCase()} buttons${d.cuffStitch === 'yes' ? ', contrast buttonholes' : ''}`, step: 'sleeves' },
      { label: 'Vents', value: label('vents'), step: 'sleeves' },
      { label: 'Buttons', value: button ? button.label : 'Not available', step: 'buttons' },
      { label: 'Buttonholes', value: label('thread'), step: 'buttons' },
      { label: 'Lining', value: lining ? lining.label : 'Not available', step: 'lining' },
      { label: 'Monogram', value: d.monogram ? `${d.monogram} (${label('monoFont').toLowerCase()}, ${(label('monoThread') || 'gold thread').toLowerCase()})` : 'None', step: 'lining' },
      { label: 'Measurements', value: m.mode === 'fitting' ? 'Taken at a fitting' : this.measureText() || 'Not added yet', step: 'measurements' },
    ];
    if (this.fit()) {
      rows.unshift({ label: 'Cut for', value: this.fit() === 'women' ? 'Her' : 'Him', step: 'style' });
    }
    return rows;
  });

  protected readonly canSend = computed(() => this.unavailable().length === 0 && this.options().source !== 'empty');
  /** An order can be placed once the shop's prices give a total. Until then the customer asks for a quote. */
  protected readonly canOrder = computed(() => this.canSend() && this.options().source === 'live' && this.quote().total !== null);

  protected readonly whatsappUrl = computed(() => {
    const q = this.quote();
    const lines = this.summary().map((r) => `${r.label}: ${r.value}`);
    const price = q.total === null ? 'Price: to be confirmed by the tailor' : `Price shown: ${usd(q.total)} (${q.lines.map((l) => `${l.label} ${usd(l.amount)}`).join('; ')})`;
    const ref = `Ref: cloth ${this.design().fabric}, lining ${this.design().lining}, buttons ${this.design().buttons}`;
    const text = ['Hello MDs Bespoke Tailor, I designed this jacket on your website:', ...lines, price, ref].join('\n');
    return `https://wa.me/${SITE_INFO.whatsappNumber}?text=${encodeURIComponent(text)}`;
  });

  protected readonly previewLabel = computed(() => {
    const row = (l: string) => this.summary().find((r) => r.label === l)?.value ?? '';
    return `Jacket, ${this.view()} view: ${row('Cloth')}; ${row('Fastening')}; ${row('Lapel')} lapel; ${row('Pockets')}`;
  });

  constructor() {
    void this.catalogue.load();
    void this.customer.restore();

    this.orders.checkoutOptions().then((o) => {
      this.payOptions.set(o);
      this.payBy.set(o.card && !o.cash ? 'card' : this.payBy());
    }).catch(() => undefined);

    // The account's name and phone start the delivery details, without overwriting anything already typed.
    effect(() => {
      const p = this.customer.profile();
      untracked(() => {
        if (p) {
          this.contact.update((c) => ({ ...c, name: c.name || (p.fullName ?? ''), phone: c.phone || (p.phone ?? '') }));
        }
      });
    });

    // ?step=... opens the studio on that step (used after signing in from the review).
    effect(() => {
      const wanted = this.startAt();
      const steps = untracked(() => this.steps());
      const index = steps.findIndex((s) => s.id === wanted || (wanted === 'review' && s.id === 'summary'));
      if (index >= 0) {
        untracked(() => this.goTo(index));
      }
    });

    // ?order=... loads a placed order so the customer can change it.
    effect(() => {
      const id = this.orderId();
      if (id && UUID.test(id)) {
        untracked(() => void this.loadOrder(id));
      }
    });

    // A design with nothing chosen yet starts on the first item of each collection.
    // A chosen item that has gone is left as it is and flagged; it is never replaced.
    effect(() => {
      const o = this.options();
      untracked(() => {
        const d = this.design();
        const next = { ...d };
        if (!d.fabric && o.fabrics[0]) next.fabric = o.fabrics[0].id;
        if (!d.lining && o.linings[0]) next.lining = o.linings[0].id;
        if (!d.buttons && o.buttons[0]) next.buttons = o.buttons[0].id;
        if (!d.monoThread && o.monoThreads[0]) next.monoThread = o.monoThreads[0].id;
        if (STOCK_KEYS.some((k) => next[k] !== d[k])) {
          this.design.set(next);
        }
        if (this.brandId() && !o.brands.some((b) => b.id === this.brandId())) {
          this.brandId.set('');
        }
      });
    });
  }

  protected find<K extends 'fabric' | 'lining' | 'buttons'>(key: K) {
    const o = this.options();
    const id = this.design()[key];
    const list = key === 'fabric' ? o.fabrics : key === 'lining' ? o.linings : o.buttons;
    return (list as readonly Choice[]).find((c) => c.id === id) as
      (K extends 'fabric' ? (typeof o.fabrics)[number] : K extends 'lining' ? (typeof o.linings)[number] : (typeof o.buttons)[number]) | undefined;
  }

  /** The design as it would look with one choice changed: drawn in the option pictures. */
  protected withChoice(key: keyof JacketDesign, id: string): JacketDesign {
    return normalise({ ...this.design(), [key]: id });
  }

  protected blocked(key: keyof JacketDesign, id: string): string | null {
    return blockedReason(this.design(), key, id);
  }

  protected notes(key: keyof JacketDesign): string[] {
    return groupNotes(this.design(), key);
  }

  protected selectedHint(group: Group): string | undefined {
    const c = group.choices.find((x) => x.id === this.design()[group.key]);
    return c?.meta ?? c?.hint;
  }

  protected choose(group: Group, id: string): void {
    if (this.blocked(group.key, id)) {
      return;
    }
    this.set(group.key, id, group.view ?? group.picture?.view);
  }

  /** Lettering choices are written in their own typeface, so the customer sees each before choosing. */
  protected fontOf(group: Group, choice: Choice): string | null {
    return group.key === 'monoFont' ? ((choice as MonoFont).family ?? null) : null;
  }

  protected italicOf(group: Group, choice: Choice): string | null {
    return group.key === 'monoFont' && (choice as MonoFont).italic ? 'italic' : null;
  }

  /** The view buttons under the picture: show that side of the whole jacket. */
  protected show(view: View): void {
    this.focus.set(null);
    this.view.set(view);
  }

  protected set(key: keyof JacketDesign, id: string, view?: View): void {
    this.design.update((d) => normalise({ ...d, [key]: id }));
    if (view) {
      this.view.set(view);
    }
    // Small details are shown close up, so the change is easy to see.
    this.focus.set(DETAIL[key] ?? null);
    this.changeKey.update((k) => k + 1);
    this.persist();
  }

  /** The current choice for a step, shown beside its heading. */
  protected stepValue(id: string): string {
    if (id === 'measurements') {
      return this.measure().mode === 'fitting' ? 'At a fitting' : 'My own';
    }
    if (id === 'summary') {
      return '';
    }
    return this.summary().find((r) => r.step === id)?.value.split(',')[0] ?? '';
  }

  /** Flips an on/off choice such as decorative stitching. */
  protected toggle(group: Group): void {
    this.set(group.key, this.design()[group.key] === 'yes' ? 'no' : 'yes', group.view);
  }

  protected setMonogram(value: string): void {
    this.design.update((d) => ({ ...d, monogram: sanitiseMonogram(value) }));
    this.view.set('inside');
    this.focus.set(CLOSE_UPS.monogram);
    this.changeKey.update((k) => k + 1);
    this.persist();
  }

  protected setMeasureMode(mode: MeasureDraft['mode']): void {
    this.measure.update((m) => ({ ...m, mode }));
    this.persistMeasure();
  }

  /** Switching unit converts what has been typed, so nothing needs entering twice. */
  protected setUnit(unit: Unit): void {
    this.measure.update((m) => {
      if (m.unit === unit) {
        return m;
      }
      const entered: Record<string, string> = {};
      for (const [code, text] of Object.entries(m.entered)) {
        const cm = toCm(text, m.unit);
        entered[code] = cm === null ? text : fromCm(cm, unit);
      }
      return { ...m, unit, entered };
    });
    this.persistMeasure();
  }

  protected setMeasure(code: string, raw: string): void {
    this.measure.update((m) => ({ ...m, entered: { ...m.entered, [code]: raw.slice(0, 8) } }));
    this.persistMeasure();
  }

  protected measureError(def: MeasureDef): string | null {
    return measureError(def, this.measure().entered[def.code], this.measure().unit);
  }

  /** True once a usable value has been typed for this measurement. */
  protected measured(def: MeasureDef): boolean {
    const m = this.measure();
    return toCm(m.entered[def.code], m.unit) !== null && measureError(def, m.entered[def.code], m.unit) === null;
  }

  protected measureText(): string {
    const m = this.measure();
    return this.measureDefs().filter((d) => this.measured(d)).map((d) => `${d.name} ${m.entered[d.code].trim()} ${m.unit}`).join(', ');
  }

  protected goMeasure(index: number): void {
    this.measureIndex.set(Math.max(0, Math.min(this.measureDefs().length - 1, index)));
  }

  protected goTo(index: number): void {
    const steps = this.steps();
    const i = Math.max(0, Math.min(steps.length - 1, index));
    const moved = i !== this.stepIndex();
    this.stepIndex.set(i);
    this.view.set(steps[i].view);
    this.focus.set(null);
    this.visited.update((v) => new Set([...v, steps[i].id]));
    this.billOpen.set(false);
    if (moved) {
      // Each step starts at its heading, like turning a page.
      globalThis.scrollTo?.({ top: 0 });
    }
  }

  /** Continue: within the measurements it walks through them one by one before moving on. */
  protected next(): void {
    if (this.step().id === 'measurements' && this.measure().mode === 'own' && this.measureIndex() < this.measureDefs().length - 1) {
      this.goMeasure(this.measureIndex() + 1);
      return;
    }
    this.goTo(this.stepIndex() + 1);
  }

  protected back(): void {
    if (this.step().id === 'measurements' && this.measure().mode === 'own' && this.measureIndex() > 0) {
      this.goMeasure(this.measureIndex() - 1);
      return;
    }
    this.goTo(this.stepIndex() - 1);
  }

  protected closeOverlays(): void {
    this.compareOpen.set(false);
    this.billOpen.set(false);
  }

  // ---------- prices shown on the choices ----------

  /** "Included" for anything the shop does not charge for, otherwise "+ $25". */
  protected extra(amount: number | undefined): string {
    return amount === undefined ? '' : amount > 0 ? `+ ${usd(amount)}` : 'Included';
  }

  /** What one cloth costs for this jacket, at the cloth usage of the chosen construction. */
  protected clothCost(pricePerMetre: number | undefined): number | undefined {
    const rule = this.rule();
    return pricePerMetre === undefined || !rule ? undefined : lengthCost(pricePerMetre, rule.clothMetres);
  }

  protected liningCost(pricePerMetre: number | undefined): number | undefined {
    const rule = this.rule();
    return pricePerMetre === undefined || !rule ? undefined : lengthCost(pricePerMetre, rule.liningMetres);
  }

  protected amount(value: number): string {
    return value > 0 ? usd(value) : 'Included';
  }

  // ---------- placing the order ----------

  protected setContact(key: keyof Contact, value: string): void {
    this.contact.update((c) => ({ ...c, [key]: value }));
  }

  /** The first thing still needed before the order can be placed, in words for the customer. */
  protected readonly blocker = computed<string | null>(() => {
    if (!this.measuresDone()) {
      return 'Add your measurements, or choose to be measured at a fitting.';
    }
    if (this.alreadyPlaced() || this.payBy() === 'card') {
      return null;
    }
    const c = this.contact();
    if (c.name.trim().length < 2) {
      return 'Add your full name.';
    }
    if (!/^[+0-9 ()-]{6,32}$/.test(c.phone.trim())) {
      return 'Add a phone number your tailor can reach you on.';
    }
    if (!c.line1.trim() || !c.city.trim() || !c.region.trim()) {
      return 'Add your delivery address.';
    }
    if (!/^[A-Za-z0-9 -]{3,16}$/.test(c.postalCode.trim())) {
      return 'Add your ZIP code.';
    }
    return null;
  });

  protected signInUrl(): string {
    return '/design/jacket?step=review';
  }

  protected async placeOrder(): Promise<void> {
    const total = this.quote().total;
    if (this.placing() || !this.canOrder() || total === null) {
      return;
    }
    const blocker = this.blocker();
    if (blocker) {
      this.placeError.set(blocker);
      return;
    }
    this.placing.set(true);
    this.placeError.set('');
    try {
      // 1. Save the order (the server prices it again). 2. Finish checkout: cash on delivery, or Stripe's payment page.
      const body = this.orderRequest(total);
      const existing = this.editing();
      const order = existing ? await this.orders.change(existing.id, body) : await this.orders.place(body);
      this.clearDraft();
      this.editing.set(order);
      if (order.status === 'SUBMITTED') {
        // Already with the tailor: the changes are saved and there is nothing more to do.
        await this.router.navigate(['/account/orders', order.id], { queryParams: { placed: 'changed' } });
        return;
      }
      if (this.payBy() === 'cash') {
        const c = this.contact();
        await this.orders.placeWithCash(order.id, {
          name: c.name.trim(), phone: c.phone.trim(), line1: c.line1.trim(), line2: c.line2.trim() || null,
          city: c.city.trim(), region: c.region.trim(), postalCode: c.postalCode.trim(), country: c.country,
        });
        void this.customer.restore();
        await this.router.navigate(['/account/orders', order.id], { queryParams: { placed: 'cash' } });
        return;
      }
      try {
        const { url } = await this.orders.checkout(order.id);
        if (goToPayment(url)) {
          return;
        }
      } catch {
        // The order is saved; its page explains and offers "Pay now".
      }
      await this.router.navigate(['/account/orders', order.id], { queryParams: { payment: 'unavailable' } });
    } catch (e) {
      const p = e as Partial<ApiProblem> | null;
      if (p?.status === 401) {
        this.customer.expire();
        this.placeError.set('Please sign in again to continue to payment.');
      } else if (p?.status === 409 || p?.status === 422) {
        // Stock or prices changed while the customer was designing: show the latest before they decide.
        void this.catalogue.load();
        this.placeError.set(p.detail ?? 'Something changed while you were designing. Please review and try again.');
      } else if (p?.errors) {
        this.placeError.set(Object.values(p.errors)[0] ?? 'Please check your details and try again.');
      } else {
        this.placeError.set(p?.detail ?? 'We could not place your order just now. Nothing has been lost. Please try again.');
      }
    } finally {
      this.placing.set(false);
    }
  }

  /** The design as the server wants it: stock by id, style choices by key, measurements in centimetres. */
  private orderRequest(expectedTotal: number): OrderRequest {
    const d = this.design();
    const m = this.measure();
    const stock = new Set<string>([...STOCK_KEYS, 'construction']);
    // "Lapels: Shape" rather than a bare "Shape": the order is read without the studio beside it.
    const options = this.steps().flatMap((s) => s.groups.map((g) => ({ g, name: s.title === g.title ? g.title : `${s.title}: ${g.title}` })))
      .filter(({ g }) => !stock.has(g.key) && (g.key !== 'monoFont' || !!d.monogram))
      .map(({ g, name }) => ({ key: g.key as string, name, value: d[g.key], label: g.choices.find((x) => x.id === d[g.key])?.label ?? d[g.key] }));
    const id = (value: string) => (UUID.test(value) ? value : null);
    return {
      garment: 'JACKET',
      construction: CONSTRUCTION_CODE[d.construction] ?? 'HALF_CANVAS',
      fabricId: d.fabric,
      liningId: id(d.lining),
      buttonId: id(d.buttons),
      buttonholeThreadId: id(d.thread),
      monogramThreadId: d.monogram ? id(d.monoThread) : null,
      monogram: d.monogram.trim(),
      options,
      measurementMode: m.mode === 'own' ? 'OWN' : 'FITTING',
      measurementUnit: m.unit === 'in' ? 'IN' : 'CM',
      measurements: m.mode === 'own'
        ? this.measureDefs().filter((def) => this.measured(def)).map((def) => ({ code: def.code, valueCm: toCm(m.entered[def.code], m.unit) as number }))
        : [],
      note: this.note().trim(),
      expectedTotal,
    };
  }

  /** Opens a placed order in the studio: its choices, measurements and delivery details. */
  private async loadOrder(id: string): Promise<void> {
    try {
      const order = await this.orders.get(id);
      const item = order.items[0];
      if (!order.editable || !item) {
        await this.router.navigate(['/account/orders', id]);
        return;
      }
      this.design.set(designFromOrder(item));
      const unit: Unit = item.measurementUnit === 'CM' ? 'cm' : 'in';
      this.measure.set({
        mode: item.measurementMode === 'OWN' ? 'own' : 'fitting', unit,
        entered: Object.fromEntries(item.measurements.map((x) => [x.code, fromCm(x.valueCm, unit)])),
      });
      this.note.set(order.note ?? '');
      const c = order.contact;
      this.contact.update((x) => ({
        name: c.name || x.name, phone: c.phone ?? x.phone, line1: c.line1 ?? '', line2: c.line2 ?? '', city: c.city ?? '',
        region: c.region ?? '', postalCode: c.postalCode ?? '', country: c.country ?? 'US',
      }));
      this.editing.set(order);
    } catch {
      this.placeError.set('We could not open that order. Please try again from your account.');
    }
  }

  private clearDraft(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(MEASURE_KEY);
    } catch {
      // Nothing was stored.
    }
  }

  protected goToStep(id: string): void {
    this.goTo(this.steps().findIndex((s) => s.id === id));
  }

  protected retry(): void {
    void this.catalogue.load();
  }

  protected reset(): void {
    const o = this.options();
    this.design.set({ ...DEFAULT_DESIGN, fabric: o.fabrics[0]?.id ?? '', lining: o.linings[0]?.id ?? '', buttons: o.buttons[0]?.id ?? '', monoThread: o.monoThreads[0]?.id ?? '' });
    this.persist();
    this.goTo(0);
  }

  protected usd(value: number): string {
    return usd(value);
  }

  protected abs(value: number): number {
    return Math.abs(value);
  }

  private persist(): boolean {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.design()));
      return true;
    } catch {
      // Storage unavailable (private mode): the design simply isn't remembered.
      return false;
    }
  }

  private persistMeasure(): void {
    try {
      localStorage.setItem(MEASURE_KEY, JSON.stringify(this.measure()));
    } catch {
      // As above.
    }
  }
}

function loadDesign(): JacketDesign {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (stored && typeof stored === 'object') {
      return sanitise(stored as Record<string, unknown>);
    }
  } catch {
    // Ignore unreadable drafts.
  }
  return normalise({ ...DEFAULT_DESIGN });
}

function loadMeasure(): MeasureDraft {
  const m: MeasureDraft = { mode: 'fitting', unit: 'in', entered: {} };
  try {
    const stored = JSON.parse(localStorage.getItem(MEASURE_KEY) ?? 'null') as Partial<MeasureDraft> | null;
    if (stored && (stored.mode === 'own' || stored.mode === 'fitting')) {
      m.mode = stored.mode;
    }
    if (stored && (stored.unit === 'in' || stored.unit === 'cm')) {
      m.unit = stored.unit;
    }
    for (const [code, text] of Object.entries(stored?.entered ?? {})) {
      if (/^[a-z][a-z0-9_]{0,39}$/.test(code) && typeof text === 'string') {
        m.entered[code] = text.slice(0, 8);
      }
    }
  } catch {
    // Ignore unreadable drafts.
  }
  return m;
}
