import { describe, it, expect } from 'vitest';
import { glowSpots } from './backdrop.js';

const colours = [{ hex: '#111111', proportion: 0.1 }, { hex: '#222222', proportion: 0.7 }, { hex: '#333333', proportion: 0.2 }];

describe('glowSpots', () => {
  it('uses the biggest colours first, on screen', () => {
    const spots = glowSpots(colours, 5, 2);
    expect(spots.map(s => s.hex)).toEqual(['#222222', '#333333']);
    for (const s of spots) { expect(s.x).toBeGreaterThanOrEqual(0); expect(s.x).toBeLessThan(1); }
  });
  it('is the same for the same seed', () => { expect(glowSpots(colours, 5)).toEqual(glowSpots(colours, 5)); });
});
