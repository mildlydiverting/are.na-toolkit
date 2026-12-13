import { describe, it, expect } from 'vitest';
import { parseTerms } from './terms.js';
import { buildMessages } from './prompt.js';

const json = (terms) => JSON.stringify({ terms });

describe('parseTerms', () => {
  it('still wants exactly three by default', () => {
    expect(parseTerms(json(['Sea', 'gold', 'gulls']))).toEqual(['sea', 'gold', 'gulls']);
    expect(() => parseTerms(json(['sea', 'gold']))).toThrow();
    expect(() => parseTerms(json(['sea', 'gold', 'new year']))).toThrow();
  });
  it('keeps the usable ones when asked for ten', () => {
    expect(parseTerms(json(['sea', 'new year', 'gold', 'sea', 'gulls', 'salt']), 'x', 10)).toEqual(['sea', 'gold', 'gulls', 'salt']);
    expect(() => parseTerms(json(['sea', 'new year']), 'x', 10)).toThrow();
  });
});

describe('buildMessages', () => {
  it('asks for the number wanted', () => {
    expect(buildMessages('x')[1].content).toContain('exactly three');
    expect(buildMessages('x', 10)[0].content).toContain('exactly ten');
  });
});
