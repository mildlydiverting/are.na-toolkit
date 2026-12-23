// word-search.js: up to three words → one grid of are.na images (plan §11).
// No DOM. Every request goes through the shared client from createArenaClient({ throttle }), so it is
// paced to the account's tier and backs off on 429. The client already carries the sign-in token.
// Search: GET /v3/search (query, type, scope, sort, seed, per, page). It needs a Premium or supporter account.
import { ArenaError } from '../../shared/api/arena-client.js';
import { imageFromBlock, FETCH_RATE_LIMIT_MESSAGE } from '../../shared/api/arena-fetch.js';

export const WORD_SEARCH = Object.freeze({
  maxWords: 3,
  perWord: 15,      // fetched per word; leaves room for dropped and duplicate images
  limit: 25,        // the grid of possibilities
  minSide: 300,     // drop images with either side under this (px, original size)
  maxSeed: 2147483647,
  // Our names for the sort orders we test, and the API's.
  sorts: Object.freeze({ relevance: 'score_desc', random: 'random' }),
  // Tiers that certainly can't search. Any other tier (or none) tries, and a 403 decides,
  // so a renamed tier (supporter → "Plus Plus") isn't refused by mistake.
  refusedTiers: Object.freeze(['guest', 'free']),
});

export const WORD_SEARCH_COPY = Object.freeze({
  noWords: 'Add a word to suggest images.',
  notSingle: word => `“${word}” needs to be a single word.`,
  tooMany: `Use up to ${WORD_SEARCH.maxWords} words.`,
  signedOut: 'Sign in with Are.na to search for images.',
  needsTier: 'Searching Are.na needs a premium account.',
  slowDown: FETCH_RATE_LIMIT_MESSAGE,
  failed: 'are.na search didn’t work just now. Try again in a moment.',
});

export class WordSearchError extends Error {
  constructor(kind, message, status = null) {
    super(message);
    this.name = 'WordSearchError';
    this.kind = kind;       // noWords | notSingle | tooMany | signedOut | needsTier | slowDown | failed
    this.status = status;
  }
}

