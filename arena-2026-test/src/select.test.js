import { describe, it, expect } from 'vitest';
import {
  onOrAfter, recentChannels, moreChannelsWorthLoading, recentImages, shouldFetchNextPage,
  sample, mulberry32, togglePick, POOL_TARGET, MAX_PAGES_PER_CHANNEL,
} from './select.js';

const ch = (updated_at) => ({ type: 'Channel', updated_at });
const img = (connected_at, type = 'Image') => ({ type, image: {}, connection: { connected_at } });

describe('onOrAfter', () => {
  it('includes the first moment of 2026', () => expect(onOrAfter('2026-01-01T00:00:00Z')).toBe(true));
  it('excludes the last moment of 2025', () => expect(onOrAfter('2025-12-31T23:59:59Z')).toBe(false));
  it('rejects missing dates', () => expect(onOrAfter(null)).toBe(false));
});

describe('channels', () => {
  it('keeps channels updated in 2026', () => {
    expect(recentChannels([ch('2026-03-01T00:00:00Z'), ch('2025-03-01T00:00:00Z')])).toHaveLength(1);
  });
  it('asks for more only while the page ends inside the window', () => {
    const more = { has_more_pages: true };
    expect(moreChannelsWorthLoading([ch('2026-05-01T00:00:00Z')], more)).toBe(true);
    expect(moreChannelsWorthLoading([ch('2025-05-01T00:00:00Z')], more)).toBe(false);
    expect(moreChannelsWorthLoading([ch('2026-05-01T00:00:00Z')], { has_more_pages: false })).toBe(false);
  });
});

describe('images', () => {
  it('keeps Image blocks connected in 2026 only', () => {
    const items = [img('2026-02-01T00:00:00Z'), img('2025-02-01T00:00:00Z'), img('2026-02-01T00:00:00Z', 'Link'), { type: 'Channel' }];
    expect(recentImages(items)).toHaveLength(1);
  });
  it('stops paging at the date boundary, the pool target, or the page cap', () => {
    const base = { items: [img('2026-06-01T00:00:00Z')], meta: { has_more_pages: true }, pageNo: 1, poolSize: 3 };
    expect(shouldFetchNextPage(base)).toBe(true);
    expect(shouldFetchNextPage({ ...base, items: [img('2025-06-01T00:00:00Z')] })).toBe(false);
    expect(shouldFetchNextPage({ ...base, poolSize: POOL_TARGET })).toBe(false);
    expect(shouldFetchNextPage({ ...base, pageNo: MAX_PAGES_PER_CHANNEL })).toBe(false);
    expect(shouldFetchNextPage({ ...base, meta: { has_more_pages: false } })).toBe(false);
  });
});

describe('sample', () => {
  it('picks n distinct items and leaves the input alone', () => {
    const list = Array.from({ length: 30 }, (_, i) => i);
    const out = sample(list, 12, mulberry32(1));
    expect(out).toHaveLength(12);
    expect(new Set(out).size).toBe(12);
    expect(list[0]).toBe(0);
  });
  it('returns everything when there are fewer than n', () => expect(sample([1, 2], 12)).toHaveLength(2));
  it('repeats with the same seed', () => {
    const list = Array.from({ length: 30 }, (_, i) => i);
    expect(sample(list, 12, mulberry32(7))).toEqual(sample(list, 12, mulberry32(7)));
  });
});

describe('togglePick', () => {
  it('adds, removes and caps at three', () => {
    expect(togglePick([], 1)).toEqual([1]);
    expect(togglePick([1], 1)).toEqual([]);
    expect(togglePick([1, 2, 3], 4)).toEqual([1, 2, 3]);
  });
});
