import { describe, it, expect } from 'vitest';
import {
  rgbToHex, hexToRgb, rgbToHsl, textColour,
} from './colour.js';

describe('hex and RGB', () => {
  it('pads single digits and lower-cases', () => {
    expect(rgbToHex([0, 5, 255])).toBe('#0005ff');
    expect(rgbToHex([171, 205, 239])).toBe('#abcdef');
  });
  it('round-trips', () => {
    expect(hexToRgb('#c8b45a')).toEqual([200, 180, 90]);
    expect(hexToRgb(rgbToHex([1, 2, 3]))).toEqual([1, 2, 3]);
  });
  it('accepts hex without the #', () => {
    expect(hexToRgb('ff0000')).toEqual([255, 0, 0]);
  });
});

describe('HSL', () => {
  it('converts the primaries and greys', () => {
    expect(rgbToHsl([255, 0, 0])).toEqual([0, 100, 50]);
    expect(rgbToHsl([0, 255, 0])).toEqual([120, 100, 50]);
    expect(rgbToHsl([0, 0, 255])).toEqual([240, 100, 50]);
    expect(rgbToHsl([128, 128, 128])).toEqual([0, 0, 50]);
    expect(rgbToHsl([0, 0, 0])).toEqual([0, 0, 0]);
    expect(rgbToHsl([255, 255, 255])).toEqual([0, 0, 100]);
  });
});

describe('textColour', () => {
  it('picks dark text on light colours and light text on dark', () => {
    expect(textColour([250, 250, 250])).toBe('#1a1814');
    expect(textColour([10, 10, 10])).toBe('#f5f3ef');
  });
});
