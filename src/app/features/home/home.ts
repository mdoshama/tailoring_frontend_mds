import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CatalogueService } from '../../core/api/catalogue.service';
import { ACCESSORY_KINDS } from '../../core/config/accessory-kinds';
import { HomeLayout, HomeSection, HomeService } from '../../core/api/home.service';
import { SITE_INFO } from '../../core/config/site-info';
import { Reveal } from '../../shared/reveal/reveal';
import { DEFAULT_DESIGN, JacketDesign } from '../design/jacket-designer/jacket-options';
import { JacketStage } from '../design/jacket-designer/jacket-stage';
import { GarmentShot } from './garment-shot/garment-shot';
import { HomeSlider } from './home-slider/home-slider';

/** A cloth texture class from styles.scss, used until the shop adds cloth photos. */
type Cloth = 'charcoal-pinstripe' | 'blue-shirting' | 'navy-herringbone' | 'grey-flannel' | 'brown-check' | 'brown-tweed';

/**
 * A section of the page. Staff write these in the workshop, each with its own photo. Until they have, the page
 * shows the built-in sections below, whose pictures are the garments as the studios draw them.
 */
interface Section {
  id: string;
  layout: HomeLayout;
  eyebrow: string | null;
  title: string;
  body: string | null;
  buttons: readonly { label: string; link: Link; primary: boolean }[];
  image: { url: string; alt: string; width: number | null; height: number | null } | null;
  /** A built-in picture: the garment drawn by its studio. */
  garment?: string;
  light: boolean;
}
interface Link { path: string; query: Record<string, string> | null; fragment: string | undefined }
/** Sections as they are laid out: one across the page, or a run of tiles side by side. */
type Block = { kind: 'one'; section: Section; flip: boolean } | { kind: 'tiles'; sections: Section[] } | { kind: 'slides'; sections: Section[] };

interface ClothCard { eyebrow: string; title: string; cloth: Cloth; dark: boolean }
interface Reason { icon: 'scissors' | 'shield' | 'swatches' | 'calendar' | 'layers'; text: string }

/** Splits "/design/jacket?fit=women#top" into what a router link needs. */
export function toLink(href: string): Link {
  const [rest, fragment] = href.split('#');
  const [path, search] = rest.split('?');
  const query = search ? Object.fromEntries(new URLSearchParams(search)) : null;
  return { path: path || '/', query, fragment: fragment || undefined };
}

const design = (id: string, label: string) => ({ label, link: toLink(`/design/${id}`), primary: true });
const FITTING = { label: 'Book a fitting', link: toLink('/contact'), primary: false };
const tile = (id: string, title: string, body: string): Section => ({
  id, layout: 'TILE', eyebrow: null, title, body, buttons: [design(id, 'Design yours'), FITTING], image: null, garment: id, light: false,
});

/** The page before staff have written their own. */
const BUILT_IN: readonly Section[] = [
  {
    id: 'hero', layout: 'HERO', eyebrow: 'MDs Bespoke Tailor', title: 'Made for one.', body: 'Design it online. Cut by hand. Fitted to you.',
    buttons: [design('suit', 'Design a suit'), FITTING], image: null, garment: 'hero', light: false,
  },
  tile('suit', 'The Suit', 'Made for one. Finished by hand.'),
  tile('three-piece', 'The Three-piece', 'The full suit, with a matching waistcoat.'),
  tile('jacket', 'The Jacket', 'Lapel, vents and canvas, your choice.'),
  tile('shirt', 'The Shirt', 'Your collar. Your cuff. Your fit.'),
  tile('trouser', 'Trousers', 'Pleats, rise and break, cut to you.'),
  tile('waistcoat', 'The Waistcoat', 'Worn with a suit, or on its own.'),
];

function fromShop(s: HomeSection): Section {
  const buttons = [
    ...(s.primaryLabel && s.primaryLink ? [{ label: s.primaryLabel, link: toLink(s.primaryLink), primary: true }] : []),
    ...(s.secondaryLabel && s.secondaryLink ? [{ label: s.secondaryLabel, link: toLink(s.secondaryLink), primary: false }] : []),
  ];
  return {
    id: s.id, layout: s.layout, eyebrow: s.eyebrow, title: s.title, body: s.body, buttons,
    image: s.imageUrl ? { url: s.imageUrl, alt: s.imageAlt ?? '', width: s.imageWidth, height: s.imageHeight } : null,
    light: s.textColour === 'LIGHT' && !!s.imageUrl,
  };
}

