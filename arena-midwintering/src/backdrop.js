// backdrop.js: the background behind the stars (review D14). Glow is the one in use; blur and plain are kept in
// case of a change of mind (set `backdrop` in app.js). Screen only: saved files stay plain.
//
//   glowSpots(colours, seed) → [{ x, y, r, hex }]   (fractions of the screen; r as a share of the long side)
//   paintBackdrop(ctx, { kind, image, colours, seed, width, height, look })
import { pngRandom } from '../../shared/colour/stars.js';

export const BACKDROPS = ['plain', 'blur', 'glow'];

// turn: 0–1 through the drift cycle. Each spot circles gently from its own starting point, and 0 and 1 match.
export function glowSpots(colours, seed, count = 5, turn = 0) {
  const rand = pngRandom(seed);
  const top = [...colours].sort((a, b) => (b.proportion || 0) - (a.proportion || 0)).slice(0, count);
  return top.map((c, i) => {
    const x = rand(), y = rand(), r = 0.3 + rand() * 0.3;
    const angle = 2 * Math.PI * (turn + i / count);
    return { hex: c.hex, r, x: x + 0.08 * Math.cos(angle), y: y + 0.08 * Math.sin(angle) };
  });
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
    for (const s of glowSpots(colours, seed, 5, look.turn || 0)) {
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
