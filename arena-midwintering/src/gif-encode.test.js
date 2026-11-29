import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { GIF_SPEC, gifFrameCount, gifDelayMs, encodeGif } from './gif-encode.js';

// The vendored gifenc is a classic-script file that defines a `gifenc` global; load it the same way here.
const gifenc = new Function(readFileSync(new URL('../../shared/third_party/gifenc.js', import.meta.url), 'utf8') + '; return gifenc;')();

const SIZE = 24;
// A bar that moves one pixel a frame over a plain background: a few flat colours, like the real thing.
function frameAt(i) {
  const px = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const o = (y * SIZE + x) * 4;
    const bar = x >= i % SIZE && x < (i % SIZE) + 4 && y > 8 && y < 16;
    const c = bar ? [228, 87, 46] : y < 4 ? [41, 51, 92] : [245, 241, 240];
    px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = 255;
  }
  return px;
}
const run = (extra = {}) => encodeGif({ gifenc, frameAt, frames: 12, size: SIZE, fps: 25, ...extra });

// Walks the GIF's blocks and reports what a viewer would see.
function readGif(bytes) {
  const text = (a, n) => String.fromCharCode(...bytes.slice(a, a + n));
  const info = { header: text(0, 6), width: bytes[6] | (bytes[7] << 8), height: bytes[8] | (bytes[9] << 8), delays: [], frames: 0, loop: null, end: bytes[bytes.length - 1] };
  let i = 13 + (bytes[10] & 0x80 ? 3 * (1 << ((bytes[10] & 7) + 1)) : 0);
  while (i < bytes.length) {
    if (bytes[i] === 0x21 && bytes[i + 1] === 0xf9) { info.delays.push(bytes[i + 4] | (bytes[i + 5] << 8)); i += 8; }
    else if (bytes[i] === 0x21 && bytes[i + 1] === 0xff) {
      if (text(i + 3, 11) === 'NETSCAPE2.0') info.loop = bytes[i + 16] | (bytes[i + 17] << 8);
      i += 2; while (bytes[i]) i += bytes[i] + 1; i += 1;
    } else if (bytes[i] === 0x2c) {
      info.frames++;
      const local = bytes[i + 9] & 0x80;
      i += 10 + (local ? 3 * (1 << ((bytes[i + 9] & 7) + 1)) : 0) + 1;
      while (bytes[i]) i += bytes[i] + 1; i += 1;
    } else break;
  }
  return info;
}

describe('gifDelayMs and gifFrameCount', () => {
  it('stores 25 fps as 40 ms, 33⅓ fps as 30 ms and 12.5 fps as 80 ms', () => {
    expect(gifDelayMs(25)).toBe(40);
    expect(gifDelayMs(12.5)).toBe(80);
    expect(gifDelayMs(100 / 3)).toBe(30);
  });
  it('refuses rates a GIF cannot store exactly', () => {
    for (const fps of [15, 24, 30, 60]) expect(() => gifDelayMs(fps), String(fps)).toThrow();
  });
  it('counts one period of frames', () => {
    expect(gifFrameCount(30, 25)).toBe(750);
    expect(gifFrameCount(24, 12.5)).toBe(300);
  });
  it('starts from 600 px at 25 fps', () => {
    expect(GIF_SPEC).toMatchObject({ size: 600, fps: 25 });
  });
});

describe('encodeGif', () => {
  it('writes a GIF89a of the right size, with every frame, looping forever', async () => {
    const out = await run();
    const gif = readGif(out.bytes);
    expect(gif.header).toBe('GIF89a');
    expect([gif.width, gif.height]).toEqual([SIZE, SIZE]);
    expect(gif.frames).toBe(12);
    expect(gif.loop).toBe(0);
    expect(gif.end).toBe(0x3b);
    expect(out.frames).toBe(12);
  });
  it('gives every frame a 4 cs delay at 25 fps', async () => {
    const gif = readGif((await run()).bytes);
    expect(gif.delays).toHaveLength(12);
    expect(new Set(gif.delays)).toEqual(new Set([4]));
  });
  it('uses a palette of at most 256 colours that covers the few colours in the frames', async () => {
    const out = await run();
    expect(out.colours).toBeLessThanOrEqual(256);
    expect(out.colours).toBeGreaterThanOrEqual(3);
  });
  it('gives the same bytes for the same frames', async () => {
    const a = await run(), b = await run();
    expect(Array.from(a.bytes)).toEqual(Array.from(b.bytes));
  });
  it('works with a single frame', async () => {
    const gif = readGif((await run({ frames: 1 })).bytes);
    expect(gif.frames).toBe(1);
  });
  it('reports palette progress, then frame progress ending at the total', async () => {
    const seen = [];
    await run({ onProgress: (p) => seen.push(p) });
    expect(seen[0].phase).toBe('palette');
    const frames = seen.filter(p => p.phase === 'frames');
    expect(frames).toHaveLength(12);
    expect(frames[frames.length - 1]).toEqual({ phase: 'frames', done: 12, total: 12 });
    expect(frames.map(p => p.done)).toEqual(frames.map((_, i) => i + 1));
  });
  it('returns null if cancelled, before or part-way through', async () => {
    expect(await run({ isCancelled: () => true })).toBeNull();
    let calls = 0;
    expect(await run({ isCancelled: () => ++calls > 12 })).toBeNull();
  });
  it('rejects bad input', async () => {
    await expect(run({ fps: 30 })).rejects.toThrow();
    await expect(run({ frames: 0 })).rejects.toThrow();
    await expect(run({ size: 0 })).rejects.toThrow();
    await expect(run({ gifenc: {} })).rejects.toThrow();
  });
});
