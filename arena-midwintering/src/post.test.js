import { describe, it, expect } from 'vitest';
import {
  POST_CHANNEL, SOURCE_TITLE, LIMITS, cleanText, altTextFor, descriptionFor, metadataFor, publicUrlFor, blockBody,
  postTitle, resolveChannel, postGlimmers, PostError, blockLinkFor,
} from './post.js';

const URLS = { blockUrl: 'https://www.are.na/block/123', bookmarkUrl: 'https://example.test/m.html?block=123&seed=7' };

describe('cleanText', () => {
  it('trims, tidies line endings and cuts to the limit', () => {
    expect(cleanText('  hello\r\nthere  ', 50)).toBe('hello\nthere');
    expect(cleanText('abcdef', 3)).toBe('abc');
    expect(cleanText(null, 5)).toBe('');
  });
  it('counts emoji as one character', () => {
    expect(cleanText('🌟🌟🌟', 2)).toBe('🌟🌟');
  });
});

describe('postTitle', () => {
  it('uses a short wish whole', () => { expect(postTitle({ wish: 'More light', blockTitle: 'Moss' })).toBe('More light'); });
  it('flattens line breaks', () => { expect(postTitle({ wish: 'a\n\nb', blockTitle: 'Moss' })).toBe('a b'); });
  it('cuts a long wish at a word boundary with an ellipsis', () => {
    const t = postTitle({ wish: 'I hope for a quiet year with long slow mornings and plenty of time to draw', blockTitle: 'Moss' });
    expect(t.endsWith('…')).toBe(true);
    expect(Array.from(t).length).toBeLessThanOrEqual(LIMITS.title + 1);
    expect(t).toBe('I hope for a quiet year with long slow mornings and plenty…');
  });
  it('cuts one very long word hard, keeping every character it keeps', () => {
    const t = postTitle({ wish: 'x'.repeat(100), blockTitle: 'Moss' });
    expect(t).toBe('x'.repeat(60) + '…');
  });
  it('does not split a word that ends exactly at the limit', () => {
    const w = 'a'.repeat(59) + ' bcd';
    expect(postTitle({ wish: w, blockTitle: 'M' })).toBe('a'.repeat(59) + '…');
  });
  it('falls back to the block title, or a plain word', () => {
    expect(postTitle({ wish: '', blockTitle: 'Moss' })).toBe('Glimmers from Moss');
    expect(postTitle({ wish: '   ', blockTitle: '' })).toBe('Glimmers');
  });
});

describe('descriptionFor', () => {
  const f = { blockTitle: 'Moss', blockUrl: URLS.blockUrl, toolUrl: 'https://tool.test/', channelUrl: 'https://www.are.na/x/midwintering' };
  const credit = 'A [midwintering glimmer](https://tool.test/) created from block [123 - Moss](https://www.are.na/block/123)';
  const channel = 'See everyone’s hope for the future at [Are.na midwintering channel](https://www.are.na/x/midwintering)';
  it('has the wish, the words, the credit and the channel, each on its own line', () => {
    expect(descriptionFor({ ...f, wish: 'Rest.', words: ['gold', ' gulls', ''] })).toBe(`Rest.\n\nRemembering: gold, gulls\n\n${credit}\n\n${channel}`);
  });
  it('leaves out the wish or the words when there are none', () => {
    expect(descriptionFor({ ...f, wish: '' })).toBe(`${credit}\n\n${channel}`);
  });
  it('keeps the wish’s markdown and paragraphs', () => {
    expect(descriptionFor({ ...f, wish: 'more *light*\n\ntwo' })).toContain('more *light*\n\ntwo\n\nA [');
  });
  it('leaves brackets out of the title, and names an untitled block', () => {
    expect(descriptionFor({ ...f, wish: '', blockTitle: 'A [b] c' })).toContain('[123 - A b c]');
    expect(descriptionFor({ ...f, wish: '', blockTitle: '' })).toContain('created from block [123](');
  });
  it('keeps a source title with line breaks in it to one short line', () => {
    const blockTitle = 'In the early 1900s, new printing methods made detailed illustrations easier.\n\nPa...';
    const short = 'In the early 1900s, new printing methods made detailed…';
    expect(descriptionFor({ ...f, wish: '', blockTitle })).toContain(`[123 - ${short}](${URLS.blockUrl})`);
    expect(altTextFor(blockTitle, 123)).toContain(`${short}, block 123`);
    expect(postTitle({ wish: '', blockTitle: 'Moss\n\nand fern' })).toBe('Glimmers from Moss and fern');
  });
});

describe('altTextFor and metadataFor', () => {
  it('describes the picture, not the wish', () => {
    expect(altTextFor('Moss', 123)).toBe('Falling Are.na asterisks, gentle as snow, in colours taken from Moss, block 123');
    expect(altTextFor('', 123)).toBe('Falling Are.na asterisks, gentle as snow, in colours taken from block 123');
  });
  it('records provenance and drops what is empty', () => {
    expect(metadataFor({ blockId: 123, seed: 7, colours: [{ hex: '#aabbcc' }, { hex: '#112233' }], wish: 'Hi' }))
      .toEqual({ mdtk_midwintering_source: '123', mdtk_midwintering_seed: 7, mdtk_midwintering_colours: '#aabbcc,#112233', mdtk_midwintering_wish: 'Hi' });
  });
});

