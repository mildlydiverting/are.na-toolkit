// own-images.js: puts the person's own images on Your image. Pure: the caller does the fetching.
//
//   ownMatches(blocks, words)   → [{ word, blocks }]   their images whose own text mentions a word
//   wideSample(blocks, n)       → blocks               one from each of n equal stretches of the year
//   chooseImages({ … })         → images               the grid: their own first, then everyone's
//
// `year` is what Arriving gathered: up to 600 or so of their images, spread across the last twelve months.
// Only public images are offered (isUsableImage), because the post names and links to the one they choose.
import { WORD_SEARCH, isUsableImage, imageFromSearch, mergeWordResults } from './word-search.js';

export const OWN_SHARE = 12;   // of the 25, how many places their own images can take when are.na has plenty to offer

const plain = (v) => (typeof v === 'string' ? v : v?.plain || v?.markdown || '');
const textOf = (block) => [block.title, plain(block.description), block.image?.alt_text].filter(Boolean).join(' ').toLowerCase().replace(/’/g, "'");

// Words match from their start, so "drawing" finds "drawings" but "art" doesn't find "heart".
export function mentions(block, word) {
  const text = textOf(block), wanted = word.toLowerCase().replace(/’/g, "'");
  for (let at = text.indexOf(wanted); at >= 0; at = text.indexOf(wanted, at + 1)) {
    if (at === 0 || !/[\p{L}\p{N}]/u.test(text[at - 1])) return true;
  }
  return false;
}

export const ownMatches = (blocks, words) => words.map(word => ({ word, blocks: blocks.filter(b => mentions(b, word)) }));

export function wideSample(blocks, n, rng = Math.random) {
  if (blocks.length <= n) return blocks.slice();
  return Array.from({ length: n }, (_, i) => blocks[Math.floor(((i + rng()) * blocks.length) / n)]);
}

// mine and everyone: [{ word, blocks }] from are.na search; both empty when the account can't search.
// Order: their own images that match, then everyone's, then a spread of their year in any places left.
export function chooseImages({ year = [], words = [], mine = [], everyone = [], limit = WORD_SEARCH.limit, ownShare = OWN_SHARE, rng = Math.random }) {
  const fromYear = ownMatches(year, words);
  const own = mergeWordResults(words.map((word, i) => ({
    word, blocks: [...fromYear[i].blocks, ...(mine.find(l => l.word === word)?.blocks || [])],
  })), { limit });
  const ownIds = new Set(own.map(i => i.id));
  const others = mergeWordResults(everyone.map(l => ({ ...l, blocks: (l.blocks || []).filter(b => !ownIds.has(b.id)) })), { limit });
  const images = own.slice(0, Math.max(ownShare, limit - others.length));
  images.push(...others.slice(0, limit - images.length));
  if (images.length < limit) {
    const shown = new Set(images.map(i => i.id));
    const spare = [...new Map(year.filter(b => isUsableImage(b) && !shown.has(b.id)).map(b => [b.id, b])).values()];
    images.push(...wideSample(spare, limit - images.length, rng).map(b => imageFromSearch(b, '')));
  }
  return images;
}
