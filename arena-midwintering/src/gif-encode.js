// gif-encode.js: frames in, an animated GIF out. No DOM and no clock; gifenc is passed in, so this runs in Node too.
//
//   encodeGif({ gifenc, frameAt, frames, size, fps, … }) → { bytes, frames, colours } | null (if cancelled)
//
// One global palette is chosen from a handful of sampled frames, then every frame is written in full with that
// palette. (Storing only what changed was tried on 29 Nov: no smaller, because LZW already squeezes flat colour.)
// Plan: arena-midwintering-build-plan.md §8.1.

// 600 px at 25 fps: 20 fps was juddery (Kim), and this size came out near 13 MB in the Node test.
export const GIF_SPEC = { size: 600, fps: 25, maxColours: 256, paletteSamples: 8 };

export const gifFrameCount = (period, fps) => Math.round(period * fps);

// GIF stores delays in whole hundredths of a second, so only some frame rates are exact (25 fps = 40 ms, 33⅓ = 30 ms).
export function gifDelayMs(fps) {
  const ms = Math.round((1000 / fps) * 1e6) / 1e6;   // 100/3 fps is 30 ms, not 29.999…
  if (!Number.isInteger(ms) || ms % 10 !== 0) {
    throw new Error(`${fps} fps can't be stored exactly in a GIF (delays are whole hundredths of a second)`);
  }
  return ms;
}

const breathe = () => new Promise(resolve => setTimeout(resolve, 0));

// frameAt(i) returns the RGBA pixels (size × size × 4) of frame i. onProgress({ phase: 'palette' | 'frames', done, total }).
// isCancelled() is checked between frames; a cancelled run returns null.
export async function encodeGif({
  gifenc, frameAt, frames, size, fps,
  maxColours = GIF_SPEC.maxColours, paletteSamples = GIF_SPEC.paletteSamples,
  onProgress = () => {}, isCancelled = () => false, yieldEvery = 5,
}) {
  if (!gifenc?.GIFEncoder || !gifenc.quantize || !gifenc.applyPalette) throw new Error('gifenc is not available');
  if (!Number.isInteger(frames) || frames < 1) throw new Error('a GIF needs at least one frame');
  if (!(size > 0)) throw new Error('a GIF needs a size');
  const delay = gifDelayMs(fps);

  // Palette: spread a few frames across the loop, then quantise them together.
  const n = Math.min(paletteSamples, frames);
  const samples = [];
  for (let k = 0; k < n; k++) {
    if (isCancelled()) return null;
    samples.push(frameAt(Math.floor((k * frames) / n)));
    onProgress({ phase: 'palette', done: k + 1, total: n });
  }
  const all = new Uint8Array(samples.reduce((sum, s) => sum + s.length, 0));
  let offset = 0;
  for (const s of samples) { all.set(s, offset); offset += s.length; }
  const palette = gifenc.quantize(all, maxColours, { format: 'rgb565' }).map(c => c.slice(0, 3));
  await breathe();

  const gif = gifenc.GIFEncoder();
  for (let i = 0; i < frames; i++) {
    if (isCancelled()) return null;
    const index = gifenc.applyPalette(frameAt(i), palette, 'rgb565');
    gif.writeFrame(index, size, size, i === 0 ? { palette, delay, repeat: 0 } : { delay });
    onProgress({ phase: 'frames', done: i + 1, total: frames });
    if ((i + 1) % yieldEvery === 0) await breathe();   // let the page draw and answer clicks
  }
  gif.finish();
  return { bytes: gif.bytes(), frames, colours: palette.length };
}
