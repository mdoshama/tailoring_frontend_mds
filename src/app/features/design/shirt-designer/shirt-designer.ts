import { MEASURE_VIDEO_URL } from '../../../core/config/measure-guide';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, isDevMode, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CatalogueService } from '../../../core/api/catalogue.service';
import { Order, OrderRequest, OrderService } from '../../../core/api/order.service';
import { CustomerAuthService } from '../../../core/auth/customer-auth.service';
import { usd } from '../../../core/config/money';
import { ApiProblem } from '../../../core/http/api';
import { Choice, HEX_COLOUR, MonoFont, cleanColour, threadName } from '../jacket-designer/jacket-options';
import { Camera, JacketRenderer } from '../jacket-designer/render/jacket-renderer';
import { MeasureGuide } from '../measure/measure-guide';
import { BodySize } from '../measure/body-size';
import { clothAllowance, sameAllowance, sized } from '../measure/cloth-allowance';
import { MeasureDef, MeasureDraft, SHIRT_MEASURES, Unit, fromCm, measureError, toCm, toMeasureDefs, bodyDone, bodyFields, bodyOf, convertEntered, enteredFromOrder, nothingWrong } from '../measure/measurements';
import { MeasurementProfileService, fillFromProfile } from '../measure/measurement-profile';
import { ClothShop } from '../stage/cloth-shop';
import { SpinChoice, SpinPiece, SpinView } from '../stage/spin-view';
import { WEARER_LABEL, Wearer, WearerGate, WearerService } from '../stage/wearer';

import { GarmentStage } from '../stage/garment-stage';
import { toShirtOptions } from './shirt-catalogue';
import {
  DEFAULT_SHIRT, MAX_QUANTITY, SHIRT_CLOSE_UPS, SHIRT_MONOGRAM_MAX, SHIRT_STOCK_KEYS, ShirtDesign, ShirtGroup, ShirtStep, ShirtStockKey, ShirtView,
  buildShirtSteps, shirtCount,
} from './shirt-options';
import { sanitiseShirt, sanitiseShirtMonogram, shirtFromOrder } from './shirt-order';
import { priceOneShirt, priceShirt } from './shirt-pricing';
import { ShirtPreview } from './shirt-preview';
import { normaliseShirt, shirtBlockedReason, shirtGroupNotes } from './shirt-rules';
import { shirtSceneOf } from './shirt-scene';
import { CheckoutTodo, checkoutTodos } from '../stage/checkout-todo';

const STORAGE_KEY = 'mds.shirt-design.v1';
const MEASURE_KEY = 'mds.shirt-measure.v1';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** How each step introduces itself. */
const STEP_TEXT: Record<string, { name: string; headline: string; lede: string }> = {
  fabric: { name: 'Cloth', headline: 'Choose your shirting.', lede: 'Everything starts here. Each price is the cloth for one shirt.' },
  fit: { name: 'Fit', headline: 'Choose the fit.', lede: 'How close the shirt sits. Your measurements do the rest. All included.' },
  collar: { name: 'Collar', headline: 'The collar.', lede: 'It frames your face, so it matters most. All included.' },
  cuffs: { name: 'Sleeves', headline: 'Sleeves and cuffs.', lede: 'Button cuffs for every day, French cuffs for links. All included.' },
  front: { name: 'Front', headline: 'The front.', lede: 'The fewer details, the dressier the shirt. All included.' },
  back: { name: 'Back', headline: 'Back and hem.', lede: 'Pleats give room to move; darts give a closer fit. All included.' },
  buttons: { name: 'Buttons', headline: 'Buttons.', lede: 'Some are included; finer ones add to the price shown on each. Buttonhole thread in any colour is included.' },
  monogram: { name: 'Monogram', headline: 'Your monogram.', lede: 'Your initials, embroidered where you choose. Included.' },
  measurements: { name: 'Measurements', headline: 'Your measurements.', lede: 'One at a time, each with a guide showing where the tape goes.' },
  summary: { name: 'Review', headline: 'Review and place your order.', lede: 'Check every detail, then choose how to pay. Your tailor confirms it all before any cloth is cut.' },
};

