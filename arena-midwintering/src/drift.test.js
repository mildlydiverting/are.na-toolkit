import { describe, it, expect } from 'vitest';
import { DRIFT, driftField, starAt, copiesFor, entranceAlpha } from './drift.js';

// 16 colours with different weights, like a real extraction (10 base + 6 semantic).
const colours = Array.from({ length: 16 }, (_, i) => ({
  hex: '#' + (i * 15).toString(16).padStart(2, '0').repeat(3),
  proportion: 1 / (i + 2),
}));
const SQUARE = { width: 800, height: 800 };
const WIDE = { width: 1600, height: 900 };
const field = (opts = {}) => driftField({ colours, seed: 3141, ...SQUARE, ...opts });
const seeds = [1, 7, 42, 3141, 99999];

describe('driftField: determinism', () => {
  it('gives the same field for the same seed, and a different one for another', () => {
    expect(field()).toEqual(field());
    expect(field({ seed: 1 })).not.toEqual(field({ seed: 2 }));
  });
});

describe('driftField: star count', () => {
  it('has one star per colour on a square', () => {
    expect(field()).toHaveLength(16);
    expect(copiesFor(800, 800)).toBe(1);
  });
  it('has about two per colour on 16:9', () => {
    expect(copiesFor(1600, 900)).toBe(2);
    expect(field(WIDE)).toHaveLength(32);
  });
  it('never has fewer than one per colour, and treats tall and wide alike', () => {
    expect(copiesFor(800, 850)).toBe(1);
    expect(copiesFor(100, 100)).toBe(1);
    expect(copiesFor(400, 900)).toBe(copiesFor(900, 400));
  });
});

describe('driftField: whole-number motion', () => {
  it('gives every star a laps value from LAPS and whole sway and wobble cycles', () => {
    seeds.forEach(seed => field({ seed }).forEach(s => {
      expect(DRIFT.LAPS).toContain(s.laps);
      expect(Number.isInteger(s.laps)).toBe(true);
      expect(DRIFT.cycles).toContain(s.swayCycles);
      expect(DRIFT.cycles).toContain(s.wobbleCycles);
    }));
  });
});

describe('starAt: the loop closes', () => {
  it('puts every star in the same place one period later', () => {
    const times = [0.37, 1.9, 5.123, 11.5, 17.77, 23.6];
    [SQUARE, WIDE].forEach(size => {
      const opts = { ...size, T: DRIFT.T };
      field(size).forEach(s => times.forEach(t => {
        const a = starAt(s, t, opts), b = starAt(s, t + DRIFT.T, opts), c = starAt(s, t + 5 * DRIFT.T, opts);
        [b, c].forEach(p => {
          expect(p.x).toBeCloseTo(a.x, 6);
          expect(p.y).toBeCloseTo(a.y, 6);
          expect(p.rotation).toBeCloseTo(a.rotation, 6);
        });
      }));
    });
  });
  it('works for negative times too', () => {
    const s = field()[0];
    const a = starAt(s, -3.3, { ...SQUARE, T: DRIFT.T }), b = starAt(s, -3.3 + DRIFT.T, { ...SQUARE, T: DRIFT.T });
    expect(b.y).toBeCloseTo(a.y, 6);
  });
  it('keeps every star inside its travel range: from fully above to fully below the canvas', () => {
    field().forEach(s => {
      for (let t = 0; t < DRIFT.T; t += 0.7) {
        const { y } = starAt(s, t, { ...SQUARE, T: DRIFT.T });
        expect(y).toBeGreaterThanOrEqual(-s.h / 2 - 1e-9);
        expect(y).toBeLessThanOrEqual(SQUARE.height + s.h / 2 + 1e-9);
      }
    });
  });
  it('falls: a star lower down later in the loop, until it wraps', () => {
    const s = field()[0];
    const y0 = starAt(s, 0, { ...SQUARE, T: DRIFT.T }).y;
    const y1 = starAt(s, 0.1, { ...SQUARE, T: DRIFT.T }).y;
    expect(y1 > y0 || y1 < y0 - SQUARE.height / 2).toBe(true);   // moved down, or wrapped to the top
  });
});

describe('depth', () => {
  it('draws far stars first: depth never decreases through the draw order', () => {
    seeds.forEach(seed => {
      const ds = field({ seed }).map(s => s.d);
      ds.forEach((d, i) => { if (i) expect(d).toBeGreaterThanOrEqual(ds[i - 1]); });
    });
  });
  it('keeps depth in 0 to 1', () => {
    field().forEach(s => { expect(s.d).toBeGreaterThanOrEqual(0); expect(s.d).toBeLessThanOrEqual(1); });
  });
  it('makes nearer stars fall faster, on average', () => {
    seeds.forEach(seed => {
      [SQUARE, WIDE].forEach(size => {
        const stars = field({ seed, ...size });
        const half = Math.floor(stars.length / 2);
        const mean = (list) => list.reduce((a, s) => a + s.laps, 0) / list.length;
        expect(mean(stars.slice(half))).toBeGreaterThan(mean(stars.slice(0, half)));
      });
    });
  });
  it('sways and wobbles more the nearer a star is (relative to its size)', () => {
    const stars = field();
    const far = stars[0], near = stars[stars.length - 1];
    expect(near.swayAmp / near.h).toBeGreaterThan(far.swayAmp / far.h);
    expect(near.wobbleAmp).toBeGreaterThan(far.wobbleAmp);
  });
});

