import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiUrl } from '../http/api';

export type HomeLayout = 'HERO' | 'FULL' | 'SPLIT' | 'TILE' | 'SLIDE';

/** One section of the home page as staff wrote it. */
export interface HomeSection {
  id: string;
  layout: HomeLayout;
  eyebrow: string | null;
  title: string;
  body: string | null;
  primaryLabel: string | null;
  primaryLink: string | null;
  secondaryLabel: string | null;
  secondaryLink: string | null;
  imageUrl: string | null;
  thumbUrl: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
  imageAlt: string | null;
  /** The colour of words laid over the picture. */
  textColour: 'DARK' | 'LIGHT';
}

const KEY = 'mds.home.v1';
const LAYOUTS: readonly string[] = ['HERO', 'FULL', 'SPLIT', 'TILE', 'SLIDE'];
/** A button may only open a page of this site. The server checks this too. */
const PATH = /^\/(?!\/)[A-Za-z0-9/_-]*(\?[A-Za-z0-9=&_-]*)?(#[A-Za-z0-9_-]*)?$/;
const MEDIA = /^\/api\/v1\/public\/media\/[0-9a-f-]{36}(\/thumb)?$/i;

const text = (v: unknown, max: number): string | null => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
const link = (v: unknown): string | null => (typeof v === 'string' && PATH.test(v) ? v : null);
const picture = (v: unknown): string | null => (typeof v === 'string' && MEDIA.test(v) ? v : null);
const size = (v: unknown): number | null => (typeof v === 'number' && v > 0 && v < 20000 ? v : null);

/** Keeps only well-formed sections, whether they came from the server or from this browser's saved copy. */
export function cleanSections(raw: unknown): HomeSection[] {
  const list = Array.isArray(raw) ? raw : [];
  const out: HomeSection[] = [];
  for (const item of list.slice(0, 40)) {
    const s = (item ?? {}) as Record<string, unknown>;
    const title = text(s['title'], 90);
    if (!title || typeof s['layout'] !== 'string' || !LAYOUTS.includes(s['layout'])) {
      continue;
    }
    const primaryLink = link(s['primaryLink']), secondaryLink = link(s['secondaryLink']);
    out.push({
      id: String(s['id'] ?? out.length),
      layout: s['layout'] as HomeLayout,
      eyebrow: text(s['eyebrow'], 60),
      title,
      body: text(s['body'], 300),
      primaryLabel: primaryLink ? text(s['primaryLabel'], 40) : null,
      primaryLink,
      secondaryLabel: secondaryLink ? text(s['secondaryLabel'], 40) : null,
      secondaryLink,
      imageUrl: picture(s['imageUrl']),
      thumbUrl: picture(s['thumbUrl']),
      imageWidth: size(s['imageWidth']),
      imageHeight: size(s['imageHeight']),
      imageAlt: text(s['imageAlt'], 160),
      textColour: s['textColour'] === 'LIGHT' ? 'LIGHT' : 'DARK',
    });
  }
  return out;
}

/**
 * The home page as staff have set it up. The last copy seen is kept in the browser, so a returning customer
 * sees the page at once while a fresh copy is fetched. `null` means nothing is known yet.
 */
@Injectable({ providedIn: 'root' })
export class HomeService {
  private readonly http = inject(HttpClient);
  private asked = false;

  readonly sections = signal<HomeSection[] | null>(remembered());

  async load(): Promise<void> {
    if (this.asked) {
      return;
    }
    this.asked = true;
    try {
      const body = await firstValueFrom(this.http.get<{ sections?: unknown }>(apiUrl('/public/home')));
      const sections = cleanSections(body?.sections);
      this.sections.set(sections);
      try { localStorage.setItem(KEY, JSON.stringify(sections)); } catch { /* private browsing */ }
    } catch {
      // The shop cannot be reached: keep the saved copy if there is one, otherwise show the built-in page.
      this.asked = false;
      if (this.sections() === null) {
        this.sections.set([]);
      }
    }
  }
}

function remembered(): HomeSection[] | null {
  try {
    const saved = localStorage.getItem(KEY);
    return saved ? cleanSections(JSON.parse(saved)) : null;
  } catch {
    return null;
  }
}
