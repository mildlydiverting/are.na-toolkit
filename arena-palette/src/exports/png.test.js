import { describe, it, expect } from 'vitest';
import { barsRowCells, dotsLayout, buildRendererData, buildDotSequence, starItems, starsLayout, STARS } from './png.js';

const ramp = (markerIndex) => ({ steps: ['#eeeeee', '#cccccc', '#aaaaaa', '#888888', '#666666', '#444444', '#222222'], markerIndex });
const state = {
  image:    { id: 123, blockUrl: 'https://www.are.na/block/123' },
  palette:  [{ hex: '#a46053', proportion: 0.5 }, { hex: '#433932', proportion: 0.3 }, { hex: '#c2ad8f', proportion: 0.2 }],
  semantic: [{ role: 'Vibrant', hex: '#ff0000', proportion: 0.6 }, { role: 'DarkMuted', hex: '#222222', proportion: 0.4 }],
  ramps:    [ramp(2), ramp(3), ramp(4)],
};

describe('barsRowCells', () => {
  it('fills v1’s grid (100 to 570) with equal cells and 10 px gaps', () => {
    const cells = barsRowCells(7);
    expect(cells[0][0]).toBe(100);
    const [x, w] = cells.at(-1);
    expect(x + w).toBe(570);
    cells.slice(1).forEach(([x1], j) => expect(x1 - (cells[j][0] + cells[j][1])).toBeGreaterThanOrEqual(9));
  });
  it('draws base only as one full-width bar', () => {
    expect(barsRowCells(1)).toEqual([[100, 470]]);
  });
});

describe('dotsLayout', () => {
  it('keeps v1’s grid up to 100 dots', () => {
    const l = dotsLayout(90);
    expect(l.r).toBe(30);
    expect(l.centre(0)).toEqual({ x: 150, y: 150 });
    expect(l.centre(89)).toEqual({ x: 1050, y: 950 });
  });
  it('fits more dots inside the 1000 px field', () => {
    const l = dotsLayout(138);
    const last = l.centre(137);
    expect(last.y + l.r).toBeLessThanOrEqual(1100);
  });
});

describe('buildRendererData', () => {
  it('turns ramps darkest first and records where the base sits', () => {
    const d = buildRendererData(state);
    expect(d.palette[0].tones[0]).toBe('#222222');
    expect(d.palette.map(c => c.baseIndex)).toEqual([4, 3, 2]);
    expect(d.seed).toBe(123);
  });
  it('has no tones for base colours only', () => {
    const d = buildRendererData({ ...state, ramps: null });
    expect(d.palette.every(c => c.tones === null)).toBe(true);
    expect(buildDotSequence(d.palette, d.semantic)).toHaveLength(3 + 2);
  });
});

describe('stars', () => {
  const d = buildRendererData(state);
  it('has one star per colour, the base not repeated from its ramp', () => {
    expect(starItems(d)).toHaveLength(3 * 7 + 2);
  });
  it('lands the same way for the same seed', () => {
    expect(starsLayout(starItems(d), d.seed)).toEqual(starsLayout(starItems(d), d.seed));
  });
  it('keeps every star inside the field', () => {
    const { x, y, w, h } = STARS.field;
    starsLayout(starItems(d), d.seed).forEach(s => {
      const r = s.h * 0.45;
      expect(s.x - r).toBeGreaterThanOrEqual(x);
      expect(s.x + r).toBeLessThanOrEqual(x + w);
      expect(s.y - r).toBeGreaterThanOrEqual(y);
      expect(s.y + r).toBeLessThanOrEqual(y + h);
    });
  });
  it('makes stars bigger when there are fewer colours', () => {
    const few  = starsLayout(starItems(buildRendererData({ ...state, ramps: null, semantic: [] })), 1);
    const many = starsLayout(starItems(d), 1);
    expect(few[0].h).toBeGreaterThan(many[0].h);
  });
});
