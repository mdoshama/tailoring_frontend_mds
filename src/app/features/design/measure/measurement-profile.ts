import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { PublicMeasurement } from '../../../core/api/catalogue.service';
import { apiUrl } from '../../../core/http/api';
import { BUILT_IN_MEASURES, HEIGHT, MeasureDef, MeasureDraft, Unit, WEIGHT, fromCm, heightCm, measureError, toCm, toMeasureDefs, weightKg } from './measurements';

/**
 * A customer's measurement profile: their own measurements, kept with their account. A measurement is kept once,
 * by its code, so a chest given for a jacket is there for a shirt and a waistcoat too.
 * {@code unit} and {@code updatedAt} are null for a customer who has never saved one.
 */
export interface MeasurementProfile {
  unit: 'IN' | 'CM' | null;
  heightCm: number | null;
  weightKg: number | null;
  updatedAt: string | null;
  values: { code: string; valueCm: number }[];
}

export const EMPTY_PROFILE: MeasurementProfile = { unit: null, heightCm: null, weightKg: null, updatedAt: null, values: [] };

/** The garments a profile is checked against, in the order they are shown. */
export const PROFILE_GARMENTS: readonly { garment: string; label: string }[] = [
  { garment: 'JACKET', label: 'Jacket' }, { garment: 'SHIRT', label: 'Shirt' }, { garment: 'TROUSER', label: 'Trousers' },
  { garment: 'WAISTCOAT', label: 'Waistcoat' }, { garment: 'SUIT', label: 'Suit' }, { garment: 'THREE_PIECE', label: 'Three-piece suit' },
];

/** The shop's guide for one garment: its own when it has loaded, the built-in one until then. */
export function guideFor(list: readonly PublicMeasurement[] | undefined, garment: string): readonly MeasureDef[] {
  const live = toMeasureDefs(list, garment);
  return live.length ? live : BUILT_IN_MEASURES[garment] ?? [];
}

/** A part of the profile: the measurements taken on one part of the body. */
export interface ProfileGroup { id: string; title: string; blurb: string; defs: MeasureDef[] }

/**
 * Every measurement the shop asks for, each once, in three parts: the upper body (a jacket's, which a shirt and a
 * waistcoat share), the trousers' own, and the waistcoat's own. Anything else a garment asks for comes last.
 */
export function profileGroups(list: readonly PublicMeasurement[] | undefined): ProfileGroup[] {
  const seen = new Set<string>();
  const fresh = (garment: string): MeasureDef[] => guideFor(list, garment).filter((d) => !seen.has(d.code) && !!seen.add(d.code));
  const groups: ProfileGroup[] = [
    { id: 'upper', title: 'Jacket and shirt', blurb: 'Used for jackets, shirts, waistcoats and the jacket of a suit.', defs: fresh('JACKET') },
    { id: 'trousers', title: 'Trousers', blurb: 'Used for trousers and the trousers of a suit.', defs: fresh('TROUSER') },
    { id: 'waistcoat', title: 'Waistcoat', blurb: 'What a waistcoat adds to the measurements above.', defs: fresh('WAISTCOAT') },
    { id: 'more', title: 'More', blurb: 'Asked for by some garments.', defs: ['SHIRT', 'SUIT', 'THREE_PIECE'].flatMap(fresh) },
  ];
  // Inside the profile each measurement stands under its part, so a waistcoat's "Length" is not mistaken for a jacket's.
  return groups.filter((g) => g.defs.length);
}

/** How many of a garment's required measurements the profile holds: "ready" when it holds them all. */
export function readiness(defs: readonly MeasureDef[], has: (code: string) => boolean): { have: number; need: number; ready: boolean } {
  const required = defs.filter((d) => d.required);
  const have = required.filter((d) => has(d.code)).length;
  return { have, need: required.length, ready: required.length > 0 && have === required.length };
}

const unitOf = (p: MeasurementProfile): Unit => (p.unit === 'CM' ? 'cm' : 'in');
const KG_PER_LB = 0.45359237;
const CM_PER_INCH = 2.54;

