import { describe, it, expect } from 'vitest';
import { scatterPosition, slotFor } from './arriving.js';

describe('scatterPosition', () => {
  it('keeps every slot near an edge', () => {
    for (let slot = 0; slot < 12; slot++) {
      for (const r of [0, 0.5, 0.999]) {
        const { x, y } = scatterPosition(slot, () => r);
        expect(Math.min(x, 1 - x, y, 1 - y)).toBeLessThanOrEqual(0.1);
      }
    }
  });
  it('gives each side its share', () => {
    const at = (slot) => scatterPosition(slot, () => 0.5);
    expect(at(1).y).toBeLessThan(0.1);      // top
    expect(at(4).x).toBeGreaterThan(0.9);   // right
    expect(at(7).y).toBeGreaterThan(0.9);   // bottom
    expect(at(10).x).toBeLessThan(0.1);     // left
  });
});

describe('slotFor', () => {
  it('uses every slot once, never a neighbour next', () => {
    const slots = Array.from({ length: 12 }, (_, i) => slotFor(i));
    expect(new Set(slots).size).toBe(12);
    slots.slice(1).forEach((s, i) => expect(Math.abs(s - slots[i])).toBeGreaterThan(1));
  });
});