/** Puts neighbouring tiles into one row-by-row grid and neighbouring slides into one sliding banner, and turns every other split section round. */
export function toBlocks(sections: readonly Section[]): Block[] {
  const blocks: Block[] = [];
  let splits = 0;
  for (const section of sections) {
    const last = blocks[blocks.length - 1];
    if (section.layout === 'SLIDE') {
      // A slide with no photo has nothing to slide: it is left out.
      if (section.image && last?.kind === 'slides') {
        last.sections.push(section);
      } else if (section.image) {
        blocks.push({ kind: 'slides', sections: [section] });
      }
    } else if (section.layout === 'TILE' && last?.kind === 'tiles') {
      last.sections.push(section);
    } else if (section.layout === 'TILE') {
      blocks.push({ kind: 'tiles', sections: [section] });
    } else {
      blocks.push({ kind: 'one', section, flip: section.layout === 'SPLIT' && splits++ % 2 === 1 });
    }
  }
  return blocks;
}

@Component({
  selector: 'app-home',
  imports: [NgTemplateOutlet, RouterLink, GarmentShot, HomeSlider, JacketStage, Reveal],
  templateUrl: './home.html',
  styleUrl: './home.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home {
  /** The accessories strip: one card for each kind. */
  protected readonly accessoryKinds = ACCESSORY_KINDS;
  private readonly catalogue = inject(CatalogueService);
  private readonly home = inject(HomeService);

  /**
   * What the page shows: the shop's own sections once it has any, otherwise the built-in ones.
   * Nothing is drawn until the answer is known, so the page never flashes one and then the other.
   */
  protected readonly blocks = computed<Block[] | null>(() => {
    const shop = this.home.sections();
    if (shop === null) {
      return null;
    }
    return toBlocks(shop.length ? shop.map(fromShop) : BUILT_IN);
  });

  /** Cloths the shop has uploaded with a photo; empty until staff add some, then the sample cards show. */
  protected readonly liveCloths = computed(() =>
    (this.catalogue.data()?.fabrics ?? []).filter((f) => f.thumbUrl).slice(0, 8),
  );

  constructor() {
    void this.home.load();
    void this.catalogue.load();
  }

  /** The jacket in the built-in opening picture. */
  protected readonly heroDesign: JacketDesign = { ...DEFAULT_DESIGN, fabric: 'navy-chalkstripe', lining: 'burgundy', buttons: 'horn-dark' };

  /** Figures come from the shop's own published policy, never invented here. */
  protected readonly facts = [
    { value: '6', label: 'garments, each one designed by you' },
    { value: SITE_INFO.policy.productionTime, label: 'typical time to make yours' },
    { value: `${SITE_INFO.policy.fitGuaranteeDays} days`, label: 'to ask for a fit adjustment' },
  ] as const;

  protected readonly steps = [
    { title: 'Design', text: 'Choose your cloth, collar or lapel, cuffs and buttons, and watch the garment change as you do.' },
    { title: 'Measure', text: 'Send your measurements, or book a fitting at home or by video.' },
    { title: 'Made', text: 'Your tailor confirms every detail and the price before the cloth is cut.' },
  ] as const;

  /** Quick links under the opening picture. */
  protected readonly products = [
    { id: 'suit', label: 'Suit' },
    { id: 'three-piece', label: 'Three-piece' },
    { id: 'jacket', label: 'Jacket' },
    { id: 'shirt', label: 'Shirt' },
    { id: 'trouser', label: 'Trousers' },
    { id: 'waistcoat', label: 'Waistcoat' },
  ] as const;

  protected readonly cloths: readonly ClothCard[] = [
    { eyebrow: 'Worsted wool', title: 'Navy herringbone, for every season.', cloth: 'navy-herringbone', dark: true },
    { eyebrow: 'Woollen flannel', title: 'Grey flannel. Soft, warm, classic.', cloth: 'grey-flannel', dark: true },
    { eyebrow: 'Cotton shirting', title: 'Crisp end-on-end, made to breathe.', cloth: 'blue-shirting', dark: false },
    { eyebrow: 'Woollen tweed', title: 'Tweed with texture you can see.', cloth: 'brown-tweed', dark: true },
    { eyebrow: 'Worsted wool', title: 'Charcoal pinstripe, sharp and quiet.', cloth: 'charcoal-pinstripe', dark: true },
  ];

  protected readonly reasons: readonly Reason[] = [
    { icon: 'scissors', text: 'A master tailor checks every order before it’s cut.' },
    { icon: 'shield', text: 'If it doesn’t fit, we alter or remake it.' },
    { icon: 'swatches', text: 'Feel the cloth first with a swatch kit.' },
    { icon: 'calendar', text: 'Book a fitting at home or by video.' },
    { icon: 'layers', text: 'Fused, half or full canvas, always stated.' },
  ];
}
