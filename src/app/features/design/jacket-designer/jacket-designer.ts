import { ChangeDetectionStrategy, Component, computed, effect, inject, input, isDevMode, signal, untracked } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { CatalogueService } from '../../../core/api/catalogue.service';
import { CashContact, Order, OrderRequest, OrderService, goToPayment } from '../../../core/api/order.service';
import { CustomerAuthService } from '../../../core/auth/customer-auth.service';
import { SITE_INFO } from '../../../core/config/site-info';
import { usd } from '../../../core/config/money';
import { ApiProblem } from '../../../core/http/api';
import { MeasureGuide } from '../measure/measure-guide';
import { MeasureDef, MeasureDraft, Unit, fromCm, measureError, toCm, toMeasureDefs } from '../measure/measurements';
import { toDesignOptions } from './catalogue-adapter';
import { CONSTRUCTIONS, Choice, DEFAULT_DESIGN, Group, HEX_COLOUR, JacketDesign, MonoFont, STOCK_KEYS, StockKey, Step, View, buildSteps, cleanColour, pipingName, soldOut, threadName } from './jacket-options';
import { lengthCost, makingRule, priceJacket } from './jacket-pricing';
import { designFromOrder, sanitise, sanitiseMonogram } from './order-design';
import { CLOSE_UPS } from './jacket-close-ups';
import { Camera } from './render/jacket-renderer';
import { JacketPreview } from './jacket-preview';
import { ClothShop } from '../stage/cloth-shop';
import { SpinChoice, SpinPiece, SpinView } from '../stage/spin-view';
import { WEARER_LABEL, Wearer, WearerGate, WearerService } from '../stage/wearer';

import { JacketStage, sceneOf } from './jacket-stage';
import { JacketRenderer } from './render/jacket-renderer';
import { OutfitView, outfitScene } from '../suit-designer/suit-outfit';
import { blockedReason, groupNotes, normalise } from './jacket-rules';
import { ClothSwatch } from './parts/cloth-swatch';
import { ConstructionDiagram } from './parts/construction-diagram';
import { GarmentStage } from '../stage/garment-stage';
import {
  DEFAULT_PARTS, OUTFITS, Outfit, PART_STEPS, Part, PartGroup, PartView, Parts, outfitSteps, partBlocked, partNotes, partOptions, partShown, partSummary,
  partValue, partsFromOrder, sanitiseParts, trouserStock, trousersOf, waistcoatOf, waistcoatStock, withPart,
} from '../suit-designer/suit-parts';
import { TROUSER_CLOSE_UPS } from '../trouser-designer/trouser-options';
import { TrouserPreview } from '../trouser-designer/trouser-preview';
import { trouserSceneOf } from '../trouser-designer/trouser-scene';
import { WAISTCOAT_WHOLE } from '../waistcoat-designer/waistcoat-options';
import { WaistcoatPreview } from '../waistcoat-designer/waistcoat-preview';
import { waistcoatSceneOf } from '../waistcoat-designer/waistcoat-scene';