describe('blockBody', () => {
  it('has every field, with the bookmark as the source URL and one channel', () => {
    const b = blockBody({ url: 'https://s3.test/k.png', channel: POST_CHANNEL, blockId: 123, blockTitle: 'Moss', ...URLS, seed: 7, colours: [], wish: 'Hi', words: ['gold', 'gulls', 'salt'] });
    expect(b).toMatchObject({ value: 'https://s3.test/k.png', channels: [{ id: POST_CHANNEL }], title: 'Hi' });
    expect(b.description).toContain('Remembering: gold, gulls, salt');
    expect(b.channel_ids).toBe(undefined);   // channels or channel_ids, never both
  });
  it('always sets the source title and the source URL', () => {
    const b = blockBody({ url: 'https://s3.test/k.png', channel: POST_CHANNEL, blockId: 123, blockTitle: 'Moss', ...URLS, seed: 7, colours: [], wish: '' });
    expect(SOURCE_TITLE).toBe('midwintering (animated view)');
    expect(b.original_source_title).toBe('midwintering (animated view)');
    expect(b.original_source_url).toBe(URLS.bookmarkUrl);
  });
  it('has no name anywhere', () => {
    const b = blockBody({ url: 'u', channel: 'c', blockId: 1, blockTitle: 'T', ...URLS, seed: 1, colours: [], wish: 'Hi', name: 'Kim' });
    expect(JSON.stringify(b)).not.toContain('Kim');
    expect(b.metadata.mdtk_midwintering_name).toBe(undefined);
  });
  it('posts to the midwintering channel', () => { expect(POST_CHANNEL).toBe('midwintering'); });
  it('strips the signature from an upload address', () => {
    expect(publicUrlFor('https://s3.amazonaws.com/b/uploads/u/f.png?X-Amz-Signature=abc&x=1')).toBe('https://s3.amazonaws.com/b/uploads/u/f.png');
  });
});

describe('postGlimmers', () => {
  const fields = { blockId: 123, blockTitle: 'Moss', ...URLS, seed: 7, colours: [], wish: 'Hi', name: '' };
  function setup({ putStatus = 200, createError = null, presignError = null, putThrows = false } = {}) {
    const log = [];
    const client = {
      async request(path, params, opts) {
        log.push({ kind: 'client', path, method: opts?.method, body: opts?.body });
        if (path === '/uploads/presign') { if (presignError) throw presignError; return { files: [{ upload_url: 'https://s3.test/up/f.png?sig=1', key: 'up/f.png', content_type: 'image/png' }], expires_in: 3600 }; }
        if (createError) throw createError;
        return { id: 999, type: 'Image' };
      },
    };
    const fetchImpl = async (url, init) => { log.push({ kind: 'put', url, init }); if (putThrows) throw new TypeError('Failed to fetch'); return { ok: putStatus < 400, status: putStatus }; };
    return { log, client, fetchImpl };
  }
  const run = (s, extra = {}) => postGlimmers({ client: s.client, fetchImpl: s.fetchImpl, blob: new Uint8Array([1]), filename: 'f.png', contentType: 'image/png', channel: POST_CHANNEL, fields, ...extra });

  it('presigns, uploads, then creates, in that order', async () => {
    const s = setup(); const stages = [];
    const block = await run(s, { onStage: x => stages.push(x) });
    expect(block.id).toBe(999);
    expect(stages).toEqual(['presign', 'upload', 'create']);
    expect(s.log.map(e => e.kind === 'put' ? 'PUT' : `${e.method} ${e.path}`)).toEqual(['POST /uploads/presign', 'PUT', 'POST /blocks']);
  });
  it('asks for the right file, and PUTs with only the signed content type', async () => {
    const s = setup(); await run(s);
    expect(s.log[0].body).toEqual({ files: [{ filename: 'f.png', content_type: 'image/png' }] });
    expect(s.log[1].url).toBe('https://s3.test/up/f.png?sig=1');
    expect(s.log[1].init.headers).toEqual({ 'Content-Type': 'image/png' });   // no Authorization to S3
  });
  it('creates the block from the unsigned address', async () => {
    const s = setup(); await run(s);
    expect(s.log[2].body.value).toBe('https://s3.test/up/f.png');
  });
  it('stops at a failed upload and never creates a block', async () => {
    for (const opts of [{ putStatus: 403 }, { putThrows: true }]) {
      const s = setup(opts);
      const err = await run(s).catch(e => e);
      expect(err).toBeInstanceOf(PostError);
      expect(err.stage).toBe('upload');
      expect(s.log.some(e => e.path === '/blocks')).toBe(false);
    }
  });
  it('reports a failed presign without uploading', async () => {
    const s = setup({ presignError: Object.assign(new Error('nope'), { status: 401 }) });
    const err = await run(s).catch(e => e);
    expect(err.stage).toBe('presign');
    expect(s.log.some(e => e.kind === 'put')).toBe(false);
  });
  it('says so kindly when the channel is closed to the person', async () => {
    const err = await run(setup({ createError: Object.assign(new Error('forbidden'), { status: 403 }) })).catch(e => e);
    expect(err.stage).toBe('create');
    expect(err.message).toBe('You can’t add to that channel.');
  });
  it('finds a channel’s id and name', async () => {
    expect(await resolveChannel({ getChannel: async () => ({ id: 5, slug: 's', title: 'T' }) }, 's')).toEqual({ id: 5, slug: 's', title: 'T' });
    expect(blockLinkFor({ id: 9 })).toBe('https://www.are.na/block/9');
  });
});
