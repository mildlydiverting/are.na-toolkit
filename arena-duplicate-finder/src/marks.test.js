import { describe, it, expect } from 'vitest';
import { dupeOfMark, parseNotDupeIds, notDupeIdsOf, addNotDupeIds, removeNotDupeIds } from './marks.js';

describe('dupeOfMark', () => {
  it('reads the mdtk_ key, then the old one', () => {
    expect(dupeOfMark({ metadata: { mdtk_dupe_of: 5 } })).toBe(5);
    expect(dupeOfMark({ metadata: { dupe_of: 6 } })).toBe(6);
    expect(dupeOfMark({ metadata: { mdtk_dupe_of: 5, dupe_of: 6 } })).toBe(5);
    expect(dupeOfMark({ metadata: null })).toBeNull();
    expect(dupeOfMark({})).toBeNull();
  });
});

describe('parseNotDupeIds', () => {
  it('reads a JSON array string, a bare number or an array', () => {
    expect(parseNotDupeIds('[1,2]')).toEqual([1, 2]);
    expect(parseNotDupeIds('["3"]')).toEqual([3]);
    expect(parseNotDupeIds(4)).toEqual([4]);
    expect(parseNotDupeIds([5, 5])).toEqual([5]);
  });
  it('treats anything else as empty', () => {
    expect(parseNotDupeIds(undefined)).toEqual([]);
    expect(parseNotDupeIds('nonsense')).toEqual([]);
    expect(parseNotDupeIds('{"a":1}')).toEqual([]);
    expect(parseNotDupeIds('["x"]')).toEqual([]);
  });
  it('reads it off a block', () => {
    expect(notDupeIdsOf({ metadata: { mdtk_dupe_not: '[7]' } })).toEqual([7]);
    expect(notDupeIdsOf({})).toEqual([]);
  });
});

describe('addNotDupeIds / removeNotDupeIds', () => {
  it('adds only new ids and says which', () => {
    expect(addNotDupeIds('[1]', [1, 2, 2])).toEqual({ value: '[1,2]', added: [2] });
    expect(addNotDupeIds(undefined, [3])).toEqual({ value: '[3]', added: [3] });
  });
  it('refuses a list longer than are.na allows', () => {
    const many = Array.from({ length: 300 }, (_, i) => 10000000 + i);
    expect(() => addNotDupeIds(undefined, many)).toThrow(/2000 characters/);
  });
  it('removes ids, and gives null when the list is empty', () => {
    expect(removeNotDupeIds('[1,2,3]', [2])).toBe('[1,3]');
    expect(removeNotDupeIds('[1]', [1])).toBeNull();
    expect(removeNotDupeIds(undefined, [1])).toBeNull();
  });
});
