// Pure clustering: group blocks that share a normalised URL (or, optionally, title + description).
import { normaliseUrl, extractUrls } from '../../shared/api/url-normalise.js';
import { dupeOfMark, notDupeIdsOf } from './marks.js';

export function keysForBlock(b, opts) {
  const keys = new Set();
  if (opts.sourceUrl && b.source?.url) keys.add(normaliseUrl(b.source.url));
  if (opts.descriptionUrls) extractUrls(b.description?.plain).forEach(k => keys.add(k));
  if (opts.titleDesc) {
    const t = (b.title || '').trim().toLowerCase();
    const d = (b.description?.plain || '').trim().toLowerCase().slice(0, 200);
    if (t.length > 3 && d.length > 10) keys.add(`td:${t}|${d}`);
  }
  return [...keys];
}

// Blocks sharing a key are joined in pairs, except pairs where either block lists the other in mdtk_dupe_not
// ("not a duplicate"). Joined blocks form one cluster, so groups that overlap (a block with two different keys
// can link two buckets) are merged and a block never appears in two clusters. Two blocks marked "not a
// duplicate" of each other can still share a cluster through a third block that matches both. Clusters have 2+ blocks.
// A block connected into several channels appears once per channel in a scan, so de-dupe by id first.
// With opts.skipMarked, blocks already marked as a duplicate (mdtk_dupe_of, or the older dupe_of) are left out.
export function clusterBlocks(blocks, opts) {
  const seen = new Set();
  const buckets = new Map();
  const notDupes = new Map();
  for (const b of blocks) {
    if (seen.has(b.id)) continue;
    seen.add(b.id);
    if (opts.skipMarked && dupeOfMark(b) != null) continue;
    notDupes.set(b.id, new Set(notDupeIdsOf(b)));
    for (const k of keysForBlock(b, opts)) {
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k).push(b);
    }
  }
  const distinct = (a, b) => notDupes.get(a.id).has(b.id) || notDupes.get(b.id).has(a.id);

  const parent = new Map();
  const find = (id) => {
    while (parent.get(id) !== id) { parent.set(id, parent.get(parent.get(id))); id = parent.get(id); }
    return id;
  };
  const byId = new Map();
  const join = (a, b) => {
    for (const x of [a, b]) { byId.set(x.id, x); if (!parent.has(x.id)) parent.set(x.id, x.id); }
    parent.set(find(b.id), find(a.id));
  };
  for (const bucket of buckets.values()) {
    for (let i = 0; i < bucket.length; i++) {
      for (let j = i + 1; j < bucket.length; j++) {
        if (!distinct(bucket[i], bucket[j])) join(bucket[i], bucket[j]);
      }
    }
  }

  const groups = new Map();
  for (const [id, b] of byId) {
    const root = find(id);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(b);
  }
  return [...groups.values()];
}