/** The profile as text boxes hold it, in one unit: lengths, and height and weight under their own names. */
export function enteredFromProfile(p: MeasurementProfile, unit: Unit): Record<string, string> {
  const entered: Record<string, string> = Object.fromEntries(p.values.map((v) => [v.code, fromCm(v.valueCm, unit)]));
  if (p.heightCm !== null) {
    entered[HEIGHT] = String(unit === 'in' ? Math.round(p.heightCm / CM_PER_INCH) : Math.round(p.heightCm * 10) / 10);
  }
  if (p.weightKg !== null) {
    entered[WEIGHT] = String(unit === 'in' ? Math.round(p.weightKg / KG_PER_LB) : Math.round(p.weightKg * 10) / 10);
  }
  return entered;
}

/** What is typed, as the server takes it. Only values the shop's guide accepts are sent; the rest are left out. */
export function profileFromDraft(m: MeasureDraft, defs: readonly MeasureDef[]): Omit<MeasurementProfile, 'updatedAt'> {
  const values = defs
    .filter((d) => (m.entered[d.code] ?? '').trim() && measureError(d, m.entered[d.code], m.unit) === null)
    .map((d) => ({ code: d.code, valueCm: toCm(m.entered[d.code], m.unit) as number }));
  return { unit: m.unit === 'cm' ? 'CM' : 'IN', heightCm: heightCm(m), weightKg: weightKg(m), values };
}

/**
 * A studio's measurement step, filled in from the saved profile. Only a step with no measurement typed is filled:
 * what the customer has typed is never replaced. The step opens on "Measure myself" when the profile covers the garment.
 * Null when there is nothing to fill.
 */
export function fillFromProfile(m: MeasureDraft, p: MeasurementProfile, defs: readonly MeasureDef[]): MeasureDraft | null {
  // Height and weight alone do not count as started: a garment to be measured at a fitting carries them too.
  const typed = defs.some((d) => (m.entered[d.code] ?? '').trim());
  const saved = enteredFromProfile(p, unitOf(p));
  const wanted = [...defs.map((d) => d.code), HEIGHT, WEIGHT].filter((code) => saved[code] !== undefined);
  if (typed || !wanted.some((code) => code !== HEIGHT && code !== WEIGHT)) {
    return null;
  }
  const entered = Object.fromEntries(wanted.map((code) => [code, saved[code]]));
  const covered = readiness(defs, (code) => entered[code] !== undefined).ready && entered[HEIGHT] !== undefined && entered[WEIGHT] !== undefined;
  return { mode: covered ? 'own' : m.mode, unit: unitOf(p), entered };
}

/** The signed-in customer's measurement profile, loaded once and shared by the studios and the account. */
@Injectable({ providedIn: 'root' })
export class MeasurementProfileService {
  private readonly http = inject(HttpClient);
  private loading: Promise<MeasurementProfile | null> | null = null;

  /** Null until loaded, and for a visitor who is not signed in. */
  readonly profile = signal<MeasurementProfile | null>(null);

  /** Loads the profile once. Call only for a signed-in customer. A server without profiles yet gives none. */
  load(): Promise<MeasurementProfile | null> {
    this.loading ??= firstValueFrom(this.http.get<MeasurementProfile>(apiUrl('/me/measurements')))
      .then((p) => {
        this.profile.set(p);
        return p;
      })
      .catch(() => {
        this.loading = null;
        return null;
      });
    return this.loading;
  }

  async save(body: Omit<MeasurementProfile, 'updatedAt'>): Promise<MeasurementProfile> {
    const saved = await firstValueFrom(this.http.put<MeasurementProfile>(apiUrl('/me/measurements'), body));
    this.profile.set(saved);
    this.loading = Promise.resolve(saved);
    return saved;
  }

  /** A garment was just added to the bag with its own measurements: the server has learned them, so read again next time. */
  forget(): void {
    this.loading = null;
  }
}
