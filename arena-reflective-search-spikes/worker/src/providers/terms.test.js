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

describe('joined words', () => {
  const text = 'A slow year of enduring. Drawing with friends and queer elders.';
  it('drops two words from the writing glued together', () => {
    expect(parseTerms(json(['drawingfriends', 'slowenduring', 'queerelders', 'drawing', 'friends', 'elders']), 'x', 10, text))
      .toEqual(['drawing', 'friends', 'elders']);
  });
  it('keeps a compound the person wrote themselves', () => {
    expect(parseTerms(json(['seaside', 'gold', 'salt']), 'x', 3, 'The sea side of the seaside')).toEqual(['seaside', 'gold', 'salt']);
  });
});

describe('buildMessages', () => {
  it('asks for the number wanted', () => {
    expect(buildMessages('x')[1].content).toContain('exactly three');
    expect(buildMessages('x', 10)[0].content).toContain('exactly ten');
  });
});
