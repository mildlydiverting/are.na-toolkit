// select.js: pure rules for the 2026 test page. No DOM, no fetch, so Vitest can check them.
//
// Paging follows are.na's "paginate, don't enumerate" advice (https://www.are.na/developers/explore):
// lists are sorted newest first, so we stop at the first item older than SINCE, and never walk a whole list.

export const SINCE = '2026-01-01T00:00:00Z';
export const PICK_COUNT = 3;          // channels the person chooses
export const PER_CHANNEL = 12;        // images shown from each
export const PAGE_SIZE = 24;          // are.na's default page size
export const POOL_TARGET = 24;        // collect twice what we show, so the 12 are a real sample
export const MAX_PAGES_PER_CHANNEL = 4; // at most 96 items looked at per channel

export function onOrAfter(iso, since = SINCE) {
  const t = Date.parse(iso || '');
  return Number.isFinite(t) && t >= Date.parse(since);
}

// From a page of GET /users/{id}/contents?type=Channel&sort=updated_at_desc
export function recentChannels(items, since = SINCE) {
  return (items || []).filter(c => c?.type === 'Channel' && onOrAfter(c.updated_at, since));
}

// Another page is only worth asking for if there is one and this page ended inside the window.
export function moreChannelsWorthLoading(items, meta, since = SINCE) {
  if (!meta?.has_more_pages || !items?.length) return false;
  return onOrAfter(items[items.length - 1].updated_at, since);
}

// When the block joined this channel. Channel contents carry connection.connected_at;
// sort=created_at_desc on channel contents orders by it (checked 5 Dec 2026).
export const connectedAt = item => item?.connection?.connected_at || null;

export function recentImages(items, since = SINCE) {
  return (items || []).filter(b => b?.type === 'Image' && b.image && onOrAfter(connectedAt(b), since));
}

// Ask for the next page of a channel only if all of these hold: there is one, the page we have
// still ends inside the window, we're short of POOL_TARGET, and we're under the page cap.
export function shouldFetchNextPage({ items, meta, pageNo, poolSize, since = SINCE }) {
  if (!meta?.has_more_pages || !items?.length) return false;
  if (poolSize >= POOL_TARGET) return false;
  if (pageNo >= MAX_PAGES_PER_CHANNEL) return false;
  return onOrAfter(connectedAt(items[items.length - 1]), since);
}

// Seeded random numbers (mulberry32), so a shuffle can be repeated.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// n items picked at random without repeats; the input is left alone.
export function sample(list, n, rng = Math.random) {
  const a = [...(list || [])];
  const k = Math.min(n, a.length);
  for (let i = 0; i < k; i++) {
    const j = i + Math.floor(rng() * (a.length - i));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, k);
}

// Toggle a channel in the picked list, keeping at most `max`. Returns a new array.
export function togglePick(picked, id, max = PICK_COUNT) {
  if (picked.includes(id)) return picked.filter(x => x !== id);
  if (picked.length >= max) return picked;
  return [...picked, id];
}
