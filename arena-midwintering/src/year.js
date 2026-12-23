// year.js: gathers a spread of the person's own images from the last twelve months, for Arriving (and later Looking back).
// Pure: the caller does the fetching.
//
// are.na has no "since this date" filter on a user's contents, so with the list newest first this looks for the last
// page that still has recent images (a binary search, about 7 requests at most), then samples pages evenly up to it.
// That gives an exact count and images from across the whole year, not only the latest few weeks.

export const YEAR_PAGES = { per: 100, maxPages: 100, samples: 6 };   // maxPages × per = are.na's 10,000 result limit

export function yearAgo(now = new Date()) {
  const d = new Date(now);
  d.setFullYear(d.getFullYear() - 1);
  return d;
}

// The shape the scatter needs, from an image block; null for anything without a picture.
export function yearImage(block) {
  const image = block?.image;
  const src = image?.medium?.src || image?.small?.src || image?.src;
  return src ? { id: block.id, src, src2x: image.medium?.src_2x, title: block.title || '' } : null;
}

// Up to `n` page numbers spread evenly from 1 to `last`, both ends included.
export function samplePages(last, n) {
  if (last <= n) return Array.from({ length: last }, (_, i) => i + 1);
  return Array.from({ length: n }, (_, i) => Math.round(1 + (i * (last - 1)) / (n - 1)));
}

// fetchPage(page) → { items, totalPages }, newest first. onProgress(images, blocks) fires as pages arrive.
// Resolves to { images, blocks, count, capped }: images for the scatter, and the are.na blocks they came from, for
// Your image. capped means there are more than are.na will list.
export async function gatherYear({ fetchPage, since, onProgress = () => {}, isCancelled = () => false, per = YEAR_PAGES.per, maxPages = YEAR_PAGES.maxPages, samples = YEAR_PAGES.samples }) {
  const cutoff = since.getTime();
  const pages = new Map();   // page number → its recent blocks
  let totalPages = 1;

  const blocks = () => [...pages.keys()].sort((a, b) => a - b).flatMap(p => pages.get(p));
  const collected = () => blocks().map(yearImage).filter(Boolean);

  async function recent(page) {
    if (pages.has(page)) return pages.get(page);
    const res = await fetchPage(page);
    if (page === 1) totalPages = Math.max(1, Math.min(res.totalPages || 1, maxPages));
    const list = (res.items || []).filter(b => Date.parse(b.created_at) >= cutoff);
    pages.set(page, list);
    if (!isCancelled()) onProgress(collected(), blocks());
    return list;
  }

  const first = await recent(1);
  let last = 1;
  if (first.length >= per) {
    let hi = totalPages;
    while (last < hi && !isCancelled()) {
      const mid = Math.ceil((last + hi) / 2);
      if ((await recent(mid)).length) last = mid;
      else hi = mid - 1;
    }
  }
  const onLast = (await recent(last)).length;

  for (const page of samplePages(last, samples)) {
    if (isCancelled()) break;
    await recent(page);
  }

  return {
    images: collected(),
    blocks: blocks(),
    count: first.length ? (last - 1) * per + onLast : 0,
    capped: last === maxPages && onLast >= per,
  };
}

// What Arriving says under its three lines.
export function yearStatus({ status, images = [], count = 0, capped = false }) {
  if (status === 'signed-out') return 'Sign in on the first screen to see your own year here.';
  if (status === 'error') return 'We couldn’t gather your images just now. You can carry on without them.';
  if (status !== 'done') return images.length ? `Gathering your year… ${images.length} images so far` : 'Gathering your year…';
  if (!count) return 'No images added this year. Don’t worry, it’s OK to be quiet.';
  if (count === 1) return 'One image from your year.';
  return `${capped ? 'More than ' : ''}${count.toLocaleString('en-GB')} images from your year.`;
}
