import { describe, it, expect } from 'vitest';
import { ArenaError } from '../../shared/api/arena-client.js';
import {
  WORD_SEARCH, WORD_SEARCH_COPY, WordSearchError, cleanSearchWords, apiSortFor, newSeed, searchParamsFor,
  isUsableImage, imageFromSearch, mergeWordResults, searchFailure, checkSearchAccess, searchWordImages,
} from './word-search.js';

// A minimal are.na image block, as search returns it.
const block = (id, { w = 800, h = 600, visibility = 'public', state = 'available', title = `Block ${id}` } = {}) => ({
  id, type: 'Image', title, visibility, state,
  user: { full_name: 'Someone', slug: 'someone' },
  image: { src: `https://img.test/${id}.jpg`, small: { src: `https://img.test/${id}-s.jpg` }, width: w, height: h },
});

// A stand-in client: answers /me with `tier` and /search from `results` (query → blocks). Records every call.
function fakeClient({ tier = 'supporter', results = {}, fail = null, meFail = null } = {}) {
  const calls = [];
  return {
    calls,
    getCurrentUser: async () => { calls.push(['/me']); if (meFail) throw meFail; return { tier }; },
    request: async (path, params) => {
      calls.push([path, params]);
      if (fail) throw fail;
      return { data: results[params.query] || [] };
    },
  };
}

const catchError = async (p) => { try { await p; } catch (e) { return e; } throw new Error('expected a rejection'); };

describe('cleanSearchWords', () => {
  it('trims, lowercases, drops blanks and repeats', () => {
    expect(cleanSearchWords(['  Snow ', '', 'light', 'snow'])).toEqual(['snow', 'light']);
  });
  it('allows one internal apostrophe and accented letters', () => {
    expect(cleanSearchWords(["year’s", 'café'])).toEqual(["year’s", 'café']);
  });
  it('refuses phrases, hyphens and numbers', () => {
    for (const bad of ['new year', 'well-being', 'y2k']) {
      const err = (() => { try { cleanSearchWords([bad]); } catch (e) { return e; } })();
      expect(err).toBeInstanceOf(WordSearchError);
      expect(err.kind).toBe('notSingle');
    }
  });
  it('needs at least one word and no more than three', () => {
    expect(() => cleanSearchWords(['', '  '])).toThrow(WORD_SEARCH_COPY.noWords);
    expect(() => cleanSearchWords(null)).toThrow(WORD_SEARCH_COPY.noWords);
    expect(() => cleanSearchWords(['a', 'b', 'c', 'd'])).toThrow(WORD_SEARCH_COPY.tooMany);
  });
});

describe('sorts and seeds', () => {
  it('maps our names to the API’s', () => {
    expect(apiSortFor('relevance')).toBe('score_desc');
    expect(apiSortFor('random')).toBe('random');
    expect(() => apiSortFor('newest')).toThrow();
  });
  it('makes seeds from 1 to maxSeed', () => {
    expect(newSeed(() => 0)).toBe(1);
    expect(newSeed(() => 0.9999999999)).toBe(WORD_SEARCH.maxSeed);
  });
});

describe('searchParamsFor', () => {
  it('asks for public-scope images by relevance, without a seed', () => {
    expect(searchParamsFor('snow', { seed: 5 })).toEqual({ query: 'snow', type: 'Image', scope: 'all', sort: 'score_desc', per: 15, page: 1 });
  });
  it('passes the seed for random order', () => {
    expect(searchParamsFor('snow', { sort: 'random', seed: 42, per: 20 })).toMatchObject({ sort: 'random', seed: 42, per: 20 });
  });
});

