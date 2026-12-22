// post.js: "Add to are.na": the block's words, then presign → PUT the PNG → create the block.
// No DOM; the are.na client and fetch are passed in. Same calls as arena-midwintering/src/post.js.

const plainLabel = (s) => String(s || '').replace(/[[\]]/g, '').replace(/\s+/g, ' ').trim();

export function paletteTitle(image) {
  const name = plainLabel(image.title) || `block ${image.id}`;
  return Array.from(`Palette from ${name}`).slice(0, 80).join('');
}

// Credit first, then the colours as "`#hex` name". The ticks stop markdown reading "#" as a heading; the two
// spaces at the end of a line are markdown's line break, so each colour stays on its own line.
export function paletteDescription(image, palette) {
  const label = plainLabel(image.title) || `block ${image.id}`;
  const colours = palette.map(c => [`\`${c.hex}\``, c.name].filter(Boolean).join(' ')).join('  \n');
  return `Colours from [${label}](${image.blockUrl})\n\n${colours}`;
}

export const paletteAltText = (image, palette) =>
  `A colour palette of ${palette.length} colours taken from ${plainLabel(image.title) || `block ${image.id}`}`;

// `link` reopens the source image in the tool.
export function paletteBlockBody({ url, channel, image, palette, link }) {
  return {
    value: url,
    channels: [{ id: channel }],
    title: paletteTitle(image),
    description: paletteDescription(image, palette),
    alt_text: paletteAltText(image, palette),
    original_source_url: link,
    original_source_title: 'Are.na Palette',
  };
}

export class PalettePostError extends Error {
  constructor(message, cause) { super(message); this.name = 'PalettePostError'; this.status = cause?.status; }
}

// Uploads `blob`, then makes the block in `channel` (an id). Resolves to the new block.
export async function postPalette({ client, fetchImpl, blob, filename, channel, fields }) {
  let slot;
  try {
    const out = await client.request('/uploads/presign', {}, { method: 'POST', body: { files: [{ filename, content_type: 'image/png' }] } });
    slot = out?.files?.[0];
    if (!slot?.upload_url) throw new Error('no upload address came back');
  } catch (err) {
    throw new PalettePostError(`are.na wouldn’t take the file (${err.message}).`, err);
  }
  try {
    // Straight to storage: send exactly the signed type, and no are.na token.
    const res = await fetchImpl(slot.upload_url, { method: 'PUT', headers: { 'Content-Type': 'image/png' }, body: blob, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!res.ok) throw new Error(`upload failed (${res.status})`);
  } catch (err) {
    throw new PalettePostError('The picture didn’t upload. Your browser may have blocked it, or the connection dropped.', err);
  }
  try {
    const url = slot.upload_url.split('?')[0];
    return await client.request('/blocks', {}, { method: 'POST', body: paletteBlockBody({ ...fields, url, channel }) });
  } catch (err) {
    throw new PalettePostError(err.status === 403 ? 'You can’t add to that channel.' : `are.na wouldn’t make the block (${err.message}).`, err);
  }
}
