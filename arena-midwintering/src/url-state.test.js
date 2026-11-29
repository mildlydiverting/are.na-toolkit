import { describe, it, expect } from 'vitest';
import { URL_STATE, quantiseColours, encodeColours, decodeColours, parseState, serialiseState } from './url-state.js';

const colours = Array.from({ length: 16 }, (_, i) => ({
  hex: '#' + ((i * 977 + 4096) % 0xffffff).toString(16).padStart(6, '0'),
  proportion: 1 / (i + 2),
}));

describe('quantiseColours', () => {
  it('gives whole-percent shares of the combined total', () => {
    const q = quantiseColours(colours);
    q.forEach(c => expect(Math.abs(c.proportion * 100 - Math.round(c.proportion * 100))).toBeLessThan(1e-9));
    const sum = q.reduce((s, c) => s + c.proportion, 0);
    expect(Math.abs(sum - 1)).toBeLessThan(0.1);
  });
  it('keeps hex and role, and treats bad proportions as zero', () => {
    const q = quantiseColours([{ hex: '#aabbcc', proportion: NaN, role: 'vibrant' }, { hex: '#112233', proportion: 1 }]);
    expect(q[0]).toMatchObject({ hex: '#aabbcc', role: 'vibrant', proportion: 0 });
    expect(q[1].proportion).toBe(1);
  });
  it('shares equally if nothing has a proportion', () => {
    expect(quantiseColours([{ hex: '#000000' }, { hex: '#ffffff' }]).map(c => c.proportion)).toEqual([0.5, 0.5]);
  });
});

describe('colours round trip', () => {
  it('encodes as lowercase hex.percent without the hash', () => {
    expect(encodeColours([{ hex: '#E4572E', proportion: 0.21 }, { hex: '#29335c', proportion: 0.14 }])).toBe('e4572e.21,29335c.14');
  });
  it('decodes what it encodes, once quantised', () => {
    const q = quantiseColours(colours);
    const back = decodeColours(encodeColours(q));
    expect(back.map(c => c.hex)).toEqual(q.map(c => c.hex));
    back.forEach((c, i) => expect(c.proportion).toBeCloseTo(q[i].proportion, 10));
  });
  it('is about 160 characters for 16 colours', () => {
    expect(encodeColours(quantiseColours(colours)).length).toBeLessThan(170);
  });
  it('refuses to encode bad input', () => {
    expect(encodeColours([])).toBeNull();
    expect(encodeColours([{ hex: 'nope', proportion: 0.5 }])).toBeNull();
    expect(encodeColours([{ hex: '#aabbcc', proportion: 2 }])).toBeNull();
    expect(encodeColours(Array(URL_STATE.maxColours + 1).fill({ hex: '#aabbcc', proportion: 0.01 }))).toBeNull();
  });
  it('rejects malformed or oversized lists on decode', () => {
    for (const bad of ['', 'zzzzzz.10', 'e4572e', 'e4572e.', 'e4572e.101', 'e4572e.-1', 'e4572e.1.2', '#e4572e.10', 'e4572e.10,', 'e4572e.1000']) {
      expect(decodeColours(bad), bad).toBeNull();
    }
    expect(decodeColours(Array(URL_STATE.maxColours + 1).fill('aabbcc.1').join(','))).toBeNull();
    expect(decodeColours(Array(URL_STATE.maxColours).fill('aabbcc.1').join(','))).toHaveLength(URL_STATE.maxColours);
    expect(decodeColours(null)).toBeNull();
  });
});

describe('parseState', () => {
  it('is empty with no state, whatever else is there', () => {
    expect(parseState('')).toEqual({ kind: 'empty' });
    expect(parseState('?theme=dusk')).toEqual({ kind: 'empty' });
    expect(parseState('?view=full')).toEqual({ kind: 'empty' });
  });
  it('reads a lone block (the old ?block= link)', () => {
    expect(parseState('?block=44858120')).toEqual({ kind: 'block', block: '44858120', seed: null });
    expect(parseState('?block=44858120&seed=7')).toEqual({ kind: 'block', block: '44858120', seed: 7 });
  });
  it('reads a full bookmark', () => {
    const s = parseState('?block=44858120&seed=3141&c=e4572e.21,29335c.14&view=full&theme=dusk');
    expect(s).toEqual({
      kind: 'bookmark', block: '44858120', seed: 3141, full: true,
      colours: [{ hex: '#e4572e', proportion: 0.21 }, { hex: '#29335c', proportion: 0.14 }],
    });
  });
  it('treats a missing seed as null and only view=full as full', () => {
    expect(parseState('?block=1&c=aabbcc.5')).toMatchObject({ kind: 'bookmark', seed: null, full: false });
    expect(parseState('?block=1&c=aabbcc.5&view=wide').full).toBe(false);
  });
  it('is invalid for anything wrong or half there', () => {
    const bad = [
      '?block=abc', '?block=', '?block=12.5', '?block=1234567890123', '?c=aabbcc.5', '?seed=5',
      '?block=1&seed=-3', '?block=1&seed=1.5', '?block=1&seed=abc', '?block=1&seed=99999999999',
      '?block=1&c=', '?block=1&c=zzzzzz.5', '?block=1&c=aabbcc.500',
      '?block=1&c=' + Array(21).fill('aabbcc.1').join(','),
    ];
    bad.forEach(q => expect(parseState(q), q).toEqual({ kind: 'invalid' }));
  });
  it('accepts a seed up to the limit', () => {
    expect(parseState(`?block=1&seed=${URL_STATE.maxSeed}`).seed).toBe(URL_STATE.maxSeed);
    expect(parseState(`?block=1&seed=${URL_STATE.maxSeed + 1}`)).toEqual({ kind: 'invalid' });
  });
  it('ignores the leading question mark being absent', () => {
    expect(parseState('block=9').kind).toBe('block');
    expect(parseState(undefined)).toEqual({ kind: 'empty' });
  });
});

describe('serialiseState', () => {
  const q = quantiseColours(colours);
  it('round-trips through parseState', () => {
    const search = serialiseState({ block: '44858120', seed: 3141, colours: q, full: true, theme: 'dusk' });
    const back = parseState(search);
    expect(back).toMatchObject({ kind: 'bookmark', block: '44858120', seed: 3141, full: true });
    expect(back.colours.map(c => c.hex)).toEqual(q.map(c => c.hex));
    expect(search).toContain('theme=dusk');
  });
  it('writes commas as they are', () => {
    expect(serialiseState({ block: 1, seed: 2, colours: [{ hex: '#aabbcc', proportion: 0.5 }, { hex: '#112233', proportion: 0.5 }] }))
      .toBe('?block=1&seed=2&c=aabbcc.50,112233.50');
  });
  it('leaves out what is missing or invalid', () => {
    expect(serialiseState({})).toBe('');
    expect(serialiseState({ theme: 'dusk' })).toBe('?theme=dusk');
    expect(serialiseState({ block: 'x', seed: 1, colours: q })).toBe('');
    expect(serialiseState({ block: 5, seed: -1, colours: [{ hex: 'bad', proportion: 1 }] })).toBe('?block=5');
    expect(serialiseState({ block: 5, theme: 'a b&c=d' })).toBe('?block=5');
  });
  it('only asks for full view when there are colours to show', () => {
    expect(serialiseState({ block: 5, full: true })).toBe('?block=5');
  });
  it('never carries a wish or any other key', () => {
    const search = serialiseState({ block: 5, seed: 1, colours: q, wish: 'secret' });
    expect(search).not.toContain('secret');
    expect(search).not.toContain('wish');
  });
});
