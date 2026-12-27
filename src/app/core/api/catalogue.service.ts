import { HttpClient } from '@angular/common/http';
import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiUrl } from '../http/api';

export interface PublicBrand {
  id: string;
  name: string;
  origin: string | null;
}

export interface PublicFabric {
  id: string;
  brandId: string;
  brandName: string;
  name: string;
  bunchCode: string | null;
  collection: string | null;
  /** Optional technical details: a cloth is entered by brand, number, book, description and price. */
  composition: string | null;
  superGrade: number | null;
  /** Shirtings: yarn count and ply, e.g. "100/2". Missing from older servers. */
  yarnCount?: string | null;
  /** SUITING or SHIRTING. Missing from older servers, where every cloth is a suiting. */
  use?: string;
  weightGsm: number | null;
  weave: string | null;
  baseColour: string;
  colourName: string | null;
  season: string | null;
  pricePerMetre: number;
  imageUrl: string | null;
  thumbUrl: string | null;
  description: string | null;
  /** Metres free for new orders; null when the shop does not track it. Missing from older servers. */
  stockMetres?: number | null;
}

export interface PublicLining {
  id: string;
  name: string;
  brand?: string | null;
  /** The book the lining comes from. */
  collection?: string | null;
  material: string | null;
  quality: string | null;
  pattern: string | null;
  baseColour: string;
  accentColour: string | null;
  colourName: string | null;
  pricePerMetre: number;
  imageUrl: string | null;
  thumbUrl: string | null;
  description: string | null;
  /** Metres free for new orders; null when the shop does not track it. Missing from older servers. */
  stockMetres?: number | null;
}

export interface PublicButton {
  id: string;
  name: string;
  /** The book or card the button comes from. Missing from older servers. */
  collection?: string | null;
  material: string | null;
  finish?: string | null;
  /** SUIT (jackets, suits) or SHIRT. */
  garment?: string;
  baseColour: string;
  rimColour: string | null;
  colourName: string | null;
  sizeLigne: number | null;
  pricePerSet: number;
  imageUrl: string | null;
  thumbUrl: string | null;
  description: string | null;
}

/** Something the shop sells ready-made beside its garments: a tie, a pocket square, cufflinks. */
export interface PublicAccessory {
  id: string;
  name: string;
  /** TIE, BOW_TIE, POCKET_SQUARE, CUFFLINKS, BELT, BRACES, SOCKS, SCARF or OTHER. */
  category: string;
  categoryLabel: string;
  brand: string | null;
  material: string | null;
  colourName: string | null;
  /** The price of one. */
  price: number;
  imageUrl: string | null;
  thumbUrl: string | null;
  description: string | null;
}

/** The shop's making charge (canvas included) and the cloth a regular size takes, for one garment and construction. */
export interface PublicMakingPrice {
  id: string;
  garment: string;
  construction: string;
  makingPrice: number;
  clothMetres: number;
  liningMetres: number;
  description: string | null;
  /** The canvas's share of `makingPrice`, for a jacket, suit or three-piece suit. Missing from older servers. */
  canvasPrice?: number | null;
}

/** A finishing trim. The shop's piping list is retired (customers choose any colour); still sent by the server, unused. */
export interface PublicTrim {
  id: string;
  kind: string;
  name: string;
  colour: string;
  price: number;
}

/** One body measurement the shop asks for, with the guidance staff wrote for it. */
export interface PublicMeasurement {
  id: string;
  garment: string;
  code: string;
  name: string;
  instructions: string;
  tip: string | null;
  minCm: number;
  maxCm: number;
  imageUrl: string | null;
  thumbUrl: string | null;
  required: boolean;
}

export interface PublicCatalogue {
  currency: string;
  brands: PublicBrand[];
  fabrics: PublicFabric[];
  linings: PublicLining[];
  buttons: PublicButton[];
  /** Missing from older servers; treated as empty. */
  making?: PublicMakingPrice[];
  trims?: PublicTrim[];
  measurements?: PublicMeasurement[];
  /** Missing from older servers; treated as none. */
  accessories?: PublicAccessory[];
}

/** How long to wait before checking again when the customer comes back to the tab. */
const RECHECK_AFTER_MS = 30_000;

/**
 * The shop's live stock: only items staff have switched on. Shared by every page.
 * It is fetched fresh each time a page that shows stock opens, and again when the customer
 * returns to the tab, so cloth added in the admin portal appears without a full reload.
 * The current list stays on screen while a newer one is fetched.
 */
@Injectable({ providedIn: 'root' })
export class CatalogueService {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);
  private inFlight: Promise<void> | null = null;
  private lastLoaded = 0;
  private watching = false;

  readonly data = signal<PublicCatalogue | null>(null);
  readonly loading = signal(false);
  /** True when the catalogue could not be loaded and there is nothing to show. */
  readonly failed = signal(false);

  /** Fetches the latest stock. Calls made while a fetch is running share it. */
  load(): Promise<void> {
    this.watchForReturn();
    this.inFlight ??= this.fetch().finally(() => (this.inFlight = null));
    return this.inFlight;
  }

  private async fetch(): Promise<void> {
    this.loading.set(true);
    try {
      // The server marks this response no-store, so the browser always asks for the latest list.
      const fresh = await firstValueFrom(this.http.get<PublicCatalogue>(apiUrl('/public/catalogue')));
      this.data.set(fresh);
      this.failed.set(false);
      this.lastLoaded = Date.now();
    } catch {
      // Keep showing the last good list; only report a failure when there is nothing to show.
      this.failed.set(this.data() === null);
    } finally {
      this.loading.set(false);
    }
  }

  private watchForReturn(): void {
    const win = this.document.defaultView;
    if (this.watching || !win) {
      return;
    }
    this.watching = true;
    this.document.addEventListener('visibilitychange', () => {
      if (this.document.visibilityState === 'visible' && Date.now() - this.lastLoaded > RECHECK_AFTER_MS) {
        void this.load();
      }
    });
  }
}