describe('isUsableImage', () => {
  it('keeps a public, available, large enough image', () => {
    expect(isUsableImage(block(1))).toBe(true);
  });
  it('drops tiny images on either side', () => {
    expect(isUsableImage(block(1, { w: 299 }))).toBe(false);
    expect(isUsableImage(block(1, { h: 120 }))).toBe(false);
    expect(isUsableImage(block(1, { w: 300, h: 300 }))).toBe(true);
    expect(isUsableImage(block(1, { w: 500 }), 600)).toBe(false);
  });
  it('gives missing dimensions the benefit of the doubt', () => {
    expect(isUsableImage(block(1, { w: undefined, h: undefined }))).toBe(true);
  });
  it('drops private, unconnected and unavailable blocks, and non-images', () => {
    expect(isUsableImage(block(1, { visibility: 'private' }))).toBe(false);
    expect(isUsableImage(block(1, { visibility: 'orphan' }))).toBe(false);
    expect(isUsableImage(block(1, { state: 'processing' }))).toBe(false);
    expect(isUsableImage({ ...block(1), type: 'Text' })).toBe(false);
    expect(isUsableImage({ ...block(1), image: { width: 800, height: 800 } })).toBe(false);
    expect(isUsableImage(null)).toBe(false);
  });
});

describe('imageFromSearch', () => {
  it('uses the Pick step’s shape, plus size and word', () => {
    const img = imageFromSearch(block(7, { w: 1200, h: 900 }), 'snow');
    expect(img).toMatchObject({ id: 7, url: 'https://img.test/7-s.jpg', original: 'https://img.test/7.jpg', blockUrl: 'https://www.are.na/block/7', channel: '', width: 1200, height: 900, word: 'snow' });
  });
});

describe('mergeWordResults', () => {
  it('takes one from each word in turn', () => {
    const lists = [
      { word: 'a', blocks: [block(1), block(2), block(3)] },
      { word: 'b', blocks: [block(11), block(12)] },
      { word: 'c', blocks: [block(21)] },
    ];
    expect(mergeWordResults(lists).map(i => i.id)).toEqual([1, 11, 21, 2, 12, 3]);
  });
  it('removes duplicates across words and keeps the first word that found it', () => {
    const lists = [{ word: 'a', blocks: [block(1), block(2)] }, { word: 'b', blocks: [block(1), block(3)] }];
    const out = mergeWordResults(lists);
    expect(out.map(i => i.id)).toEqual([1, 3, 2]);
    expect(out[0].word).toBe('a');
  });
  it('skips unusable images without losing a turn', () => {
    const lists = [{ word: 'a', blocks: [block(1, { w: 50 }), block(2)] }, { word: 'b', blocks: [block(11)] }];
    expect(mergeWordResults(lists).map(i => i.id)).toEqual([2, 11]);
  });
  it('stops at the limit', () => {
    const many = n => Array.from({ length: n }, (_, i) => block(n * 100 + i));
    const lists = [{ word: 'a', blocks: many(15) }, { word: 'b', blocks: many(16) }, { word: 'c', blocks: many(17) }];
    expect(mergeWordResults(lists)).toHaveLength(25);
    expect(mergeWordResults(lists, { limit: 4 })).toHaveLength(4);
  });
  it('copes with empty and missing lists', () => {
    expect(mergeWordResults([{ word: 'a', blocks: [] }, { word: 'b' }])).toEqual([]);
  });
});

describe('searchFailure', () => {
  it('turns are.na statuses into plain messages', () => {
    expect(searchFailure(new ArenaError(401, 'x')).kind).toBe('signedOut');
    expect(searchFailure(new ArenaError(403, 'x')).message).toBe(WORD_SEARCH_COPY.needsTier);
    expect(searchFailure(new ArenaError(429, 'x')).kind).toBe('slowDown');
    expect(searchFailure(new ArenaError(500, 'x'))).toMatchObject({ kind: 'failed', status: 500 });
    expect(searchFailure(new TypeError('Failed to fetch')).kind).toBe('failed');
  });
  it('passes its own errors through', () => {
    const own = new WordSearchError('noWords', 'm');
    expect(searchFailure(own)).toBe(own);
  });
  it('has no exclamation marks in its copy', () => {
    const copy = Object.values(WORD_SEARCH_COPY).map(v => (typeof v === 'function' ? v('word') : v));
    for (const line of copy) expect(line).not.toContain('!');
  });
});

