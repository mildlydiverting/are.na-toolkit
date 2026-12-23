// post.js: wish and post. Builds the block's text, then presign → PUT to S3 → create the block.
// No DOM; the are.na client and fetch are passed in, so Node can test the order and the bodies.
// Endpoints: POST /v3/uploads/presign (answers { files: [{ upload_url, key, content_type }], expires_in }),
// then POST /v3/blocks (https://www.are.na/developers/explore/block/post-block).

// Where wishes go: https://www.are.na/kim-plowright/midwintering. It has to be open for other people to add to it.
// (It was zz-test-channel until 23 Dec 2026.)
export const POST_CHANNEL = 'midwintering';
export const LIMITS = { wish: 500, title: 60 };
// are.na shows who posted, so there is no name field. The source title and URL go on every block (Kim, 29 Nov).
export const SOURCE_TITLE = 'midwintering (animated view)';
export const COPY = {
  wishQuestion: 'As the year turns, what hope or wish do you want to share? What glimmers do you want to send out in the dark?',
  wishPlaceholder: 'My wish for the person reading this would be…',
  wishPlaceholderSignedOut: 'My wish for the year ahead would be…',
  wishHint: 'Your wish will be posted with your glimmers. Nothing else you’ve written goes on are.na.',
  wishHintSignedOut: 'Your wish won’t be posted. You can save it with your writing at the end.',
  publicNote: 'Your wish will be public on are.na.',
};

// Trim, tidy line endings, cut to `max` characters (counting code points, so emoji aren't split).
export function cleanText(text, max) {
  return Array.from(String(text ?? '').replace(/\r\n?/g, '\n').trim()).slice(0, max).join('').trim();
}

// One line of at most LIMITS.title characters, cut at a word boundary (a single long word is cut hard). Block titles
// on are.na can hold line breaks, and a blank line inside a Markdown link breaks it.
export function shortTitle(text) {
  const w = String(text ?? '').replace(/\s+/g, ' ').trim();
  const chars = Array.from(w);
  if (chars.length <= LIMITS.title) return w;
  const head = chars.slice(0, LIMITS.title).join('');
  const space = head.lastIndexOf(' ');
  const cut = chars[LIMITS.title] === ' ' || space < 1 ? head : head.slice(0, space);   // no space at all: a hard cut
  return `${cut.trimEnd()}…`;
}

// The block's title is the start of the wish; no wish gives a fallback.
export function titleFrom(wish, blockTitle) {
  const source = shortTitle(blockTitle);
  return shortTitle(cleanText(wish, LIMITS.wish)) || (source ? `Glimmers from ${source}` : 'Glimmers');
}

export const altTextFor = (blockTitle, blockId) =>
  `Falling Are.na asterisks, gentle as snow, in colours taken from ${shortTitle(blockTitle) ? `${shortTitle(blockTitle)}, ` : ''}block ${blockId}`;

// The title is the three words. With none, it falls back to the start of the wish.
export function postTitle({ words, wish, blockTitle }) {
  const w = (words || []).map(x => String(x ?? '').trim()).filter(Boolean);
  return w.length ? w.join(', ') : titleFrom(wish, blockTitle);
}

// The description as paragraphs, each a list of strings and links, so the preview can show what are.na will:
// the wish, then where the glimmers came from, then where everyone else's wishes are.
export function descriptionParts({ wish, blockTitle, blockUrl, toolUrl, channelUrl }) {
  const label = shortTitle(String(blockTitle ?? '').replace(/[[\]]/g, '')) || `block ${blockUrl.split('/').pop()}`;
  const parts = [];
  const w = cleanText(wish, LIMITS.wish);
  if (w) parts.push([w]);
  parts.push(['A ', { text: 'midwintering glimmer', url: toolUrl }, ' from ', { text: label, url: blockUrl }]);
  if (channelUrl) parts.push(['See everyone’s hope for the future at ', { text: 'Are.na midwintering channel', url: channelUrl }]);
  return parts;
}

// Markdown, with a blank line between paragraphs so each shows on its own line. The wish is passed on as typed
// (Kim, 29 Nov).
export const descriptionFor = (fields) => descriptionParts(fields)
  .map(p => p.map(x => (typeof x === 'string' ? x : `[${x.text}](${x.url})`)).join(''))
  .join('\n\n');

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

export function blockBody({ url, channel, blockId, blockTitle, blockUrl, bookmarkUrl, seed, colours, wish, words, toolUrl, channelUrl }) {
  return {
    value: url,
    channels: [{ id: channel }],
    title: postTitle({ words, wish, blockTitle }),
    description: descriptionFor({ wish, blockTitle, blockUrl, toolUrl, channelUrl }),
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