describe('sizes', () => {
  it('orders star size by colour weight', () => {
    const weighted = [0.5, 0.3, 0.15, 0.05].map((p, i) => ({ hex: `#0${i}0000`, proportion: p }));
    seeds.forEach(seed => {
      const h = [];
      driftField({ colours: weighted, seed, ...SQUARE }).forEach(s => { h[s.colourIndex] = s.h; });
      for (let i = 1; i < h.length; i++) expect(h[i]).toBeLessThan(h[i - 1]);
    });
  });
  it('stays within the min and max star height', () => {
    seeds.forEach(seed => [SQUARE, WIDE].forEach(size => {
      const side = Math.min(size.width, size.height);
      field({ seed, ...size }).forEach(s => {
        expect(s.h).toBeGreaterThanOrEqual(DRIFT.minH * side - 1e-9);
        expect(s.h).toBeLessThanOrEqual(DRIFT.maxH * side + 1e-9);
      });
    }));
  });
  it('covers about 30% of the square when the weights are even', () => {
    const even = Array.from({ length: 16 }, (_, i) => ({ hex: '#123456', proportion: 1 }));
    const stars = driftField({ colours: even, seed: 5, ...SQUARE });
    const area = stars.reduce((a, s) => a + s.w * s.h, 0);
    expect(area / (800 * 800)).toBeCloseTo(DRIFT.coverage, 1);
  });
  it('scales with the canvas, not the colours', () => {
    const small = field({ width: 400, height: 400 }), big = field();
    small.forEach((s, i) => expect(s.h * 2).toBeCloseTo(big[i].h, 6));
  });
});

describe('odd input', () => {
  const noNaN = (stars) => stars.forEach(s => {
    ['h', 'w', 'd', 'x0', 'phase0', 'swayAmp', 'wobbleAmp', 'rot0'].forEach(key => expect(Number.isNaN(s[key])).toBe(false));
    const p = starAt(s, 4.2, { ...SQUARE, T: DRIFT.T });
    ['x', 'y', 'rotation'].forEach(key => expect(Number.isNaN(p[key])).toBe(false));
  });
  it('copes with a zero weight', () => {
    const stars = driftField({ colours: [{ hex: '#000000', proportion: 0 }, { hex: '#ffffff', proportion: 1 }], seed: 1, ...SQUARE });
    expect(stars).toHaveLength(2);
    noNaN(stars);
  });
  it('copes with every weight being zero, missing or bad', () => {
    const stars = driftField({ colours: [{ hex: '#000000', proportion: 0 }, { hex: '#ffffff' }, { hex: '#888888', proportion: NaN }], seed: 1, ...SQUARE });
    expect(stars).toHaveLength(3);
    noNaN(stars);
  });
  it('copes with a single colour', () => {
    const stars = driftField({ colours: [{ hex: '#336699', proportion: 1 }], seed: 1, ...SQUARE });
    expect(stars).toHaveLength(1);
    noNaN(stars);
  });
  it('gives no stars for no colours or an empty canvas', () => {
    expect(driftField({ colours: [], seed: 1, ...SQUARE })).toEqual([]);
    expect(driftField({ colours: undefined, seed: 1, ...SQUARE })).toEqual([]);
    expect(driftField({ colours, seed: 1, width: 0, height: 800 })).toEqual([]);
  });
  it('keeps the colour and role on each star', () => {
    const stars = driftField({ colours: [{ hex: '#aa0000', proportion: 1, role: 'Vibrant' }], seed: 1, ...SQUARE });
    expect(stars[0].hex).toBe('#aa0000');
    expect(stars[0].role).toBe('Vibrant');
  });
});

describe('entranceAlpha', () => {
  const timing = { spread: 8, fade: 4 };
  it('starts with nothing showing and ends with everything', () => {
    for (let i = 0; i < 16; i++) {
      expect(entranceAlpha(i, 16, 0, timing)).toBe(0);
      expect(entranceAlpha(i, 16, 12, timing)).toBe(1);
    }
  });
  it('brings them in at different moments', () => {
    const at = Array.from({ length: 16 }, (_, i) => entranceAlpha(i, 16, 4, timing));
    expect(new Set(at).size).toBeGreaterThan(5);
  });
});