describe('checkSearchAccess', () => {
  it('allows supporter, premium, unknown and renamed tiers', async () => {
    for (const tier of ['supporter', 'Premium', '', 'plus_plus']) {
      expect((await checkSearchAccess(fakeClient({ tier }))).allowed).toBe(true);
    }
  });
  it('refuses free and guest', async () => {
    expect(await checkSearchAccess(fakeClient({ tier: 'free' }))).toEqual({ allowed: false, tier: 'free' });
    expect((await checkSearchAccess(fakeClient({ tier: 'guest' }))).allowed).toBe(false);
  });
  it('reports a failed /me plainly', async () => {
    const err = await catchError(checkSearchAccess(fakeClient({ meFail: new ArenaError(401, 'x') })));
    expect(err.kind).toBe('signedOut');
  });
});

describe('searchWordImages', () => {
  const results = { snow: [block(1), block(2)], light: [block(11), block(1)], hush: [block(21, { w: 100 })] };

  it('checks /me, then searches each word in order, then merges', async () => {
    const client = fakeClient({ results });
    const out = await searchWordImages(client, ['Snow', 'light', 'hush']);
    expect(client.calls.map(c => c[0])).toEqual(['/me', '/search', '/search', '/search']);
    expect(client.calls.slice(1).map(c => c[1].query)).toEqual(['snow', 'light', 'hush']);
    expect(out.images.map(i => i.id)).toEqual([1, 11, 2]);
    expect(out).toMatchObject({ words: ['snow', 'light', 'hush'], sort: 'relevance', seed: null, found: { snow: 2, light: 2, hush: 0 } });
  });
  it('shares one seed across the words in random order', async () => {
    const client = fakeClient({ results });
    const out = await searchWordImages(client, ['snow', 'light'], { sort: 'random', rng: () => 0.5 });
    const seeds = client.calls.slice(1).map(c => c[1].seed);
    expect(seeds[0]).toBe(out.seed);
    expect(seeds[1]).toBe(out.seed);
    expect(Number.isInteger(out.seed)).toBe(true);
  });
  it('keeps a given seed, so a search can be repeated', async () => {
    const out = await searchWordImages(fakeClient({ results }), ['snow'], { sort: 'random', seed: 99 });
    expect(out.seed).toBe(99);
  });
  it('can skip the /me check', async () => {
    const client = fakeClient({ results });
    await searchWordImages(client, ['snow'], { checkAccess: false });
    expect(client.calls.map(c => c[0])).toEqual(['/search']);
    await searchWordImages(client, ['snow'], { checkAccess: false, scope: 'my' });
    expect(client.calls.at(-1)[1].scope).toBe('my');
  });
  it('stops before searching when the tier can’t search', async () => {
    const client = fakeClient({ tier: 'free', results });
    const err = await catchError(searchWordImages(client, ['snow']));
    expect(err.kind).toBe('needsTier');
    expect(client.calls).toHaveLength(1);
  });
  it('checks the words before any request', async () => {
    const client = fakeClient({ results });
    const err = await catchError(searchWordImages(client, ['two words']));
    expect(err.kind).toBe('notSingle');
    expect(client.calls).toHaveLength(0);
  });
  it('reports a failed search plainly', async () => {
    const err = await catchError(searchWordImages(fakeClient({ fail: new ArenaError(429, 'x') }), ['snow']));
    expect(err).toMatchObject({ kind: 'slowDown', status: 429 });
  });
  it('copes with a response without data', async () => {
    const client = { getCurrentUser: async () => ({ tier: 'supporter' }), request: async () => null };
    expect((await searchWordImages(client, ['snow'])).images).toEqual([]);
  });
});
