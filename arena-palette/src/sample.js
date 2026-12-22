// sample.js: reading colours from an image's pixels for the Edit step's circles. Pure: `pixels` is
// { data, width, height } as returned by getImageData, and points are { x, y } as fractions of the image.

const clampUnit = (n) => Math.min(1, Math.max(0, n));
export const clampPoint = ({ x, y }) => ({ x: clampUnit(x), y: clampUnit(y) });

const toHex = (rgb) => '#' + rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');

// The average of the opaque pixels within `radius` of the point, or null if there are none.
export function sampleAt({ data, width, height }, point, radius = 1) {
  const { x, y } = clampPoint(point);
  const cx = Math.min(width - 1, Math.floor(x * width));
  const cy = Math.min(height - 1, Math.floor(y * height));
  const sum = [0, 0, 0];
  let count = 0;
  for (let py = Math.max(0, cy - radius); py <= Math.min(height - 1, cy + radius); py++) {
    for (let px = Math.max(0, cx - radius); px <= Math.min(width - 1, cx + radius); px++) {
      const o = (py * width + px) * 4;
      if (data[o + 3] < 128) continue;
      sum[0] += data[o]; sum[1] += data[o + 1]; sum[2] += data[o + 2];
      count++;
    }
  }
  return count ? toHex(sum.map(v => v / count)) : null;
}

// Where to start a circle: the pixel closest to the colour, keeping clear of the circles already placed.
// Color Thief doesn't say where a colour came from, so this is a good guess rather than the source.
export function nearestPoint({ data, width, height }, hex, taken = [], gap = 0.06) {
  const target = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  let best = null, bestScore = Infinity;
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      const o = (py * width + px) * 4;
      if (data[o + 3] < 128) continue;
      const score = (data[o] - target[0]) ** 2 + (data[o + 1] - target[1]) ** 2 + (data[o + 2] - target[2]) ** 2;
      if (score >= bestScore) continue;
      const point = { x: (px + 0.5) / width, y: (py + 0.5) / height };
      if (taken.some(t => Math.hypot(t.x - point.x, t.y - point.y) < gap)) continue;
      best = point; bestScore = score;
    }
  }
  return best || { x: 0.5, y: 0.5 };
}
