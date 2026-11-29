import { describe, it, expect, afterEach } from 'vitest';
import { buildColours, extractColours, EXTRACT_SETTINGS, MAX_COLOURS } from './colours.js';

describe('buildColours', () => {
  const base = [
    { rgb: [255, 0, 0], proportion: 0.6 },
    { rgb: [0, 0, 255], proportion: 0.4 },
  ];
  const semantic = [
    { role: 'Vibrant', hex: '#ff1111', tc: '#fff', proportion: 0.7 },
    { role: 'Muted', hex: '#223344', tc: '#fff', proportion: 0.3 },
  ];

  it('lists the base colours, then the semantic ones', () => {
    expect(buildColours(base, semantic)).toEqual([
      { hex: '#ff0000', proportion: 0.6 },
      { hex: '#0000ff', proportion: 0.4 },
      { hex: '#ff1111', proportion: 0.7, role: 'Vibrant' },
      { hex: '#223344', proportion: 0.3, role: 'Muted' },
    ]);
  });

  it('copes with fewer than six semantic colours, or none', () => {
    expect(buildColours(base, semantic.slice(0, 1))).toHaveLength(3);
    expect(buildColours(base, [])).toHaveLength(2);
    expect(buildColours(base, undefined)).toHaveLength(2);
  });

  it('copes with nothing at all', () => {
    expect(buildColours([], [])).toEqual([]);
    expect(buildColours(undefined, undefined)).toEqual([]);
  });

  it('never returns more than 16', () => {
    const many = Array.from({ length: 12 }, () => ({ rgb: [1, 2, 3], proportion: 1 / 12 }));
    const six = Array.from({ length: 6 }, (_, i) => ({ role: `R${i}`, hex: '#010203', proportion: 1 / 6 }));
    expect(buildColours(many, six)).toHaveLength(MAX_COLOURS);
  });
});

describe('extractColours', () => {
  const had = Object.prototype.hasOwnProperty.call(globalThis, 'ColorThief');
  const before = globalThis.ColorThief;
  afterEach(() => { if (had) globalThis.ColorThief = before; else delete globalThis.ColorThief; });

  const swatch = (rgb) => ({ color: { array: () => rgb, textColor: '#000000' } });

  it('asks Color Thief for 10 colours at high quality, then adds the swatches', () => {
    let asked;
    globalThis.ColorThief = {
      getPaletteSync: (img, opts) => {
        asked = opts;
        return [
          { array: () => [200, 10, 10], population: 75 },
          { array: () => [10, 10, 200], population: 25 },
        ];
      },
      getSwatchesSync: () => ({ Vibrant: swatch([201, 11, 11]) }),
    };
    const out = extractColours({});
    expect(asked.colorCount).toBe(10);
    expect(asked.quality).toBe(1);
    expect(EXTRACT_SETTINGS.quality).toBe('hi');
    expect(out.map(c => c.hex)).toEqual(['#c80a0a', '#0a0ac8', '#c90b0b']);
    expect(out[2].role).toBe('Vibrant');
    expect(out[0].proportion).toBeCloseTo(0.75);
  });
});