// The Worker's rule: letters, with one optional internal apostrophe.
const SINGLE_WORD = /^\p{L}+(?:['’]\p{L}+)?$/u;

// Trims, lowercases, drops blanks and repeats. Throws WordSearchError if a word isn't single or there are too many.
export function cleanSearchWords(words) {
  const cleaned = [];
  for (const raw of Array.isArray(words) ? words : []) {
    const word = String(raw ?? '').trim().toLowerCase();
    if (!word) continue;
    if (!SINGLE_WORD.test(word)) throw new WordSearchError('notSingle', WORD_SEARCH_COPY.notSingle(word));
    if (!cleaned.includes(word)) cleaned.push(word);
  }
  if (!cleaned.length) throw new WordSearchError('noWords', WORD_SEARCH_COPY.noWords);
  if (cleaned.length > WORD_SEARCH.maxWords) throw new WordSearchError('tooMany', WORD_SEARCH_COPY.tooMany);
  return cleaned;
}

// 'relevance' | 'random' → the API's sort. Anything else is a programming mistake.
export function apiSortFor(sort) {
  const api = WORD_SEARCH.sorts[sort];
  if (!api) throw new Error(`Unknown sort "${sort}"`);
  return api;
}

// A seed for random order: an integer from 1 to maxSeed.
export function newSeed(rng = Math.random) {
  return 1 + Math.floor(rng() * WORD_SEARCH.maxSeed);
}

// Query parameters for one word. scope is 'all' or 'my' (their own). It is always sent: the default appears to favour
// your own blocks.
export function searchParamsFor(word, { scope = 'all', sort = 'relevance', seed = null, per = WORD_SEARCH.perWord } = {}) {
  const params = { query: word, type: 'Image', scope, sort: apiSortFor(sort), per, page: 1 };
  if (sort === 'random' && Number.isInteger(seed)) params.seed = seed;
  return params;
}

// A public, available image block with somewhere to load it from, and not tiny.
// Missing dimensions are given the benefit of the doubt; only known-small images are dropped.
export function isUsableImage(block, minSide = WORD_SEARCH.minSide) {
  if (!block || block.type !== 'Image' || !block.image) return false;
  if (block.visibility !== 'public') return false;
  if (block.state && block.state !== 'available') return false;
  if (!(block.image.small?.src || block.image.src)) return false;
  const { width, height } = block.image;
  if (Number.isFinite(width) && width < minSide) return false;
  if (Number.isFinite(height) && height < minSide) return false;
  return true;
}

// The image shape the Pick step already uses (imageFromBlock), plus its size and the word that found it.
export function imageFromSearch(block, word) {
  return {
    ...imageFromBlock(block, ''),
    width: Number.isFinite(block.image.width) ? block.image.width : null,
    height: Number.isFinite(block.image.height) ? block.image.height : null,
    word,
  };
}

// lists: [{ word, blocks }], each in the API's order. Takes one from each word in turn, so every word
// is represented, skipping unusable images and blocks already taken, until `limit`.
export function mergeWordResults(lists, { limit = WORD_SEARCH.limit, minSide = WORD_SEARCH.minSide } = {}) {
  const queues = lists.map(({ word, blocks }) => ({ word, blocks: (blocks || []).filter(b => isUsableImage(b, minSide)), next: 0 }));
  const seen = new Set();
  const images = [];
  let progressed = true;
  while (images.length < limit && progressed) {
    progressed = false;
    for (const q of queues) {
      if (images.length >= limit) break;
      while (q.next < q.blocks.length) {
        const block = q.blocks[q.next++];
        if (seen.has(block.id)) continue;
        seen.add(block.id);
        images.push(imageFromSearch(block, q.word));
        progressed = true;
        break;
      }
    }
  }
  return images;
}

// Any failure → a WordSearchError with a plain message. 429 here means still 429 after the throttle's backoffs.
export function searchFailure(err) {
  if (err instanceof WordSearchError) return err;
  if (err instanceof ArenaError) {
    if (err.status === 401) return new WordSearchError('signedOut', WORD_SEARCH_COPY.signedOut, 401);
    if (err.status === 403) return new WordSearchError('needsTier', WORD_SEARCH_COPY.needsTier, 403);
    if (err.status === 429) return new WordSearchError('slowDown', WORD_SEARCH_COPY.slowDown, 429);
    return new WordSearchError('failed', WORD_SEARCH_COPY.failed, err.status);
  }
  return new WordSearchError('failed', WORD_SEARCH_COPY.failed);   // network errors and the like
}

// Checks /me (which also tells the throttle the account's tier). Resolves to { allowed, tier }.
export async function checkSearchAccess(client) {
  let me;
  try {
    me = await client.getCurrentUser();
  } catch (err) {
    throw searchFailure(err);
  }
  const tier = String(me?.tier || '').toLowerCase() || 'unknown';
  return { allowed: !WORD_SEARCH.refusedTiers.includes(tier), tier };
}

// The whole search. Words go one after another (the throttle paces them).
// options: sort 'relevance' | 'random'; seed (random only; made if missing); checkAccess false skips /me
// when the page already knows the account can search; perWord, limit, minSide to experiment with; rng for tests.
// scope 'my' searches only their own images. Resolves to { images, lists, words, sort, seed, found: { word: usable results } };
// lists is [{ word, blocks }], before merging.
export async function searchWordImages(client, words, {
  scope = 'all', sort = 'relevance', seed = null, checkAccess = true,
  perWord = WORD_SEARCH.perWord, limit = WORD_SEARCH.limit, minSide = WORD_SEARCH.minSide, rng = Math.random,
} = {}) {
  const cleaned = cleanSearchWords(words);
  apiSortFor(sort);
  const useSeed = sort === 'random' ? (Number.isInteger(seed) ? seed : newSeed(rng)) : null;

  if (checkAccess) {
    const { allowed } = await checkSearchAccess(client);
    if (!allowed) throw new WordSearchError('needsTier', WORD_SEARCH_COPY.needsTier);
  }

  const lists = [];
  for (const word of cleaned) {
    let body;
    try {
      body = await client.request('/search', searchParamsFor(word, { scope, sort, seed: useSeed, per: perWord }));
    } catch (err) {
      throw searchFailure(err);
    }
    lists.push({ word, blocks: Array.isArray(body?.data) ? body.data : [] });
  }

  const found = Object.fromEntries(lists.map(({ word, blocks }) => [word, blocks.filter(b => isUsableImage(b, minSide)).length]));
  return { images: mergeWordResults(lists, { limit, minSide }), lists, words: cleaned, sort, seed: useSeed, found };
}
