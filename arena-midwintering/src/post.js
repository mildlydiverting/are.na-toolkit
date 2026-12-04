// post.js: wish and post. Builds the block's text, then presign → PUT to S3 → create the block.
// No DOM; the are.na client and fetch are passed in, so Node can test the order and the bodies.
// Endpoints: POST /v3/uploads/presign (answers { files: [{ upload_url, key, content_type }], expires_in }),
// then POST /v3/blocks (https://www.are.na/developers/explore/block/post-block).

// Dev target while building (plan §9.3). Phase 7 swaps this for the public `midwintering` channel; never ship it as is.
export const POST_CHANNEL = 'zz-test-channel';
export const LIMITS = { wish: 500, title: 60 };
// are.na shows who posted, so there is no name field. The source title and URL go on every block (Kim, 29 Nov).
export const SOURCE_TITLE = 'midwintering (animated view)';
export const COPY = {
  wishQuestion: 'What are you wishing or hoping for as the year turns?',
  wishHint: 'Your wish will be posted with your glimmers.',
  publicNote: 'Your wish will be public on are.na.',
};

// Trim, tidy line endings, cut to `max` characters (counting code points, so emoji aren't split).
export function cleanText(text, max) {
  return Array.from(String(text ?? '').replace(/\r\n?/g, '\n').trim()).slice(0, max).join('').trim();
}

// The block's title is the start of the wish, cut at a word boundary (a single long word is cut hard); no wish gives a fallback.
export function titleFrom(wish, blockTitle) {
  const w = cleanText(wish, LIMITS.wish).replace(/\s+/g, ' ');
  if (!w) return blockTitle ? `Glimmers from ${blockTitle}` : 'Glimmers';
  const chars = Array.from(w);
  if (chars.length <= LIMITS.title) return w;
  const head = chars.slice(0, LIMITS.title).join('');
  const space = head.lastIndexOf(' ');
  const cut = chars[LIMITS.title] === ' ' || space < 1 ? head : head.slice(0, space);   // no space at all: a hard cut
  return `${cut.trimEnd()}…`;
}

export const altTextFor = (blockTitle, blockId) =>
  `Falling are.na asterisks, gentle as snow,  in colours taken from ${blockTitle ? `${blockTitle}, ` : ''}block ${blockId}`;

// [wish] / Glimmers from [block title](url). With no wish it is only the credit line.
// The wish is passed on as typed: are.na reads descriptions as markdown, and that is fine here (Kim, 29 Nov).
export function descriptionFor({ wish, blockTitle, blockUrl }) {
  const parts = [];
  const w = cleanText(wish, LIMITS.wish);
  if (w) parts.push(w);
  const label = String(blockTitle || `block ${blockUrl.split('/').pop()}`).replace(/[[\]]/g, '');
  parts.push(`Glimmers from [${label}](${blockUrl})`);
  return parts.join('\n\n');
}

// Provenance only (metadata isn't searchable). Empty values are left out; each value is kept under are.na's 2000-character limit.
export function metadataFor({ blockId, seed, colours, wish }) {
  const meta = {
    mdtk_midwintering_source: String(blockId),
    mdtk_midwintering_seed: Number(seed),
    mdtk_midwintering_colours: (colours || []).map(c => c.hex).join(','),
    mdtk_midwintering_wish: cleanText(wish, LIMITS.wish),
  };
  for (const k of Object.keys(meta)) if (meta[k] === '' || Number.isNaN(meta[k])) delete meta[k];
  return meta;
}

// The public address of an uploaded object: the presigned address without its signature.
export const publicUrlFor = (uploadUrl) => uploadUrl.split('?')[0];

export function blockBody({ url, channel, blockId, blockTitle, blockUrl, bookmarkUrl, seed, colours, wish }) {
  return {
    value: url,
    channels: [{ id: channel }],
    title: titleFrom(wish, blockTitle),
    description: descriptionFor({ wish, blockTitle, blockUrl }),
    alt_text: altTextFor(blockTitle, blockId),
    original_source_url: bookmarkUrl,   // the link to the live, moving version
    original_source_title: SOURCE_TITLE,
    metadata: metadataFor({ blockId, seed, colours, wish }),
  };
}

export class PostError extends Error {
  constructor(stage, message, cause) { super(message); this.name = 'PostError'; this.stage = stage; this.cause = cause; this.status = cause?.status; }
}

// The channel's name for the Review step, and its id for the post.
export async function resolveChannel(client, idOrSlug) {
  const ch = await client.getChannel(idOrSlug);
  return { id: ch.id, slug: ch.slug || String(idOrSlug), title: ch.title || ch.slug || String(idOrSlug) };
}

// Uploads `blob`, then makes the block. onStage('presign' | 'upload' | 'create') says where it is. Resolves to the new block.
export async function postGlimmers({ client, fetchImpl, blob, filename, contentType, channel, fields, onStage = () => {} }) {
  let slot;
  onStage('presign');
  try {
    const out = await client.request('/uploads/presign', {}, { method: 'POST', body: { files: [{ filename, content_type: contentType }] } });
    slot = out?.files?.[0];
    if (!slot?.upload_url) throw new Error('no upload address came back');
  } catch (err) {
    throw new PostError('presign', `are.na wouldn’t take the file (${err.message}).`, err);
  }
  onStage('upload');
  try {
    // Straight to S3: the signature covers content-type and host, so send exactly that type and no are.na token.
    const res = await fetchImpl(slot.upload_url, { method: 'PUT', headers: { 'Content-Type': contentType }, body: blob, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!res.ok) throw Object.assign(new Error(`upload failed (${res.status})`), { status: res.status });
  } catch (err) {
    throw new PostError('upload', 'The file didn’t upload. Your browser may have blocked it, or the connection dropped.', err);
  }
  onStage('create');
  try {
    return await client.request('/blocks', {}, { method: 'POST', body: blockBody({ ...fields, url: publicUrlFor(slot.upload_url), channel }) });
  } catch (err) {
    throw new PostError('create', err.status === 403 ? 'You can’t add to that channel.' : `are.na wouldn’t make the block (${err.message}).`, err);
  }
}

export const blockLinkFor = (block) => `https://www.are.na/block/${block.id}`;
