import { describe, it, expect } from 'vitest';
import { sampleAt, nearestPoint, clampPoint } from './sample.js';

// A 4 × 1 image: red, green, blue, transparent.
const pixels = { width: 4, height: 1, data: [255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 9, 9, 9, 0] };

describe('sampleAt', () => {
  it('reads the pixel under the point', () => {
    expect(sampleAt(pixels, { x: 0, y: 0 }, 0)).toBe('#ff0000');
    expect(sampleAt(pixels, { x: 0.6, y: 0 }, 0)).toBe('#0000ff');
  });
  it('averages the neighbours and ignores transparent ones', () => {
    expect(sampleAt(pixels, { x: 0.6, y: 0 }, 1)).toBe('#008080');
    expect(sampleAt(pixels, { x: 1, y: 0 }, 0)).toBeNull();
  });
});

describe('nearestPoint', () => {
  it('finds the closest colour and keeps clear of taken spots', () => {
    expect(nearestPoint(pixels, '#00ee00')).toEqual({ x: 0.375, y: 0.5 });
    expect(nearestPoint(pixels, '#00ee00', [{ x: 0.375, y: 0.5 }]).x).not.toBe(0.375);
  });
  it('falls back to the middle of a fully transparent image', () => {
    expect(nearestPoint({ width: 1, height: 1, data: [0, 0, 0, 0] }, '#000000')).toEqual({ x: 0.5, y: 0.5 });
  });
});

describe('clampPoint', () => {
  it('keeps the point on the image', () => {
    expect(clampPoint({ x: -1, y: 2 })).toEqual({ x: 0, y: 1 });
  });
});
