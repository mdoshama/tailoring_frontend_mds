import { faceAt, turnBetween } from './spin-view';

describe('turning a garment round', () => {
  it('measures a turn the short way round', () => {
    expect(turnBetween(10, 0)).toBe(10);
    expect(turnBetween(350, 0)).toBe(-10);
    expect(turnBetween(-30, 270)).toBe(60);
    expect(turnBetween(725, 0)).toBe(5);
  });

  it('shows the face in front, swung by how far it is off', () => {
    expect(faceAt(0, 0, 45)).toEqual({ turn: 0, opacity: 1 });
    expect(faceAt(30, 0, 45)).toEqual({ turn: 30, opacity: 1 });
    expect(faceAt(180, 180, 45).opacity).toBe(1);
  });

  it('fades one face into the next where they meet, so there is never a gap', () => {
    // Front and side meet at 45 degrees: each is half there.
    const front = faceAt(45, 0, 45).opacity, side = faceAt(45, 90, 45).opacity;
    expect(front).toBeCloseTo(0.5);
    expect(front + side).toBeCloseTo(1);
    expect(faceAt(60, 0, 45).opacity).toBe(0);
  });

  it('turns a garment with no side picture edge-on before its back appears', () => {
    expect(faceAt(80, 0, 90).opacity).toBe(1);
    expect(faceAt(90, 0, 90).opacity).toBe(0);
    expect(faceAt(100, 180, 90)).toEqual({ turn: -80, opacity: 1 });
  });
});