const STOCK_LABEL: Record<ShirtStockKey, string> = { fabric: 'cloth', buttons: 'buttons' };
/** Choices the server reads from their own fields of the order, not from the list of style choices. */
const OWN_FIELDS: ReadonlySet<string> = new Set([...SHIRT_STOCK_KEYS, 'thread', 'monoThread', 'quantity']);

/** Choices too small to judge on the whole shirt, and the close-up that shows each one. */
const DETAIL: Partial<Record<keyof ShirtDesign, Camera>> = {
  collar: SHIRT_CLOSE_UPS.collar, collarFeel: SHIRT_CLOSE_UPS.collar,
  cuff: SHIRT_CLOSE_UPS.cuff,
  front: SHIRT_CLOSE_UPS.front, buttons: SHIRT_CLOSE_UPS.front, thread: SHIRT_CLOSE_UPS.front,
  pocket: SHIRT_CLOSE_UPS.chest, contrast: SHIRT_CLOSE_UPS.collar,
};

/**
 * The bespoke shirt studio: one step at a time beside the live shirt, with the bill always in view.
 * It ends in a real order: the server prices it again from the catalogue and stores it as placed.
 */
@Component({
  selector: 'app-shirt-designer',
  imports: [RouterLink, GarmentStage, ClothShop, MeasureGuide, BodySize, ShirtPreview, SpinView, WearerGate, CheckoutTodo],
  templateUrl: './shirt-designer.html',
  styleUrls: ['../jacket-designer/jacket-designer.scss', './shirt-designer.scss', '../stage/studio-extras.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'billOpen.set(false)' },
})
export class ShirtDesigner {
  /** From ?step=review: where to open, used when coming back from signing in. */
  readonly startAt = input<string>(undefined, { alias: 'step' });
  /** ?cloth=...: opened from a cloth's page, so the design starts in that cloth. */
  readonly clothId = input<string>(undefined, { alias: 'cloth' });
  private clothTaken = false;
  /** From ?order=<id>: an order the customer placed and wants to change. */
  readonly orderId = input<string>(undefined, { alias: 'order' });
  /** ?item=: which garment of that order to open; its first when left out. */
  readonly itemId = input<string>(undefined, { alias: 'item' });

  protected readonly catalogue = inject(CatalogueService);
  protected readonly customer = inject(CustomerAuthService);
  private readonly savedMeasures = inject(MeasurementProfileService);
  private savedTried = false;
  /** True when the measurement step was filled in from the customer's saved profile. */
  protected readonly usedSaved = signal(false);
  private readonly orders = inject(OrderService);
  private readonly router = inject(Router);
  /** Development shows sample shirtings when the shop has none; production never does. */
  private readonly allowSamples = isDevMode();

  /** The shop's stock and prices as they are for a regular size. */
  private readonly liveOptions = computed(() => toShirtOptions(this.catalogue.data(), this.allowSamples));
  /**
   * Extra cloth this customer's size takes, from their height, weight and measurements. It only changes when the
   * figure does, so typing a measurement does not redraw the studio.
   */
  protected readonly allowance = computed(() => clothAllowance('SHIRT', bodyOf(this.measure(), this.measureDefs())), { equal: sameAllowance });
  /** What the studio offers and prices: the shop's stock, with the cloth this customer's size takes. */
  protected readonly options = computed(() => {
    const o = this.liveOptions();
    return { ...o, making: o.making ? sized(o.making, this.allowance()) : null };
  });
  protected readonly steps = computed<readonly ShirtStep[]>(() => buildShirtSteps(this.options()));
  protected readonly stepIndex = signal(0);
  protected readonly step = computed(() => this.steps()[this.stepIndex()]);
  protected readonly visited = signal<ReadonlySet<string>>(new Set(['fabric']));
  protected readonly view = signal<ShirtView>('front');
  /** A close-up for the picture to move to after a small detail is changed; null shows the whole shirt. */
  protected readonly focus = signal<Camera | null>(null);
  protected readonly views: readonly { id: ShirtView; label: string }[] = [{ id: 'front', label: 'Front' }, { id: 'side', label: 'Side' }, { id: 'back', label: 'Back' }];
  protected readonly design = signal<ShirtDesign>(loadDesign());
  protected readonly scene = computed(() => shirtSceneOf(this.design(), this.options(), this.view()));
  protected readonly webgl = JacketRenderer.supported();
  protected readonly maxMonogram = SHIRT_MONOGRAM_MAX;
  protected readonly maxQuantity = MAX_QUANTITY;

  protected readonly measure = signal<MeasureDraft>(loadMeasure());
  /** The shop's own measurement guide for a shirt; the built-in one until it loads. */
  protected readonly measureDefs = computed<readonly MeasureDef[]>(() => {
    const live = toMeasureDefs(this.catalogue.data()?.measurements, 'SHIRT');
    return live.length ? live : SHIRT_MEASURES;
  });
  protected readonly measureIndex = signal(0);
  /** The shop's video on measuring yourself; empty until there is one. */
  protected readonly videoUrl = MEASURE_VIDEO_URL;
  protected readonly activeMeasure = computed(() => this.measureDefs()[Math.min(this.measureIndex(), this.measureDefs().length - 1)]);
  protected readonly measuresDone = computed(() => {
    const m = this.measure();
    return bodyDone(m) && (this.measureDefs().every((d) => {
      const text = m.entered[d.code];
      return (text ?? '').trim() ? measureError(d, text, m.unit) === null : !d.required;
    }));
  });

  protected readonly billOpen = signal(false);
  protected readonly placing = signal(false);
  protected readonly placeError = signal('');
  /** The order being changed, when the studio was opened from one. */
  protected readonly editing = signal<Order | null>(null);
  /** Which garment of that order is being changed. */
  protected readonly editingItem = signal<string | null>(null);
  /** An order already with the tailor (cash, not yet confirmed) is saved again without another checkout. */
  protected readonly alreadyPlaced = computed(() => this.editing()?.status === 'SUBMITTED');
  protected readonly stepText = STEP_TEXT;

  protected readonly cloth = computed(() => this.options().fabrics.find((f) => f.id === this.design().fabric));
  protected readonly button = computed(() => this.options().buttons.find((b) => b.id === this.design().buttons));
  protected readonly count = computed(() => shirtCount(this.design()));


  protected readonly quote = computed(() => priceShirt(this.design(), this.options()));
  protected readonly priceText = computed(() => {
    const total = this.quote().total;
    return total === null ? null : usd(total);
  });
  protected readonly eachText = computed(() => {
    const each = priceOneShirt(this.design(), this.options());
    return each === null ? null : usd(each);
  });

  /** Saved choices that are no longer in the collection. Never swapped silently: the customer chooses again. */
  protected readonly unavailable = computed(() => {
    const o = this.options();
    if (o.source === 'empty' || this.catalogue.loading()) {
      return [];
    }
    const d = this.design();
    const lists: Record<ShirtStockKey, readonly Choice[]> = { fabric: o.fabrics, buttons: o.buttons };
    return SHIRT_STOCK_KEYS.filter((k) => d[k] && !lists[k].some((c) => c.id === d[k]))
      .map((k) => ({ key: k, label: STOCK_LABEL[k], step: k === 'fabric' ? 'fabric' : 'buttons' }));
  });

  protected readonly summary = computed(() => {
    const d = this.design();
    const label = (key: keyof ShirtDesign) => this.choiceLabel(key, d[key]);
    const cloth = this.cloth();
    const button = this.button();
    const m = this.measure();
    const long = d.sleeve === 'long';
    return [
      { label: 'Cloth', value: cloth ? `${cloth.label}${cloth.brand ? ', ' + cloth.brand : ''}` : this.design().fabric ? 'Not available' : 'Not chosen yet', step: 'fabric' },
      { label: 'Fit', value: label('fit'), step: 'fit' },
      { label: 'Collar', value: `${label('collar')}, ${label('collarFeel').toLowerCase()}${d.contrast === 'yes' ? ', in white' : ''}`, step: 'collar' },
      { label: 'Sleeves', value: long ? `Long, ${label('cuff').toLowerCase()} cuffs${d.contrast === 'yes' ? ' in white' : ''}` : 'Short', step: 'cuffs' },
      { label: 'Front', value: `${label('front')}, ${label('pocket').toLowerCase()}`, step: 'front' },
      { label: 'Back', value: `${label('back')}, ${label('hem').toLowerCase()}`, step: 'back' },
      { label: 'Buttons', value: button ? button.label : !this.options().buttons.length ? 'Chosen with your tailor' : d.buttons ? 'Not available' : 'Matched to your cloth', step: 'buttons' },
      { label: 'Buttonholes', value: threadName(d.thread), step: 'buttons' },
      { label: 'Monogram', value: d.monogram ? `${d.monogram} (${label('monoPlace').toLowerCase()}, ${label('monoFont').toLowerCase()}, ${threadName(d.monoThread).toLowerCase()} thread)` : 'None', step: 'monogram' },
      { label: 'Measurements', value: this.measuresDone() ? this.measureText() || 'Added' : 'Not added yet: needed before you order', step: 'measurements' },
    ];
  });

  protected readonly canSend = computed(() => this.unavailable().length === 0 && this.options().source !== 'empty' && this.stillToChoose().length === 0);
  /**
   * What must still be chosen before checkout: only the cloth. Lining and buttons are optional. Left alone, each
   * is matched to the cloth by the workshop (and drawn in its colour) at no extra charge, so it never stops an order.
   */
  protected readonly stillToChoose = computed(() => {
    const o = this.options();
    if (o.source === 'empty') {
      return [];
    }
    const d = this.design() as unknown as Record<string, string>;
    const stock: Record<string, readonly unknown[]> = { fabric: o.fabrics, lining: 'linings' in o ? (o as { linings: readonly unknown[] }).linings : [], buttons: o.buttons };
    const all: readonly [string, string, string][] = [['fabric','cloth','fabric']];
    return all.filter(([key]) => !d[key] && stock[key].length > 0).map(([key, label, step]) => ({ key, label, step }));
  });
  /** The price of what has been chosen, while lining or buttons are still to choose. */
  protected readonly soFar = computed(() => {
    const q = this.quote();
    const open = this.stillToChoose().filter((m) => m.key !== 'fabric').length;
    const onlyUnchosen = q.total === null && open > 0 && q.missing.length <= open && q.missing.every((m) => m === 'lining price' || m === 'button price');
    return onlyUnchosen ? usd(q.lines.reduce((sum, l) => sum + Math.round(l.amount * 100), 0) / 100) : null;
  });
  /**
   * The bill as it is read out, line by line. With no making price set for this garment the shop cannot say how
   * much cloth it takes, so the cloth is shown at its price per metre: the bill still follows every change of cloth.
   */
  protected readonly billLines = computed(() => {
    const lines = this.quote().lines.map((l) => ({ label: l.label, value: this.amount(l.amount) }));
    const cloth = this.cloth();
    if (!!this.options().making || !cloth) {
      return lines;
    }
    return [
      { label: `Cloth, ${cloth.label}`, value: cloth.pricePerMetre === undefined ? 'Confirmed by your tailor' : `${usd(cloth.pricePerMetre)} per metre` },
      ...lines,
      { label: 'Making', value: 'Confirmed by your tailor' },
    ];
  });
  /** The total, or how far the bill has got. */
  protected readonly billTotal = computed(() => this.priceText() ?? (this.soFar() ? `${this.soFar()} so far` : 'Confirmed by your tailor'));
  /** The one line that is always in view at the foot of the studio. */
  protected readonly barText = computed(() => {
    const total = this.priceText();
    if (total) {
      return total;
    }
    if (this.options().source === 'empty') {
      return '';
    }
    if (this.needsCloth()) {
      return 'Choose a cloth to see your price';
    }
    if (this.soFar()) {
      return `${this.soFar()} so far`;
    }
    const perMetre = this.cloth()?.pricePerMetre;
    return !(!!this.options().making) && perMetre !== undefined ? `Cloth ${usd(perMetre)} per metre` : 'Price confirmed by your tailor';
  });
  /** The collection is there to choose from, and no cloth has been chosen yet. */
  protected readonly needsCloth = computed(() => !this.design().fabric && this.options().source !== 'empty');
  /** An order can be placed once the shop's prices give a total. */
  protected readonly canOrder = computed(() => this.canSend() && this.options().source === 'live' && this.quote().total !== null);
  /** What stands between this design and checkout; the review shows it where the checkout buttons would be. */
  protected readonly todos = computed(() => checkoutTodos({
    loading: this.catalogue.loading(), failed: this.catalogue.failed(), source: this.options().source,
    stillToChoose: this.stillToChoose(), unavailable: this.unavailable(), missing: this.quote().missing,
  }));

  protected readonly previewLabel = computed(() => {
    const row = (l: string) => this.summary().find((r) => r.label === l)?.value ?? '';
    return `Shirt, ${this.view()} view: ${row('Cloth')}; ${row('Collar')} collar; ${row('Sleeves')}`;
  });

  constructor() {
    void this.catalogue.load();
    void this.customer.restore();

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

    // ?cloth=... puts that cloth on the garment once the collection has loaded, unless a garment in the bag is being changed.
    effect(() => {
      const id = this.clothId();
      const stocked = !!id && this.options().fabrics.some((f) => f.id === id);
      if (!stocked || this.clothTaken) {
        return;
      }
      this.clothTaken = true;
      untracked(() => {
        const order = this.orderId();
        if (!(order && UUID.test(order)) && this.design().fabric !== id) {
          this.set('fabric', id);
        }
      });
    });

    // A signed-in customer's saved measurements fill in the measurement step, once, unless measurements are already
    // typed there. A garment opened from the bag is filled only when it has none of its own (see loadOrder).
    effect(() => {
      if (this.customer.signedIn()) {
        untracked(() => void this.savedMeasures.load());
      }
    });
    effect(() => {
      const saved = this.savedMeasures.profile();
      const defs = this.measureDefs();
      this.editing();
      if (!saved || this.savedTried) {
        return;
      }
      this.savedTried = true;
      untracked(() => {
        const id = this.orderId();
        // While a garment from the bag is still loading, wait: its own measurements come first.
        if (id && UUID.test(id) && !this.editing()) {
          this.savedTried = false;
          return;
        }
        const filled = fillFromProfile(this.measure(), saved, defs);
        if (filled) {
          this.measure.set(filled);
          this.usedSaved.set(true);
          this.persistMeasure();
        }
      });
    });

  }

  private choiceLabel(key: keyof ShirtDesign, id: string): string {
    for (const s of this.steps()) {
      const c = s.groups.find((g) => g.key === key)?.choices.find((x) => x.id === id);
      if (c) return c.label;
    }
    return '';
  }

  /** Groups shown on a step: cuffs only for long sleeves, and the monogram's details only once there is one. */
  protected shown(group: ShirtGroup): boolean {
    const d = this.design();
    if (group.key === 'cuff') {
      return d.sleeve === 'long';
    }
    if (group.key === 'monoPlace' || group.key === 'monoThread' || group.key === 'monoFont') {
      return !!d.monogram;
    }
    return group.choices.length > 0;
  }

  protected blocked(key: keyof ShirtDesign, id: string): string | null {
    return shirtBlockedReason(this.design(), key, id);
  }

  protected notes(key: keyof ShirtDesign): string[] {
    return shirtGroupNotes(this.design(), key);
  }

  protected selectedHint(group: ShirtGroup): string | undefined {
    const c = group.choices.find((x) => x.id === this.design()[group.key]);
    return c?.meta ?? c?.hint;
  }

  /** The design as it would look with one choice changed: drawn in the option pictures. */
  protected withChoice(key: keyof ShirtDesign, id: string): ShirtDesign {
    return normaliseShirt({ ...this.design(), [key]: id });
  }

  protected choose(group: ShirtGroup, id: string): void {
    if (!this.blocked(group.key, id)) {
      this.set(group.key, id, group.view);
    }
  }

  /** True when the customer's thread is a colour of their own, not one of the quick picks. */
  protected isCustom(group: ShirtGroup): boolean {
    const value = this.design()[group.key];
    return HEX_COLOUR.test(value) && !group.choices.some((c) => c.id === value);
  }

  /** Where the colour picker opens: on the thread's present colour. */
  protected pickerValue(group: ShirtGroup): string {
    return cleanColour(this.design()[group.key]) ?? DEFAULT_SHIRT.monoThread;
  }

  /** Any colour the customer picks for a thread. */
  protected setColour(group: ShirtGroup, value: string): void {
    const colour = cleanColour(value);
    if (colour) {
      this.set(group.key, colour, group.view);
    }
  }

  /** Lettering choices are written in their own typeface, so the customer sees each before choosing. */
  protected fontOf(group: ShirtGroup, choice: Choice): string | null {
    return group.key === 'monoFont' ? ((choice as MonoFont).family ?? null) : null;
  }

  protected italicOf(group: ShirtGroup, choice: Choice): string | null {
    return group.key === 'monoFont' && (choice as MonoFont).italic ? 'italic' : null;
  }

  /** The view buttons under the picture: show that side of the whole shirt. */
  protected show(view: ShirtView): void {
    this.focus.set(null);
    this.view.set(view);
  }

  protected set(key: keyof ShirtDesign, id: string, view?: ShirtView): void {
    this.design.update((d) => normaliseShirt({ ...d, [key]: id }));
    this.view.set(view ?? (key === 'back' ? 'back' : 'front'));
    // Small details are shown close up, so the change is easy to see.
    this.focus.set(this.closeUp(key));
    this.persist();
  }

  /** The close-up that shows a choice; the monogram's depends on where it is sewn. */
  private closeUp(key: keyof ShirtDesign): Camera | null {
    if (key === 'monoPlace' || key === 'monoThread' || key === 'monoFont' || key === 'monogram') {
      const d = this.design();
      if (!d.monogram) {
        return null;
      }
      return d.monoPlace === 'cuff' && d.sleeve === 'long' ? SHIRT_CLOSE_UPS.cuff : d.monoPlace === 'waist' ? SHIRT_CLOSE_UPS.waist : SHIRT_CLOSE_UPS.chest;
    }
    return DETAIL[key] ?? null;
  }

  /** Flips an on/off choice such as the white collar and cuffs. */
  protected toggle(group: ShirtGroup): void {
    this.set(group.key, this.design()[group.key] === 'yes' ? 'no' : 'yes', group.view);
  }

  protected setMonogram(value: string): void {
    this.set('monogram', sanitiseShirtMonogram(value));
  }

  protected setQuantity(count: number): void {
    this.design.update((d) => ({ ...d, quantity: String(Math.min(MAX_QUANTITY, Math.max(1, Math.round(count) || 1))) }));
    this.persist();
  }

  /** The current choice for a step, shown beside its heading. */
  protected stepValue(id: string): string {
    return this.summary().find((r) => r.step === id)?.value.split(',')[0] ?? '';
  }

  // ---------- measurements ----------

  protected setMeasureMode(mode: MeasureDraft['mode']): void {
    this.measure.update((m) => ({ ...m, mode }));
    this.persistMeasure();
  }

  /** Switching unit converts what has been typed, so nothing needs entering twice. */
  protected setUnit(unit: Unit): void {
    this.measure.update((m) => (m.unit === unit ? m : { ...m, unit, entered: convertEntered(m, unit) }));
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

  // ---------- moving between steps ----------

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

  protected goToStep(id: string): void {
    this.goTo(this.steps().findIndex((s) => s.id === id));
  }

  protected retry(): void {
    void this.catalogue.load();
  }

  /**
   * The finished design, every piece side by side, turning to show front, side and back. Drawn when it is opened,
   * from the design as it stands then.
   */
  protected readonly canSpin = JacketRenderer.supported();
  protected readonly spin = signal<{ pieces: SpinPiece[]; photos: string[]; chosen: SpinChoice[] } | null>(null);
  protected openSpin(): void {
    const d = this.design(), o = this.options();
    const pieces: SpinPiece[] = [{ title: 'Shirt', front: shirtSceneOf(d, o, 'front'), side: shirtSceneOf(d, o, 'side'), back: shirtSceneOf(d, o, 'back') }];
    const photos = [o.fabrics.find((f) => f.id === d.fabric)?.photo, o.buttons.find((b) => b.id === d.buttons)?.photo, (o as { linings?: readonly { id: string; photo?: string }[] }).linings?.find((l) => l.id === (d as unknown as { lining?: string }).lining)?.photo]
      .filter((u): u is string => !!u);
    const chosen = this.summary().filter((r) => ['Cloth', 'Lining', 'Buttons'].includes(r.label)).map((r) => ({ label: r.label, value: r.value }));
    this.spin.set({ pieces, photos, chosen });
  }

  /** Who the garment is for: asked before anything else, and again after "Start again". */
  protected readonly who = inject(WearerService);
  protected readonly wearerLabel = WEARER_LABEL;
  protected readonly askWearer = signal(false);
  protected chooseWearer(wearer: Wearer): void {
    this.who.choose(wearer);
    this.askWearer.set(false);
  }

  /** "Start again" asks once before it clears anything. */
  protected readonly askRestart = signal(false);

  /** Clears every choice and goes back to the first step. Measurements are kept: the customer's body has not changed. */
  protected restart(): void {
    this.askRestart.set(false);
    this.who.clear();
    this.reset();
    this.visited.set(new Set(['fabric']));
    window.scrollTo({ top: 0 });
  }

  protected reset(): void {
    const o = this.options();
    this.design.set({ ...DEFAULT_SHIRT, fabric: '', buttons: '' });
    this.persist();
    this.goTo(0);
  }

  // ---------- prices shown on the choices ----------

  /** "Included" for anything the shop does not charge for, otherwise "+ $25". */
  protected extra(amount: number | undefined): string {
    return amount === undefined ? '' : amount > 0 ? `+ ${usd(amount)}` : 'Included';
  }

  /** What one cloth costs for one shirt, at the cloth a shirt takes. */
  protected amount(value: number): string {
    return value > 0 ? usd(value) : 'Included';
  }

  protected usd(value: number): string {
    return usd(value);
  }

  // ---------- placing the order ----------

  /** The first thing still needed before the order can be placed, in words for the customer. */
  protected readonly blocker = computed<string | null>(() => {
    // A garment may wait in the bag without measurements, but nothing that has been typed may be wrong.
    if (!nothingWrong(this.measure(), this.measureDefs())) {
      return 'One of your measurements looks wrong. Please check the Measurements step.';
    }
    return null;
  });

  /** What the button at the end of the review says. */
  protected readonly sendLabel = computed(() => (this.editing() ? (this.alreadyPlaced() ? 'Save changes to my order' : 'Save changes') : 'Continue to checkout'));

  protected signInUrl(): string {
    return '/design/shirt?step=review';
  }

  /** Adds this garment to the bag, or saves the change when the studio was opened from a garment already in an order. */
  /**
   * `then` says where a new garment goes next: 'checkout' carries straight on to delivery details and the bill,
   * 'bag' stops at the bag so another garment can be designed first.
   */
  protected async placeOrder(then: 'checkout' | 'bag' = 'checkout'): Promise<void> {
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
      // The server prices the garment again and refuses it if its price is not the one shown here.
      const body = this.orderRequest(total);
      const existing = this.editing();
      const item = this.editingItem();
      const order = existing && item ? await this.orders.changeItem(existing.id, item, body) : await this.orders.addToBag(body);
      // The server keeps the measurements given with a garment in the customer's profile: read it afresh next time.
      this.savedMeasures.forget();
      this.clearDraft();
      if (order.status === 'PENDING_PAYMENT' && !existing && then === 'checkout') {
        // Design, measurements, then delivery and the bill: one journey, with no stop in between.
        await this.router.navigate(['/checkout', order.id]);
      } else if (order.status === 'PENDING_PAYMENT') {
        await this.router.navigate(['/bag'], { queryParams: { added: existing ? 'changed' : '1' } });
      } else {
        // Already with the tailor: the change is saved and there is nothing more to do.
        await this.router.navigate(['/account/orders', order.id], { queryParams: { placed: 'changed' } });
      }
    } catch (e) {
      const p = e as Partial<ApiProblem> | null;
      if (p?.status === 401) {
        this.customer.expire();
        this.placeError.set('Please sign in again to add this to your bag.');
      } else if (p?.status === 409 || p?.status === 422) {
        // Stock or prices changed while the customer was designing: show the latest before they decide.
        void this.catalogue.load();
        this.placeError.set(p.detail ?? 'Something changed while you were designing. Please review and try again.');
      } else if (p?.errors) {
        this.placeError.set(Object.values(p.errors)[0] ?? 'Please check your details and try again.');
      } else {
        this.placeError.set(p?.detail ?? 'We could not add this to your bag just now. Nothing has been lost. Please try again.');
      }
    } finally {
      this.placing.set(false);
    }
  }

  /** The design as the server wants it: stock by id, style choices by key, measurements in centimetres. */
  private orderRequest(expectedTotal: number): OrderRequest {
    const d = this.design();
    const m = this.measure();
    // "Collar: Shape" rather than a bare "Shape": the order is read without the studio beside it.
    const options = this.steps().flatMap((s) => s.groups.map((g) => ({ g, name: s.title === g.title ? g.title : `${s.title}: ${g.title}` })))
      .filter(({ g }) => !OWN_FIELDS.has(g.key) && (g.key !== 'cuff' || d.sleeve === 'long')
        && ((g.key !== 'monoFont' && g.key !== 'monoPlace') || !!d.monogram))
      .map(({ g, name }) => ({ key: g.key as string, name, value: d[g.key], label: g.choices.find((x) => x.id === d[g.key])?.label ?? d[g.key] }))
      .concat(this.who.wearer() ? [{ key: 'wearer', name: 'Made for', value: this.who.wearer(), label: WEARER_LABEL[this.who.wearer() as Wearer] }] : []);
    return {
      garment: 'SHIRT',
      construction: 'STANDARD',
      fabricId: d.fabric,
      liningId: null,
      buttonId: UUID.test(d.buttons) ? d.buttons : null,
      pipingColour: null,
      buttonholeThreadColour: cleanColour(d.thread),
      monogramThreadColour: d.monogram ? cleanColour(d.monoThread) : null,
      monogram: d.monogram.trim(),
      quantity: shirtCount(d),
      options,
      // Sent as measured only when every measurement, the height and the weight are in; otherwise the garment waits for them.
      measurementMode: this.measuresDone() ? 'OWN' : 'FITTING',
      measurementUnit: m.unit === 'in' ? 'IN' : 'CM',
      measurements: this.measuresDone()
        ? this.measureDefs().filter((def) => this.measured(def)).map((def) => ({ code: def.code, valueCm: toCm(m.entered[def.code], m.unit) as number }))
        : [],
      ...bodyFields(m),
      expectedTotal,
    };
  }

  /** Opens a placed order in the studio: its choices, measurements and delivery details. */
  private async loadOrder(id: string): Promise<void> {
    try {
      const order = await this.orders.get(id);
      const item = order.items.find((i) => i.id === this.itemId()) ?? order.items[0];
      if (!order.editable || !item || item.garment !== 'SHIRT') {
        await this.router.navigate(['/account/orders', id]);
        return;
      }
      this.design.set(shirtFromOrder(item));
      const unit: Unit = item.measurementUnit === 'CM' ? 'cm' : 'in';
      this.measure.set({
        mode: 'own', unit,
        entered: enteredFromOrder(item, unit),
      });
      this.editing.set(order);
      this.editingItem.set(item.id);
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

  private persist(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.design()));
    } catch {
      // Storage unavailable (private mode): the design simply isn't remembered.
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

function loadDesign(): ShirtDesign {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (stored && typeof stored === 'object') {
      return sanitiseShirt(stored as Record<string, unknown>);
    }
  } catch {
    // Ignore unreadable drafts.
  }
  return normaliseShirt({ ...DEFAULT_SHIRT });
}

function loadMeasure(): MeasureDraft {
  // Measuring yourself is the only way to be measured.
  const m: MeasureDraft = { mode: 'own', unit: 'in', entered: {} };
  try {
    const stored = JSON.parse(localStorage.getItem(MEASURE_KEY) ?? 'null') as Partial<MeasureDraft> | null;
    if (stored && stored.mode === 'own') {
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
