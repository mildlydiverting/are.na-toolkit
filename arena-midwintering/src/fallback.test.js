import { describe, it, expect } from 'vitest';
import { channelSlugs, fetchFallbackImages, checkChannels } from './fallback.js';
import { FALLBACK_CHANNELS } from '../channels.js';

const block = (id) => ({ id, type: 'Image', image: { src: `https://x/${id}.jpg`, small: { src: `https://x/${id}-s.jpg` } } });

// A client with a few channels: slug → { meta, blocks }. A missing slug is a 404.
function fakeClient(channels) {
  return {
    async getChannel(slug) {
      const c = channels[slug];
      if (!c) { const e = new Error('nope'); e.name = 'ArenaError'; throw e; }
      return c.meta;
    },
    async request(path, { page }) {
      const slug = decodeURIComponent(path.split('/')[2]);
      return { data: [channels[slug].blocks[page - 1]] };
    },
  };
}
const channel = (n, extra = {}) => ({ meta: { counts: { contents: n }, visibility: 'public', title: 'T', ...extra }, blocks: Array.from({ length: n }, (_, i) => block(i + 1)) });

describe('channels.js', () => {
  // The list is Kim's to change, so check its shape and not its length.
  it('is all channel links, none twice', () => {
    const { slugs, invalid } = channelSlugs(FALLBACK_CHANNELS);
    expect(invalid).toEqual([]);
    expect(slugs.length).toBeGreaterThan(0);
    expect(slugs).toHaveLength(FALLBACK_CHANNELS.length);
  });
});

describe('channelSlugs', () => {
  it('takes the slug from a link, and reports what is not a channel link', () => {
    const { slugs, invalid } = channelSlugs(['https://www.are.na/a/one', 'https://www.are.na/block/123', 'nonsense!', 'https://www.are.na/b/one']);
    expect(slugs).toEqual(['one']);
    expect(invalid).toEqual(['https://www.are.na/block/123', 'nonsense!']);
  });
});

describe('fetchFallbackImages', () => {
  it('gives one image from each of several channels', async () => {
    const client = fakeClient({ a: channel(3), b: channel(3), c: channel(3) });
    const images = await fetchFallbackImages(client, ['a', 'b', 'c'], 2, { rng: () => 0.5 });
    expect(images).toHaveLength(2);
    expect(new Set(images.map(i => i.channel)).size).toBe(2);
  });

  it('skips a channel that has gone, and carries on', async () => {
    const client = fakeClient({ b: channel(2) });
    const images = await fetchFallbackImages(client, ['gone', 'b'], 1, { rng: () => 0.5 });
    expect(images.map(i => i.channel)).toEqual(['b']);
  });

  it('returns what it found when there are fewer channels than asked for', async () => {
    const client = fakeClient({ a: channel(1) });
    expect(await fetchFallbackImages(client, ['a'], 6)).toHaveLength(1);
  });

  it('stops when told it is cancelled', async () => {
    const client = fakeClient({ a: channel(2), b: channel(2) });
    expect(await fetchFallbackImages(client, ['a', 'b'], 2, { isCancelled: () => true })).toEqual([]);
  });

  it('reports images as they arrive', async () => {
    const client = fakeClient({ a: channel(2), b: channel(2) });
    const seen = [];
    await fetchFallbackImages(client, ['a', 'b'], 2, { onProgress: (list) => seen.push(list.length) });
    expect(seen).toEqual([1, 2]);
  });
});

describe('checkChannels', () => {
  it('waits and tries again when are.na says slow down', async () => {
    let calls = 0;
    const base = fakeClient({ a: channel(2) });
    const client = { ...base, getChannel: async (slug) => { if (calls++ === 0) throw Object.assign(new Error('slow'), { status: 429 }); return base.getChannel(slug); } };
    const waits = [];
    const results = await checkChannels(client, ['a'], { wait: async (ms) => { waits.push(ms); } });
    expect(results[0].ok).toBe(true);
    expect(waits).toHaveLength(1);
  });

  it('says which channels work and which do not', async () => {
    const client = fakeClient({ good: channel(2), secret: channel(2, { visibility: 'private' }), empty: channel(0), shut: channel(2, { visibility: 'closed' }) });
    const results = await checkChannels(client, ['good', 'secret', 'empty', 'gone', 'shut'], { wait: async () => {} });
    expect(results.map(r => [r.slug, r.ok])).toEqual([['good', true], ['secret', false], ['empty', false], ['gone', false], ['shut', true]]);
    expect(results[1].problem).toMatch(/not public/);
  });
});
