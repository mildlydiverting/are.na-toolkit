// fallback.js: images for people who aren't signed in. A handful drawn at random from the public channels
// listed in ../channels.js. Read-only: nothing here writes to are.na.
//
//   channelSlugs(urls)                         → { slugs, invalid }
//   fetchFallbackImages(client, slugs, count)  → images (the shape imageFromBlock gives)
//   checkChannels(client, slugs)               → [{ slug, ok, problem?, title?, images? }]
import { parseSourceInput } from '../../shared/api/parse-input.js';
import { fetchChannelMeta, fetchChannelImages } from '../../shared/api/arena-fetch.js';

export const FALLBACK_COUNT = 10;
const READABLE = ['public', 'closed'];

// Links in, channel slugs out. Anything that isn't a channel link is reported, not dropped silently.
export function channelSlugs(urls) {
  const slugs = [], invalid = [];
  for (const url of urls) {
    const parsed = parseSourceInput(url);
    if (parsed.kind === 'channel' && !slugs.includes(parsed.slug)) slugs.push(parsed.slug);
    else if (parsed.kind !== 'channel') invalid.push(url);
  }
  return { slugs, invalid };
}

const shuffle = (list, rng) => list.map(v => [rng(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);

// One image from each of `count` different channels, chosen at random. A channel that fails (gone, private,
// empty) is skipped and the next one tried; `metas` is a Map that remembers what was already fetched.
// onProgress gets the images so far, so they can appear as they arrive.
export async function fetchFallbackImages(client, slugs, count = FALLBACK_COUNT, {
  rng = Math.random, exclude = null, metas = new Map(), onProgress = () => {}, isCancelled = () => false,
} = {}) {
  const images = [];
  for (const slug of shuffle(slugs, rng)) {
    if (images.length >= count || isCancelled()) break;
    try {
      if (!metas.has(slug)) metas.set(slug, await fetchChannelMeta(client, slug));
      const [image] = await fetchChannelImages(client, slug, 1, { rng, meta: metas.get(slug), exclude });
      images.push(image);
      onProgress(images.slice());
    } catch (err) {
      if (err?.status === 429) throw err;   // slow down; the caller says so
    }
  }
  return images;
}

// For Kim, after editing channels.js: is each one public, and does it give back an image?
// Signed out, are.na allows about 30 reads a minute and this makes two per channel, so when it is told to
// slow down it waits and tries that channel again (`wait` is injectable for tests).
export async function checkChannels(client, slugs, { wait = (ms) => new Promise(r => setTimeout(r, ms)), onResult = () => {} } = {}) {
  const results = [];
  for (const slug of slugs) {
    let result;
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const meta = await fetchChannelMeta(client, slug);
        if (meta.visibility && !READABLE.includes(meta.visibility)) {   // 'closed' is readable by anyone; only adding is limited
          result = { slug, ok: false, problem: `not public (${meta.visibility})` };
          break;
        }
        const [image] = await fetchChannelImages(client, slug, 1, { meta });
        result = { slug, ok: true, title: meta.title, images: meta.counts?.contents ?? 0, sample: image.blockUrl };
        break;
      } catch (err) {
        result = { slug, ok: false, problem: err.message };
        if (err?.status !== 429) break;
        await wait(20000);
      }
    }
    results.push(result);
    onResult(result);
  }
  return results;
}
