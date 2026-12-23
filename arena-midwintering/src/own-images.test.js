import { describe, it, expect } from 'vitest';
import { mentions, ownMatches, wideSample, chooseImages, OWN_SHARE } from './own-images.js';

const block = (id, title = '', over = {}) => ({ id, type: 'Image', title, visibility: 'public', state: 'available', image: { src: `https://example.test/${id}.jpg`, width: 900, height: 900 }, ...over });
const many = (from, n, title) => Array.from({ length: n }, (_, i) => block(from + i, title));
const ids = (images) => images.map(i => i.id);

describe('mentions', () => {
  it('looks in the title, description and alt text, from the start of a word', () => {
    expect(mentions(block(1, 'Drawings of a marsh'), 'drawing')).toBe(true);
    expect(mentions(block(1, 'Heart'), 'art')).toBe(false);
    expect(mentions(block(1, 'Heart art'), 'art')).toBe(true);
    expect(mentions(block(1, '', { description: { plain: 'Cold SEA' } }), 'sea')).toBe(true);
    expect(mentions(block(1, '', { image: { alt_text: 'the year’s end' } }), "year's")).toBe(true);
    expect(mentions(block(1, null), 'sea')).toBe(false);
  });
});

describe('ownMatches', () => {
  it('groups their images by word', () => {
    expect(ownMatches([block(1, 'sea'), block(2, 'marsh')], ['marsh', 'dawn'])).toEqual([{ word: 'marsh', blocks: [block(2, 'marsh')] }, { word: 'dawn', blocks: [] }]);
  });
});

describe('wideSample', () => {
  it('takes one from each stretch, so the whole year is there', () => {
    const got = ids(wideSample(many(0, 100), 5, () => 0.5));
    expect(got).toEqual([10, 30, 50, 70, 90]);
    expect(wideSample(many(0, 3), 5)).toHaveLength(3);
  });
});

describe('chooseImages', () => {
  const words = ['sea'];
  it('puts their own matches first, and leaves room for everyone else’s', () => {
    const out = chooseImages({ words, year: many(0, 40, 'sea'), everyone: [{ word: 'sea', blocks: many(100, 40) }] });
    expect(out).toHaveLength(25);
    expect(ids(out).filter(id => id < 100)).toHaveLength(OWN_SHARE);
    expect(ids(out).slice(0, OWN_SHARE).every(id => id < 100)).toBe(true);
  });
  it('without search, gives their matches and then a spread of their year', () => {
    const out = chooseImages({ words, year: [...many(0, 300), ...many(500, 3, 'sea')] });
    expect(out).toHaveLength(25);
    expect(ids(out).slice(0, 3)).toEqual([500, 501, 502]);
    expect(Math.max(...ids(out).slice(3)) - Math.min(...ids(out).slice(3))).toBeGreaterThan(200);
  });
  it('never repeats an image that turns up in more than one list', () => {
    const same = block(1, 'sea');
    expect(ids(chooseImages({ words, year: [same, same], mine: [{ word: 'sea', blocks: [same] }], everyone: [{ word: 'sea', blocks: [same, block(2)] }] }))).toEqual([1, 2]);
  });
  it('leaves out private and tiny images', () => {
    expect(chooseImages({ words, year: [block(1, 'sea', { visibility: 'private' }), block(2, 'x', { image: { src: 's', width: 100, height: 900 } })] })).toEqual([]);
  });
});
