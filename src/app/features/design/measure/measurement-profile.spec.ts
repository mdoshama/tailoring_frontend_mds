import { describe, expect, it } from 'vitest';
import { JACKET_MEASURES, MeasureDraft, SHIRT_MEASURES, SUIT_MEASURES, THREE_PIECE_MEASURES, TROUSER_MEASURES, WAISTCOAT_MEASURES } from './measurements';
import { MeasurementProfile, enteredFromProfile, fillFromProfile, profileFromDraft, profileGroups, readiness } from './measurement-profile';

const codes = (defs: readonly { code: string }[]) => defs.map((d) => d.code);
const JACKET = ['jacket_length', 'chest', 'waist', 'hip', 'shoulder', 'sleeve_length', 'half_back', 'neck'];
const TROUSER = ['trouser_length', 'trouser_waist', 'hip', 'thigh', 'knee', 'leg_opening', 'rise'];

describe('what each garment asks for', () => {
  it('follows the shop’s lists', () => {
    expect(codes(JACKET_MEASURES)).toEqual(JACKET);
    expect(codes(SHIRT_MEASURES)).toEqual(JACKET);
    expect(codes(TROUSER_MEASURES)).toEqual(TROUSER);
    expect(JACKET_MEASURES.map((d) => d.name)).toEqual(['Length', 'Chest', 'Waist', 'Hip', 'Shoulder', 'Sleeve length', 'Half back', 'Neck']);
    expect(TROUSER_MEASURES.map((d) => d.name)).toEqual(['Length', 'Waist', 'Hip', 'Thigh', 'Knee', 'Bottom', 'Crotch']);
  });

  it('measures a suit as a jacket and trousers, asking the hip once', () => {
    expect(codes(SUIT_MEASURES)).toEqual([...JACKET, ...TROUSER.filter((c) => c !== 'hip')]);
    expect(codes(THREE_PIECE_MEASURES)).toEqual([...codes(SUIT_MEASURES), 'waistcoat_length']);
    expect(new Set(THREE_PIECE_MEASURES.map((d) => d.name)).size).toBe(THREE_PIECE_MEASURES.length);
  });

  it('measures a waistcoat by its length and the jacket’s body measurements', () => {
    expect(codes(WAISTCOAT_MEASURES)).toEqual(['waistcoat_length', 'chest', 'waist', 'hip', 'shoulder', 'half_back', 'neck']);
  });
});

describe('the measurement profile', () => {
  const profile: MeasurementProfile = {
    unit: 'IN', heightCm: 180.3, weightKg: 81.6, updatedAt: '2026-12-23T10:00:00Z',
    values: [{ code: 'chest', valueCm: 101.6 }, { code: 'trouser_waist', valueCm: 86.4 }],
  };
  const empty: MeasureDraft = { mode: 'fitting', unit: 'cm', entered: {} };
  const full: MeasurementProfile = { ...profile, values: JACKET.map((code) => ({ code, valueCm: JACKET_MEASURES.find((d) => d.code === code)!.minCm + 5 })) };

  it('asks for every measurement once, in three parts', () => {
    const groups = profileGroups(undefined);
    expect(groups.map((g) => g.id)).toEqual(['upper', 'trousers', 'waistcoat']);
    expect(codes(groups[0].defs)).toEqual(JACKET);
    expect(codes(groups[1].defs)).toEqual(TROUSER.filter((c) => c !== 'hip'));
    expect(codes(groups[2].defs)).toEqual(['waistcoat_length']);
  });

  it('says when it covers a garment', () => {
    const has = (code: string) => full.values.some((v) => v.code === code);
    expect(readiness(JACKET_MEASURES, has)).toEqual({ have: 8, need: 8, ready: true });
    expect(readiness(SHIRT_MEASURES, has).ready).toBe(true);
    expect(readiness(TROUSER_MEASURES, has)).toEqual({ have: 1, need: 7, ready: false });
  });

  it('is shown in the customer’s unit, with height and weight', () => {
    expect(enteredFromProfile(profile, 'in')).toEqual({ chest: '40', trouser_waist: '34', height: '71', weight: '180' });
    expect(enteredFromProfile(profile, 'cm')).toEqual({ chest: '101.6', trouser_waist: '86.4', height: '180.3', weight: '81.6' });
  });

  it('fills a studio step that has not been started, with only what that garment asks for', () => {
    const filled = fillFromProfile(empty, profile, JACKET_MEASURES);
    expect(filled).toEqual({ mode: 'fitting', unit: 'in', entered: { chest: '40', height: '71', weight: '180' } });
    expect(fillFromProfile(empty, full, JACKET_MEASURES)?.mode).toBe('own');
  });

  it('never replaces what the customer has typed, and does nothing with an empty profile', () => {
    expect(fillFromProfile({ ...empty, entered: { chest: '99' } }, full, JACKET_MEASURES)).toBeNull();
    expect(fillFromProfile(empty, { ...profile, heightCm: null, weightKg: null, values: [] }, JACKET_MEASURES)).toBeNull();
  });

  it('sends only values the shop accepts', () => {
    const draft: MeasureDraft = { mode: 'own', unit: 'in', entered: { chest: '40', waist: '400', neck: 'abc', hip: ' ', height: '71', weight: '180' } };
    expect(profileFromDraft(draft, JACKET_MEASURES)).toEqual({ unit: 'IN', heightCm: 180.3, weightKg: 81.6, values: [{ code: 'chest', valueCm: 101.6 }] });
  });
});
