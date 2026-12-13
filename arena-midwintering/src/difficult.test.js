import { describe, it, expect } from 'vitest';
import { isDifficult } from './difficult.js';
import { phrasesFrom } from './writing.js';

describe('isDifficult', () => {
  it('catches hard things, whatever their ending', () => {
    for (const text of ['my father died in May', 'the diagnosis came', 'so much anxiety', 'I LOST my job', 'she passed away', 'after the break-up']) expect(isDifficult(text)).toBe(true);
  });
  it('does not catch words that merely contain one', () => {
    for (const text of ['we walked up the hill', 'a warm swim', 'the diet of gulls', 'new skills this spring', 'the studio was still']) expect(isDifficult(text)).toBe(false);
  });
});

describe('phrasesFrom', () => {
  it('leaves difficult fragments out', () => {
    expect(phrasesFrom('My dad died in spring. The sea was very kind to us.')).toEqual(['The sea was very kind to us']);
  });
});
