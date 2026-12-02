import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogueService } from '../../core/api/catalogue.service';
import { SITE_INFO } from '../../core/config/site-info';
import { Reveal } from '../../shared/reveal/reveal';
import { DEFAULT_DESIGN, JacketDesign } from '../design/jacket-designer/jacket-options';
import { JacketStage } from '../design/jacket-designer/jacket-stage';
import { GarmentShot } from './garment-shot/garment-shot';

type Theme = 'light' | 'dark';

/** A cloth texture class from styles.scss, used until real photography is ready. */
type Cloth = 'charcoal-pinstripe' | 'blue-shirting' | 'navy-herringbone' | 'grey-flannel' | 'brown-check' | 'brown-tweed';

interface GarmentTile {
  id: string;
  name: string;
  tagline: string;
  theme: Theme;
  cloth: Cloth;
  secondaryLabel: string;
  secondaryPath: string;
  imageAlt: string;
}

interface ClothCard {
  eyebrow: string;
  title: string;
  cloth: Cloth;
  theme: Theme;
}

interface Reason {
  icon: 'scissors' | 'shield' | 'swatches' | 'calendar' | 'layers';
  text: string;
}

@Component({
  selector: 'app-home',
  imports: [RouterLink, GarmentShot, JacketStage, Reveal],
  templateUrl: './home.html',
  styleUrl: './home.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home {
  private readonly catalogue = inject(CatalogueService);

  /** Cloths the shop has uploaded with a photo; empty until staff add some, then the sample cards show. */
  protected readonly liveCloths = computed(() =>
    (this.catalogue.data()?.fabrics ?? []).filter((f) => f.thumbUrl).slice(0, 8),
  );

  constructor() {
    void this.catalogue.load();
  }

  /** The jacket in the opening picture. */
  protected readonly heroDesign: JacketDesign = { ...DEFAULT_DESIGN, fabric: 'navy-chalkstripe', lining: 'burgundy', buttons: 'horn-dark' };

  /** Figures come from the shop's own published policy, never invented here. */
  protected readonly facts = [
    { value: '6', label: 'garments, each one designed by you' },
    { value: SITE_INFO.policy.productionTime, label: 'typical time to make yours' },
    { value: `${SITE_INFO.policy.fitGuaranteeDays} days`, label: 'to ask for a fit adjustment' },
  ] as const;

  protected readonly steps = [
    { title: 'Design', text: 'Choose your cloth, lapel, lining and buttons, and watch the garment change as you do.' },
    { title: 'Measure', text: 'Send your measurements, or book a fitting in store, at home or by video.' },
    { title: 'Made', text: 'Your tailor confirms every detail and the price before the cloth is cut.' },
  ] as const;

  /** Full-width hero tiles, Apple-style. */
  protected readonly heroTiles: readonly GarmentTile[] = [
    {
      id: 'suit',
      name: 'Bespoke Suit',
      tagline: 'Made for one. Finished by hand.',
      theme: 'light',
      cloth: 'charcoal-pinstripe',
      secondaryLabel: 'Book a fitting',
      secondaryPath: '/contact',
      imageAlt: 'Charcoal pinstripe bespoke suit on a tailor’s stand',
    },
    {
      id: 'shirt',
      name: 'The Shirt',
      tagline: 'Your collar. Your cuff. Your fit.',
      theme: 'dark',
      cloth: 'blue-shirting',
      secondaryLabel: 'Book a fitting',
      secondaryPath: '/contact',
      imageAlt: 'Folded blue shirt showing the collar',
    },
  ];

  /** Two-up grid tiles. */
  protected readonly gridTiles: readonly GarmentTile[] = [
    {
      id: 'jacket',
      name: 'Jacket',
      tagline: 'Lapel, vents and canvas, your choice.',
      theme: 'light',
      cloth: 'navy-herringbone',
      secondaryLabel: 'Book a fitting',
      secondaryPath: '/contact',
      imageAlt: 'Navy herringbone jacket',
    },
    {
      id: 'trouser',
      name: 'Trouser',
      tagline: 'Pleats, rise and break, cut to you.',
      theme: 'light',
      cloth: 'grey-flannel',
      secondaryLabel: 'Book a fitting',
      secondaryPath: '/contact',
      imageAlt: 'Grey flannel trousers',
    },
    {
      id: 'three-piece',
      name: 'Three-piece',
      tagline: 'The full suit, with a matching waistcoat.',
      theme: 'dark',
      cloth: 'brown-check',
      secondaryLabel: 'Book a fitting',
      secondaryPath: '/contact',
      imageAlt: 'Brown check three-piece suit',
    },
    {
      id: 'waistcoat',
      name: 'Waistcoat',
      tagline: 'Worn with a suit, or on its own.',
      theme: 'light',
      cloth: 'brown-tweed',
      secondaryLabel: 'Book a fitting',
      secondaryPath: '/contact',
      imageAlt: 'Brown tweed waistcoat',
    },
  ];

  /** Quick links under the opening picture. */
  protected readonly products = [
    { id: 'suit', label: 'Suit' },
    { id: 'jacket', label: 'Jacket' },
    { id: 'shirt', label: 'Shirt' },
    { id: 'trouser', label: 'Trouser' },
    { id: 'waistcoat', label: 'Waistcoat' },
    { id: 'three-piece', label: 'Three-piece' },
  ] as const;

  protected readonly cloths: readonly ClothCard[] = [
    { eyebrow: 'Worsted wool', title: 'Navy herringbone, for every season.', cloth: 'navy-herringbone', theme: 'dark' },
    { eyebrow: 'Woollen flannel', title: 'Grey flannel. Soft, warm, classic.', cloth: 'grey-flannel', theme: 'dark' },
    { eyebrow: 'Cotton shirting', title: 'Crisp end-on-end, made to breathe.', cloth: 'blue-shirting', theme: 'light' },
    { eyebrow: 'Woollen tweed', title: 'Tweed with texture you can see.', cloth: 'brown-tweed', theme: 'dark' },
    { eyebrow: 'Worsted wool', title: 'Charcoal pinstripe, sharp and quiet.', cloth: 'charcoal-pinstripe', theme: 'dark' },
  ];

  protected readonly reasons: readonly Reason[] = [
    { icon: 'scissors', text: 'A master tailor checks every order before it’s cut.' },
    { icon: 'shield', text: 'If it doesn’t fit, we alter or remake it.' },
    { icon: 'swatches', text: 'Feel the cloth first with a swatch kit.' },
    { icon: 'calendar', text: 'Book a fitting in store, at home or by video.' },
    { icon: 'layers', text: 'Fused, half or full canvas, always stated.' },
  ];
}
