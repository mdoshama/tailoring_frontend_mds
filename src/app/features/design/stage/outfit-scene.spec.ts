import { Layer, Scene } from '../jacket-designer/render/jacket-scene';
import { placeAt, placed, together } from './outfit-scene';

const layer = (vol = 0): Layer => ({
  draw: () => undefined, mat: { base: [0, 0, 0], accent: [0, 0, 0], pattern: 0, threads: 30, fuzz: 0, sheen: 0, spec: 0, gloss: 0 },
  vol, shape: [1, 1, 1], grain: [0, 300, 300], edge: 1, detail: [0, 0, 0], thread: [0, 0, 0], tint: 1, drape: 0,
  folds: [{ x: 300, y: 100, angle: 0, length: 10, width: 4, amp: 1 }],
});
const scene = (count: number, log: string[] = [], name = ''): Scene => ({
  layers: Array.from({ length: count }, () => layer()),
  volumes: [() => undefined],
  buttons: [{ x: 300, y: 200, r: 5, squash: 1 }],
  button: { base: [0, 0, 0], rim: [0, 0, 0], thread: [0, 0, 0], style: 0 },
  details: () => { log.push(name); },
});

describe('several garments in one picture', () => {
  it('makes a garment smaller and moves it', () => {
    const s = placed(scene(1), { scale: 0.5, dx: 150, dy: 40 });
    expect(s.buttons[0]).toEqual({ x: 300, y: 140, r: 2.5, squash: 1 });
    expect(s.layers[0].grain).toEqual([0, 300, 190]);
    expect(s.layers[0].folds?.[0]).toMatchObject({ x: 300, y: 90, length: 5, width: 2 });
  });

  it('puts a garment\'s corner where it is asked to', () => {
    expect(placeAt({ x0: 100, y0: 50, x1: 300, y1: 250 }, 0.5, 80, 20)).toEqual({ scale: 0.5, dx: 30, dy: -5 });
  });

  it('keeps every garment\'s pieces, buttons and stitching, each on its own body', () => {
    const log: string[] = [];
    const all = together(scene(2, log, 'jacket'), scene(1, log, 'trousers'));
    expect(all.layers.map((l) => l.vol)).toEqual([0, 0, 1]);
    expect(all.volumes.length).toBe(2);
    expect(all.buttons.length).toBe(2);
    all.details({} as CanvasRenderingContext2D);
    expect(log).toEqual(['jacket', 'trousers']);
  });
});