/** Where an unfinished design is kept in the browser: a jacket, a suit and a three-piece each have their own. */
const KEYS: Record<Outfit, { design: string; measure: string; parts: string }> = {
  JACKET: { design: 'mds.jacket-design.v3', measure: 'mds.jacket-measure.v2', parts: '' },
  SUIT: { design: 'mds.suit-design.v1', measure: 'mds.suit-measure.v1', parts: 'mds.suit-parts.v1' },
  THREE_PIECE: { design: 'mds.three-piece-design.v1', measure: 'mds.three-piece-measure.v1', parts: 'mds.three-piece-parts.v1' },
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CONSTRUCTION_CODE: Record<string, OrderRequest['construction']> = { full: 'FULL_CANVAS', half: 'HALF_CANVAS', fused: 'FUSED' };

/** How each step introduces itself. */
const STEP_TEXT: Record<string, { name: string; headline: string; lede: string }> = {
  fabric: { name: 'Cloth', headline: 'Choose your cloth.', lede: 'Everything starts here. Each price is the cloth for the whole garment.' },
  style: { name: 'Style', headline: 'Shape the cut.', lede: 'The silhouette, the fastening and the length. All included.' },
  structure: { name: 'Construction', headline: 'Choose what is inside.', lede: 'How the jacket is built decides how it wears and what it costs to make.' },
  lapels: { name: 'Lapels', headline: 'Lapels.', lede: 'Shape, width and height. All included.' },
  pockets: { name: 'Pockets', headline: 'Pockets.', lede: 'Hip, ticket and breast pockets. All included.' },
  sleeves: { name: 'Sleeves', headline: 'Sleeves and back.', lede: 'Cuffs, buttons and vents. All included.' },
  buttons: { name: 'Buttons', headline: 'Buttons.', lede: 'Some are included; finer ones add to the price shown on each. Buttonhole thread in any colour is included.' },
  lining: { name: 'Lining', headline: 'Lining and monogram.', lede: 'Some linings are included; others add to the price shown on each.' },
  measurements: { name: 'Measurements', headline: 'Your measurements.', lede: 'One at a time, each with a guide showing where the tape goes.' },
  trousers: { name: 'Trousers', headline: 'The trousers.', lede: 'Cut from the same cloth. The shape of the leg, the rise, the front and the hem. All included.' },
  trouserDetails: { name: 'Trouser details', headline: 'Waistband and pockets.', lede: 'Belt loops are the everyday choice; side adjusters give a clean waistband with no belt. All included.' },
  waistcoat: { name: 'Waistcoat', headline: 'The waistcoat.', lede: 'Cut from the same cloth, with the suit\'s buttons and lining. It should cover the waistband of the trousers. All included.' },
  summary: { name: 'Review', headline: 'Review and place your order.', lede: 'Check every detail, then choose how to pay. Your tailor confirms it all before any cloth is cut.' },
};

type PayBy = 'cash' | 'card';
type Contact = { [K in keyof CashContact]: string };
const EMPTY_CONTACT: Contact = { name: '', phone: '', line1: '', line2: '', city: '', region: '', postalCode: '', country: 'US' };

const STOCK_LABEL: Record<StockKey, string> = { fabric: 'cloth', lining: 'lining', buttons: 'buttons' };
/** Choices the server reads from their own fields of the order, not from the list of style choices. */
const OWN_FIELDS: ReadonlySet<string> = new Set([...STOCK_KEYS, 'construction', 'thread', 'monoThread', 'piping']);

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

/** Everything the studio's template uses. The suit and three-piece studios are this studio with more steps, so they list the same. */
export const STUDIO_IMPORTS = [RouterLink, NgTemplateOutlet, JacketPreview, JacketStage, GarmentStage, TrouserPreview, WaistcoatPreview, ClothSwatch, ClothShop, SpinView, WearerGate, ConstructionDiagram, MeasureGuide] as const;

@Component({
  selector: 'app-jacket-designer',
  imports: [...STUDIO_IMPORTS],
  templateUrl: './jacket-designer.html',
  styleUrls: ['./jacket-designer.scss', '../stage/studio-extras.scss'],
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

  /**
   * What is being designed. The jacket studio designs a jacket; the suit and three-piece studios are subclasses
   * that answer SUIT or THREE_PIECE, and so add the trousers' and the waistcoat's steps after the jacket's.
   * A method, not a field, so that it is already known while this class's own fields are being set up.
   */
  protected outfit(): Outfit {
    return 'JACKET';
  }
  protected readonly kind = OUTFITS[this.outfit()];
  /** "jacket", "suit" or "three-piece suit", for the words on the page. */
  protected readonly noun = this.kind.noun;
  private readonly keys = KEYS[this.outfit()];

  protected readonly catalogue = inject(CatalogueService);
  protected readonly customer = inject(CustomerAuthService);
  private readonly orders = inject(OrderService);
  private readonly router = inject(Router);
  /** Development shows sample cloth when the shop has none; production never does. */
  private readonly allowSamples = isDevMode();

  protected readonly options = computed(() => toDesignOptions(this.catalogue.data(), this.allowSamples, this.outfit()));
  protected readonly steps = computed<readonly Step[]>(() => outfitSteps(buildSteps(this.options()), this.outfit()));
  protected readonly stepIndex = signal(0);
  protected readonly step = computed(() => this.steps()[this.stepIndex()]);
  protected readonly visited = signal<ReadonlySet<string>>(new Set(['fabric']));
  protected readonly view = signal<View>('front');
  /** A close-up for the picture to move to after a small detail is changed; null shows the whole jacket. */
  protected readonly focus = signal<Camera | null>(null);
  protected readonly views: readonly { id: View; label: string }[] = [
    { id: 'front', label: 'Front' }, { id: 'side', label: 'Side' }, { id: 'back', label: 'Back' }, { id: 'inside', label: 'Inside' },
  ];
  protected readonly design = signal<JacketDesign>(loadDesign(this.keys.design));
  protected readonly measure = signal<MeasureDraft>(loadMeasure(this.keys.measure));

  // ---------- a suit's other pieces ----------
  /** The trousers and the waistcoat of a suit. Unused, and never stored, when only a jacket is being designed. */
  protected readonly parts = signal<Parts>(loadParts(this.keys.parts));
  /** On a trouser or waistcoat step: which piece it is and the choices it offers. Null on the jacket's own steps. */
  protected readonly partStep = computed(() => PART_STEPS[this.step().id] ?? null);
  protected readonly partView = signal<PartView>('front');
  protected readonly partFocus = signal<Camera | null>(null);
  protected readonly partViews = computed<readonly { id: PartView; label: string }[]>(() => (this.partStep()?.part === 'waistcoat'
    ? [{ id: 'front', label: 'Front' }, { id: 'back', label: 'Back' }]
    : [{ id: 'front', label: 'Front' }, { id: 'side', label: 'Side' }, { id: 'back', label: 'Back' }]));
  /** Each piece in the suit's own cloth, buttons, thread and lining. */
  protected readonly trousers = computed(() => trousersOf(this.parts(), this.design()));
  protected readonly waistcoat = computed(() => waistcoatOf(this.parts(), this.design()));
  protected readonly trouserStock = computed(() => trouserStock(this.options()));
  protected readonly waistcoatStock = computed(() => waistcoatStock(this.options()));
  /** The piece being designed, drawn the way its own studio draws it. */
  protected readonly partScene = computed(() => {
    const view = this.partView();
    return this.partStep()?.part === 'waistcoat'
      ? waistcoatSceneOf(this.waistcoat(), this.waistcoatStock(), view === 'back' ? 'back' : 'front')
      : trouserSceneOf(this.trousers(), this.trouserStock(), view);
  });
  /**
   * The whole suit in one picture: the jacket with the trousers beside it, and a three-piece's waistcoat too.
   * A suit opens on it, and comes back to it at the review; in between the customer can switch to it from any
   * step. A jacket on its own has no such picture.
   */
  protected readonly canWear = this.kind.pieces.length > 0 && JacketRenderer.supported();
  protected readonly whole = signal(this.canWear);
  protected readonly wholeView = signal<OutfitView>('front');
  protected readonly wholeViews: readonly { id: OutfitView; label: string }[] = [{ id: 'front', label: 'Front' }, { id: 'back', label: 'Back' }];
  protected readonly wholeScene = computed(() => {
    const view = this.wholeView();
    return outfitScene(
      sceneOf(this.design(), this.options(), view),
      trouserSceneOf(this.trousers(), this.trouserStock(), view),
      this.kind.pieces.includes('waistcoat') ? waistcoatSceneOf(this.waistcoat(), this.waistcoatStock(), view) : null,
    );
  });
  /** What the other side of the switch is called: the piece the step is about. */
  protected readonly pieceName = computed(() => {
    const part = this.partStep()?.part;
    return part === 'waistcoat' ? 'Waistcoat' : part === 'trouser' ? 'Trousers' : 'Jacket';
  });

  /** The waistcoat is short, so the whole of it is shown closer. */
  protected readonly partCamera = computed(() => this.partFocus() ?? (this.partStep()?.part === 'waistcoat' ? WAISTCOAT_WHOLE : null));

  /** The shop's own measurement guide for a jacket; the built-in one until it loads. */
  protected readonly measureDefs = computed<readonly MeasureDef[]>(() => {
    const live = toMeasureDefs(this.catalogue.data()?.measurements, this.outfit());
    return live.length ? live : this.kind.measures;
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
    const lists: Record<StockKey, readonly Choice[]> = { fabric: o.fabrics, lining: o.linings, buttons: o.buttons };
    return STOCK_KEYS.filter((k) => d[k] && !lists[k].some((c) => c.id === d[k]))
      .map((k) => ({ key: k, label: STOCK_LABEL[k], step: k === 'fabric' ? 'fabric' : k === 'buttons' ? 'buttons' : 'lining' }));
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
      { label: 'Cloth', value: cloth ? `${cloth.label}${cloth.brand ? ', ' + cloth.brand : ''}` : this.design().fabric ? 'Not available' : 'Not chosen yet', step: 'fabric' },
      { label: 'Cut', value: `${label('house')}, ${label('length').toLowerCase()} length`, step: 'style' },
      { label: 'Fastening', value: label('closure'), step: 'style' },
      { label: 'Construction', value: label('construction'), step: 'structure' },
      { label: 'Lapel', value: `${label('lapel')}, ${label('lapelWidth').toLowerCase()}${d.lapel === 'shawl' ? '' : ', ' + label('gorge').toLowerCase() + ' gorge'}${d.lapelStitch === 'yes' ? ', hand stitched edge' : ''}`, step: 'lapels' },
      { label: 'Pockets', value: [label('pocket'), d.pocket === 'patch' ? '' : label('pocketSlant').toLowerCase(), d.ticket === 'yes' ? 'ticket pocket' : '', `${label('breast').toLowerCase()} breast pocket`, d.pocketStitch === 'yes' ? 'hand stitched' : ''].filter(Boolean).join(', '), step: 'pockets' },
      { label: 'Sleeves', value: `${label('cuff')}, ${label('sleeveButtons').toLowerCase()} buttons${d.cuffStitch === 'yes' ? ', contrast buttonholes' : ''}`, step: 'sleeves' },
      { label: 'Vents', value: label('vents'), step: 'sleeves' },
      { label: 'Buttons', value: button ? button.label : d.buttons ? 'Not available' : 'Not chosen yet', step: 'buttons' },
      { label: 'Buttonholes', value: threadName(d.thread), step: 'buttons' },
      { label: 'Lining', value: lining ? lining.label : d.lining ? 'Not available' : 'Not chosen yet', step: 'lining' },
      { label: 'Piping', value: pipingName(d.piping), step: 'lining' },
      { label: 'Monogram', value: d.monogram ? `${d.monogram} (${label('monoFont').toLowerCase()}, ${threadName(d.monoThread).toLowerCase()} thread)` : 'None', step: 'lining' },
      { label: 'Measurements', value: m.mode === 'fitting' ? 'Taken at a fitting' : this.measureText() || 'Not added yet', step: 'measurements' },
    ];
    // A suit's other pieces, each in one line, before the measurements.
    for (const part of this.kind.pieces) {
      rows.splice(rows.length - 1, 0, part === 'trouser'
        ? { label: 'Trousers', value: partSummary(this.parts(), 'trouser'), step: 'trousers' }
        : { label: 'Waistcoat', value: partSummary(this.parts(), 'waistcoat'), step: 'waistcoat' });
    }
    if (this.fit()) {
      rows.unshift({ label: 'Cut for', value: this.fit() === 'women' ? 'Her' : 'Him', step: 'style' });
    }
    return rows;
  });

  protected readonly canSend = computed(() => this.unavailable().length === 0 && this.options().source !== 'empty' && this.stillToChoose().length === 0);
  /**
   * What the customer has not chosen yet, of the things the shop stocks. Nothing is chosen for them: until they
   * choose, the garment is drawn in plain calico, and its lining and buttons in the colour of the cloth.
   */
  protected readonly stillToChoose = computed(() => {
    const o = this.options();
    if (o.source === 'empty') {
      return [];
    }
    const d = this.design() as unknown as Record<string, string>;
    const stock: Record<string, readonly unknown[]> = { fabric: o.fabrics, lining: 'linings' in o ? (o as { linings: readonly unknown[] }).linings : [], buttons: o.buttons };
    const all: readonly [string, string, string][] = [['fabric','cloth','fabric'],['lining','lining','lining'],['buttons','buttons','buttons']];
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
    if (!!this.rule() || !cloth) {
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
    return !(!!this.rule()) && perMetre !== undefined ? `Cloth ${usd(perMetre)} per metre` : 'Price confirmed by your tailor';
  });
  /** The collection is there to choose from, and no cloth has been chosen yet. */
  protected readonly needsCloth = computed(() => !this.design().fabric && this.options().source !== 'empty');
  /** An order can be placed once the shop's prices give a total. Until then the customer asks for a quote. */
  protected readonly canOrder = computed(() => this.canSend() && this.options().source === 'live' && this.quote().total !== null);

  /** With no prices to total, the customer emails the design to the shop and is sent a quote. */
  protected readonly quoteUrl = computed(() => {
    const q = this.quote();
    const lines = this.summary().map((r) => `${r.label}: ${r.value}`);
    const price = q.total === null ? 'Price: to be confirmed by the tailor' : `Price shown: ${usd(q.total)} (${q.lines.map((l) => `${l.label} ${usd(l.amount)}`).join('; ')})`;
    const ref = `Ref: cloth ${this.design().fabric}, lining ${this.design().lining}, buttons ${this.design().buttons}`;
    const text = [`Hello MDs Bespoke Tailor, I designed this ${this.noun} on your website:`, ...lines, price, ref].join('\n');
    return `mailto:${SITE_INFO.email}?subject=${encodeURIComponent(`Quote for my ${this.noun}`)}&body=${encodeURIComponent(text)}`;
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

  /** The swatch for a colour choice; "Matched to cloth" and "Match the lining" show the cloth's and the lining's own colour. */
  protected swatchOf(group: Group, choice: Choice): string {
    return choice.swatch || (group.key === 'piping' ? this.lining()?.base : this.cloth()?.edge) || '#555';
  }

  /** True when the customer's thread is a colour of their own, not one of the quick picks. */
  protected isCustom(group: Group): boolean {
    const value = this.design()[group.key];
    return HEX_COLOUR.test(value) && !group.choices.some((c) => c.id === value);
  }

  /** Where the colour picker opens: on the thread's present colour. */
  protected pickerValue(group: Group): string {
    return cleanColour(this.design()[group.key]) ?? DEFAULT_DESIGN.monoThread;
  }

  /** Any colour the customer picks for a thread. */
  protected setColour(group: Group, value: string): void {
    const colour = cleanColour(value);
    if (colour) {
      this.set(group.key, colour, group.view);
    }
  }

  /** Lettering choices are written in their own typeface, so the customer sees each before choosing. */
  protected fontOf(group: Group, choice: Choice): string | null {
    return group.key === 'monoFont' ? ((choice as MonoFont).family ?? null) : null;
  }

  protected italicOf(group: Group, choice: Choice): string | null {
    return group.key === 'monoFont' && (choice as MonoFont).italic ? 'italic' : null;
  }

  // ---------- choices for a suit's trousers and waistcoat ----------

  protected partValue(part: Part, key: string): string {
    return partValue(this.parts(), part, key);
  }

  protected partBlocked(part: Part, key: string, id: string): string | null {
    return partBlocked(this.parts(), part, key, id);
  }

  protected partNotes(part: Part, key: string): string[] {
    return partNotes(this.parts(), part, key);
  }

  protected partShown(part: Part, group: PartGroup): boolean {
    return partShown(this.parts(), part, group);
  }

  protected partHint(part: Part, group: PartGroup): string | undefined {
    return group.choices.find((c) => c.id === this.partValue(part, group.key))?.hint;
  }

  /** The trousers, or the waistcoat, as they would look with one choice changed: drawn in the option pictures. */
  protected trousersWith(key: string, id: string) {
    return trousersOf(withPart(this.parts(), 'trouser', key, id), this.design());
  }

  protected waistcoatWith(key: string, id: string) {
    return waistcoatOf(withPart(this.parts(), 'waistcoat', key, id), this.design());
  }

  protected choosePart(part: Part, group: PartGroup, id: string): void {
    if (this.partBlocked(part, group.key, id)) {
      return;
    }
    this.parts.update((p) => withPart(p, part, group.key, id));
    const view = group.view ?? group.picture?.view;
    if (view) {
      this.partView.set(view);
      this.wholeView.set(view === 'back' ? 'back' : 'front');
    }
    // The top of the trousers and the hem are shown close up, so a small change is easy to see.
    this.partFocus.set(part === 'waistcoat' ? null : group.key === 'hem' ? TROUSER_CLOSE_UPS.hem : group.key === 'fit' || group.key === 'rise' || group.key === 'fly' ? null : TROUSER_CLOSE_UPS.top);
    this.persistParts();
  }

  protected togglePart(part: Part, group: PartGroup): void {
    this.choosePart(part, group, this.partValue(part, group.key) === 'yes' ? 'no' : 'yes');
  }

  protected showPart(view: PartView): void {
    this.partFocus.set(null);
    this.partView.set(view);
  }

  /** Switches between the whole suit and the piece this step is about. */
  protected wear(on: boolean): void {
    this.whole.set(on && this.canWear);
  }

  protected showWhole(view: OutfitView): void {
    this.wholeView.set(view);
  }

  /** A change seen from the side or the inside cannot be seen on the whole suit, so the piece is shown instead. */
  private wearFor(view: View): void {
    if (view === 'front' || view === 'back') {
      this.wholeView.set(view);
    } else {
      this.whole.set(false);
    }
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
      this.wearFor(view);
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
    // A trouser or waistcoat step opens on the side its first choice is seen from.
    const first = PART_STEPS[steps[i].id]?.groups[0];
    this.partView.set(first?.view ?? first?.picture?.view ?? 'front');
    this.partFocus.set(null);
    // The cloth is chosen, and the finished design looked over, on the whole suit; each other step shows its own piece.
    this.whole.set(this.canWear && (steps[i].id === 'fabric' || steps[i].id === 'summary'));
    this.wholeView.set('front');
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
  /** Not enough of this lining left for this jacket. */
  protected liningOut(l: { stockMetres?: number }): boolean {
    return soldOut(l, this.rule()?.liningMetres);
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
    return `/design/${this.kind.path}?step=review`;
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
    // "Lapels: Shape" rather than a bare "Shape": the order is read without the studio beside it.
    const options = this.steps().flatMap((s) => s.groups.map((g) => ({ g, name: s.title === g.title ? g.title : `${s.title}: ${g.title}` })))
      .filter(({ g }) => !OWN_FIELDS.has(g.key) && (g.key !== 'monoFont' || !!d.monogram))
      .map(({ g, name }) => ({ key: g.key as string, name, value: d[g.key], label: g.choices.find((x) => x.id === d[g.key])?.label ?? d[g.key] }))
      .concat(this.who.wearer() ? [{ key: 'wearer', name: 'Made for', value: this.who.wearer(), label: WEARER_LABEL[this.who.wearer() as Wearer] }] : [])
      .concat(partOptions(this.parts(), this.outfit()));
    const id = (value: string) => (UUID.test(value) ? value : null);
    return {
      garment: this.outfit(),
      construction: CONSTRUCTION_CODE[d.construction] ?? 'HALF_CANVAS',
      fabricId: d.fabric,
      liningId: id(d.lining),
      buttonId: id(d.buttons),
      pipingColour: cleanColour(d.piping),
      buttonholeThreadColour: cleanColour(d.thread),
      monogramThreadColour: d.monogram ? cleanColour(d.monoThread) : null,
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
      if (!order.editable || !item || item.garment !== this.outfit()) {
        await this.router.navigate(['/account/orders', id]);
        return;
      }
      this.design.set(designFromOrder(item));
      this.parts.set(partsFromOrder(item));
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
      localStorage.removeItem(this.keys.design);
      localStorage.removeItem(this.keys.measure);
      if (this.keys.parts) {
        localStorage.removeItem(this.keys.parts);
      }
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

  /**
   * The finished design, every piece side by side, turning to show front, side and back. Drawn when it is opened,
   * from the design as it stands then.
   */
  protected readonly canSpin = JacketRenderer.supported();
  protected readonly spin = signal<{ pieces: SpinPiece[]; photos: string[]; chosen: SpinChoice[] } | null>(null);
  protected openSpin(): void {
    const d = this.design(), o = this.options();
    const pieces: SpinPiece[] = [{ title: 'Jacket', front: sceneOf(d, o, 'front'), side: sceneOf(d, o, 'side'), back: sceneOf(d, o, 'back') }];
    if (this.kind.pieces.includes('waistcoat')) {
      pieces.push({ title: 'Waistcoat', front: waistcoatSceneOf(this.waistcoat(), this.waistcoatStock(), 'front'), back: waistcoatSceneOf(this.waistcoat(), this.waistcoatStock(), 'back') });
    }
    if (this.kind.pieces.includes('trouser')) {
      const t = this.trousers(), stock = this.trouserStock();
      pieces.push({ title: 'Trousers', front: trouserSceneOf(t, stock, 'front'), side: trouserSceneOf(t, stock, 'side'), back: trouserSceneOf(t, stock, 'back') });
    }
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
    this.design.set({ ...DEFAULT_DESIGN, fabric: '', lining: '', buttons: '' });
    this.parts.set(DEFAULT_PARTS);
    this.persist();
    this.persistParts();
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
      localStorage.setItem(this.keys.design, JSON.stringify(this.design()));
      return true;
    } catch {
      // Storage unavailable (private mode): the design simply isn't remembered.
      return false;
    }
  }

  private persistParts(): void {
    if (!this.keys.parts) {
      return;
    }
    try {
      localStorage.setItem(this.keys.parts, JSON.stringify(this.parts()));
    } catch {
      // As above.
    }
  }

  private persistMeasure(): void {
    try {
      localStorage.setItem(this.keys.measure, JSON.stringify(this.measure()));
    } catch {
      // As above.
    }
  }
}

function loadParts(key: string): Parts {
  try {
    return key ? sanitiseParts(JSON.parse(localStorage.getItem(key) ?? 'null')) : DEFAULT_PARTS;
  } catch {
    return DEFAULT_PARTS;
  }
}

function loadDesign(key: string): JacketDesign {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (stored && typeof stored === 'object') {
      return sanitise(stored as Record<string, unknown>);
    }
  } catch {
    // Ignore unreadable drafts.
  }
  return normalise({ ...DEFAULT_DESIGN });
}

function loadMeasure(key: string): MeasureDraft {
  const m: MeasureDraft = { mode: 'fitting', unit: 'in', entered: {} };
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<MeasureDraft> | null;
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
