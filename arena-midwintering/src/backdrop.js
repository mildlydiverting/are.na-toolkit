// backdrop.js: trial backgrounds behind the stars, for Kim to compare (review D14). Screen only: saved files
// stay plain. Test switch: add ?bg=plain, blur or glow to the address. Delete the losers once one is chosen.
//
//   glowSpots(colours, seed) → [{ x, y, r, hex }]   (fractions of the screen; r as a share of the long side)
//   paintBackdrop(ctx, { kind, image, colours, seed, width, height, look })
import { pngRandom } from '../../shared/colour/stars.js';

export const BACKDROPS = ['plain', 'blur', 'glow'];

export function glowSpots(colours, seed, count = 5) {
  const rand = pngRandom(seed);
  const top = [...colours].sort((a, b) => (b.proportion || 0) - (a.proportion || 0)).slice(0, count);
  return top.map(c => ({ hex: c.hex, x: rand(), y: rand(), r: 0.3 + rand() * 0.3 }));
}

// A blur by shrinking the picture to a few pixels and letting the browser smooth it back up. (ctx.filter isn't
// available in Safari.)
const small = new WeakMap();
function shrunk(image, size) {
  const key = `${size}`;
  const made = small.get(image);
  if (made?.key === key) return made.canvas;
  const canvas = document.createElement('canvas');
  const scale = size / Math.max(image.naturalWidth || image.width, image.naturalHeight || image.height);
  canvas.width = Math.max(2, Math.round((image.naturalWidth || image.width) * scale));
  canvas.height = Math.max(2, Math.round((image.naturalHeight || image.height) * scale));
  const g = canvas.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(image, 0, 0, canvas.width, canvas.height);
  small.set(image, { key, canvas });
  return canvas;
}

// Draws over the already-filled page colour. look = { tone, glow, blurPixels, bg }.
export function paintBackdrop(g, { kind, image, colours, seed, width, height, look }) {
  if (kind === 'blur' && image) {
    const src = shrunk(image, look.blurPixels);
    const scale = Math.max(width / src.width, height / src.height);
    const w = src.width * scale, h = src.height * scale;
    g.save();
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, (width - w) / 2, (height - h) / 2, w, h);
    g.globalAlpha = look.tone;            // pulled back towards the page colour, so words stay readable
    g.fillStyle = look.bg;
    g.fillRect(0, 0, width, height);
    g.restore();
  } else if (kind === 'glow') {
    g.save();
    g.globalAlpha = look.glow;
    for (const s of glowSpots(colours, seed)) {
      const x = s.x * width, y = s.y * height, r = s.r * Math.max(width, height);
      const fill = g.createRadialGradient(x, y, 0, x, y, r);
      fill.addColorStop(0, s.hex);
      fill.addColorStop(1, `${s.hex}00`);
      g.fillStyle = fill;
      g.fillRect(0, 0, width, height);
    }
    g.restore();
  }
}
