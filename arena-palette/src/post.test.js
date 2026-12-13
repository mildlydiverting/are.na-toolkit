import { describe, it, expect } from 'vitest';
import { paletteDescription, paletteTitle, postPalette } from './post.js';

const image = { id: 7, title: 'A [still] life', blockUrl: 'https://www.are.na/block/7' };
const palette = [{ hex: '#000000', name: 'Ink' }, { hex: '#ffffff', name: '' }];

describe('adding a palette to are.na', () => {
  it('credits the source and lists the colours', () => {
    expect(paletteTitle(image)).toBe('Palette from A still life');
    expect(paletteDescription(image, palette)).toBe('Colours from [A still life](https://www.are.na/block/7)\n\n`#000000` Ink  \n`#ffffff`');
  });
  it('presigns, uploads without the token, then makes the block', async () => {
    const calls = [];
    const client = { request: async (path, q, { body }) => { calls.push([path, body]); return path === '/uploads/presign' ? { files: [{ upload_url: 'https://s3/x.png?sig=1' }] } : { id: 9 }; } };
    const fetchImpl = async (url, opts) => { calls.push(['PUT', opts.headers]); return { ok: true }; };
    const block = await postPalette({ client, fetchImpl, blob: 'b', filename: 'x.png', channel: 3, fields: { image, palette, link: 'l' } });
    expect(block.id).toBe(9);
    expect(calls.map(c => c[0])).toEqual(['/uploads/presign', 'PUT', '/blocks']);
    expect(calls[1][1]).toEqual({ 'Content-Type': 'image/png' });
    expect(calls[2][1].value).toBe('https://s3/x.png');
    expect(calls[2][1].channels).toEqual([{ id: 3 }]);
  });
  it('stops at the first step that fails', async () => {
    const client = { request: async () => { throw Object.assign(new Error('nope'), { status: 401 }); } };
    await expect(postPalette({ client, fetchImpl: async () => { throw new Error('should not run'); }, fields: {} })).rejects.toThrow('wouldn’t take the file');
  });
});
