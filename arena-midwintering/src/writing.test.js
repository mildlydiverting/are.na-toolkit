import { describe, it, expect } from 'vitest';
import { NUDGES, wordCount, nudgeFor, phrasesFrom, hasWriting, writingDocument } from './writing.js';

describe('nudgeFor', () => {
  it('moves on with the writing and with pauses, and goes round', () => {
    expect(nudgeFor(NUDGES.back, 0)).toBe(NUDGES.back[0]);
    expect(nudgeFor(NUDGES.back, 15)).toBe(NUDGES.back[1]);
    expect(nudgeFor(NUDGES.back, 0, 2)).toBe(NUDGES.back[2]);
    expect(nudgeFor(NUDGES.back, 15 * NUDGES.back.length)).toBe(NUDGES.back[0]);
  });
});

describe('wordCount', () => {
  it('counts words', () => {
    expect(wordCount('  two\n words ')).toBe(2);
    expect(wordCount('')).toBe(0);
  });
});

describe('phrasesFrom', () => {
  it('keeps short whole fragments', () => {
    expect(phrasesFrom('The sea was very loud. Yes. We walked home slowly, in the dark')).toEqual(['The sea was very loud', 'We walked home slowly', 'in the dark']);
  });
  it('spreads its pick across a long piece', () => {
    const text = Array.from({ length: 20 }, (_, i) => `this is line ${i}`).join('. ');
    expect(phrasesFrom(text, 4)).toEqual(['this is line 0', 'this is line 5', 'this is line 10', 'this is line 15']);
  });
});

describe('writingDocument', () => {
  const date = new Date('2026-12-21T12:00:00Z');
  it('holds each thing that was written, and leaves out the rest', () => {
    expect(writingDocument({ back: 'Sea swims.', words: ['sea', '', 'salt'], wish: 'Warmth.', date }))
      .toBe('# Midwintering, 21 December 2026\n\n## Looking back\n\nSea swims.\n\n## Your words\n\nsea, salt\n\n## Your wish\n\nWarmth.\n');
  });
  it('knows whether there is anything to lose', () => {
    expect(hasWriting({ back: ' ' })).toBe(false);
    expect(hasWriting({ ahead: 'x' })).toBe(true);
  });
});
