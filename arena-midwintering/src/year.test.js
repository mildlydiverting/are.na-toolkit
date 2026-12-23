import { describe, it, expect, vi } from 'vitest';
import { yearAgo, yearImage, samplePages, gatherYear, yearStatus } from './year.js';

const since = new Date('2025-12-09T00:00:00Z');

// `recent` blocks from this year followed by `old` ones, newest first, served `per` at a time.
function library(recent, old, per = 10) {
  const blocks = Array.from({ length: recent + old }, (_, i) => ({
    id: i,
    created_at: i < recent ? '2026-06-01T00:00:00Z' : '2024-01-01T00:00:00Z',
    image: { small: { src: `https://example.test/${i}.jpg` } },
  }));
  return vi.fn(async (page) => ({ items: blocks.slice((page - 1) * per, page * per), totalPages: Math.ceil(blocks.length / per) }));
}

describe('yearAgo', () => {
  it('is twelve months back', () => {
    expect(yearAgo(new Date('2027-01-03T12:00:00Z')).toISOString()).toBe('2026-01-03T12:00:00.000Z');
  });
});

describe('yearImage', () => {
  it('takes the medium picture with its sharp version, and skips blocks without one', () => {
    expect(yearImage({ id: 1, title: 'Snow', image: { src: 'big', small: { src: 'small' }, medium: { src: 'medium', src_2x: 'medium2' } } })).toEqual({ id: 1, src: 'medium', src2x: 'medium2', title: 'Snow' });
    expect(yearImage({ id: 3, image: { src: 'big' } }).src).toBe('big');
    expect(yearImage({ id: 2 })).toBeNull();
  });
});

describe('samplePages', () => {
  it('spreads pages across the range, ends included', () => {
    expect(samplePages(3, 6)).toEqual([1, 2, 3]);
    expect(samplePages(51, 6)).toEqual([1, 11, 21, 31, 41, 51]);
  });
});

describe('gatherYear', () => {
  const run = (fetchPage, over = {}) => gatherYear({ fetchPage, since, per: 10, maxPages: 100, samples: 4, ...over });

  it('counts exactly and samples across the year', async () => {
    const fetchPage = library(437, 300);
    const out = await run(fetchPage);
    expect(out.count).toBe(437);
    expect(out.capped).toBe(false);
    expect(out.images.some(i => i.id < 10)).toBe(true);
    expect(out.images.some(i => i.id >= 430)).toBe(true);
    expect(out.images.every(i => i.id < 437)).toBe(true);
    expect(fetchPage.mock.calls.length).toBeLessThanOrEqual(12);
  });
  it('needs one request when the year fits on a page', async () => {
    const fetchPage = library(4, 50);
    expect((await run(fetchPage)).count).toBe(4);
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });
  it('copes with nothing this year, and with nothing at all', async () => {
    expect(await run(library(0, 30))).toEqual({ images: [], blocks: [], count: 0, capped: false });
    expect((await run(library(0, 0))).count).toBe(0);
  });
  it('says when are.na will list no more', async () => {
    const out = await run(library(500, 0), { maxPages: 5 });
    expect(out).toMatchObject({ count: 50, capped: true });
  });
  it('reports images as they arrive', async () => {
    const onProgress = vi.fn();
    await run(library(25, 0), { onProgress });
    expect(onProgress.mock.calls[0][0]).toHaveLength(10);
    expect(onProgress.mock.calls.at(-1)[0]).toHaveLength(25);
  });
  it('stops asking once cancelled', async () => {
    const fetchPage = library(500, 0);
    await run(fetchPage, { isCancelled: () => true });
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });
});

describe('yearStatus', () => {
  it('says where things are', () => {
    expect(yearStatus({ status: 'loading' })).toBe('Gathering your year…');
    expect(yearStatus({ status: 'done', count: 1234 })).toBe('1,234 images from your year.');
    expect(yearStatus({ status: 'done', count: 10000, capped: true })).toBe('More than 10,000 images from your year.');
    expect(yearStatus({ status: 'done', count: 0 })).toMatch('it’s OK to be quiet');
  });
});
