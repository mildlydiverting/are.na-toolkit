// drift.js: the motion engine for arena-midwintering. Pure: no DOM, no canvas, no clock.
//
//   driftField({ colours, seed, width, height }) → stars[]   (laid out once; sorted far → near, i.e. draw order)
//   starAt(star, t, { width, height, T })        → { x, y, rotation }   (where a star is at time t, in seconds)
//
// The motion is periodic. Every repeating term (falling laps, sway cycles, wobble cycles) is a whole number per
// period T, so starAt(star, t) equals starAt(star, t + T) and the live canvas and the GIF loop without a seam.
// Plan: arena-midwintering-build-plan.md §5.
import { pngRandom } from '../../shared/colour/stars.js';

// Everything that can be tuned by eye lives here.
export const DRIFT = {
  T:            30,              // seconds per loop (was 24; slowed 25% on 28 Nov)
  coverage:     0.30,            // share of side² the stars' bounding boxes add up to
  minH:         0.025,           // star height limits, as a share of side
  maxH:         0.35,
  sizeJitter:   0.15,            // ± share, seeded, so copies of one colour aren't identical
  depthJitter:  0.08,            // ± on depth, so near-equal sizes don't move identically
  LAPS:         [2, 3, 4],       // whole falls per period, far → near (1 : 1.5 : 2)
  swayAmp:      [0.12, 0.35],    // × star height, far → near
  wobbleAmp:    [0.10, 0.35],    // radians, far → near
  cycles:       [1, 2],          // sway and wobble cycles per period: one of these, seeded
  aspect:       7 / 8,           // the asterisk is 7 wide by 8 high
};

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const frac = (v) => ((v % 1) + 1) % 1;

// Each colour's share of the whole, summing to 1. Bad or missing proportions count as zero; if nothing is
// left, every colour counts the same.
function shares(colours) {
  const raw = colours.map(c => (Number.isFinite(c.proportion) && c.proportion > 0 ? c.proportion : 0));
  const total = raw.reduce((a, b) => a + b, 0);
  return total > 0 ? raw.map(r => r / total) : raw.map(() => 1 / colours.length);
}

// How many times each colour appears: one per colour on a square, about two on a 16:9 screen.
export function copiesFor(width, height) {
  const side = Math.min(width, height);
  return side > 0 ? Math.max(1, Math.round((width * height) / (side * side))) : 1;
}

export function driftField({ colours, seed, width, height, config = DRIFT }) {
  if (!colours?.length || !(width > 0) || !(height > 0)) return [];
  const rand = pngRandom(seed);
  const side = Math.min(width, height);
  const share = shares(colours);
  const copies = copiesFor(width, height);

  // One entry per star, colour by colour, with a seeded size jitter.
  const items = [];
  colours.forEach((col, colourIndex) => {
    for (let n = 0; n < copies; n++) {
      items.push({ col, colourIndex, weight: share[colourIndex], jitter: 1 + (rand() * 2 - 1) * config.sizeJitter });
    }
  });

  // Height ∝ √weight × jitter, scaled so the bounding boxes (aspect · h²) cover `coverage` of side², then clamped.
  const scale = Math.sqrt((config.coverage * side * side) / (config.aspect * items.reduce((s, it) => s + it.weight * it.jitter ** 2, 0)));
  const minH = config.minH * side, maxH = config.maxH * side;
  items.forEach(it => { it.h = clamp(scale * Math.sqrt(it.weight) * it.jitter, minH, maxH); });

  // Depth: size rank (0 smallest and furthest, 1 largest and nearest), plus a little seeded jitter.
  const bySize = items.map((_, i) => i).sort((a, b) => items[a].h - items[b].h || a - b);
  const rank = new Array(items.length);
  bySize.forEach((itemIndex, r) => { rank[itemIndex] = r; });
  items.forEach((it, i) => {
    const base = items.length > 1 ? rank[i] / (items.length - 1) : 0.5;
    it.d = clamp(base + (rand() * 2 - 1) * config.depthJitter, 0, 1);
  });

  const pick = (list) => list[Math.floor(rand() * list.length)];
  const stars = items.map((it, i) => {
    const { LAPS } = config;
    const d = it.d;
    return {
      id:           i,
      colourIndex:  it.colourIndex,
      hex:          it.col.hex,
      role:         it.col.role,
      h:            it.h,
      w:            it.h * config.aspect,
      d,
      laps:         LAPS[Math.min(LAPS.length - 1, Math.floor(d * LAPS.length))],
      x0:           rand() * width,
      phase0:       rand(),
      swayAmp:      it.h * lerp(config.swayAmp[0], config.swayAmp[1], d),
      swayCycles:   pick(config.cycles),
      swayPhase:    rand(),
      wobbleAmp:    lerp(config.wobbleAmp[0], config.wobbleAmp[1], d),
      wobbleCycles: pick(config.cycles),
      rot0:         rand() * TAU,
    };
  });

  // Draw order: far stars first, near stars on top (by depth, not raw size, so the jitter is respected).
  return stars.sort((a, b) => a.d - b.d || a.id - b.id);
}

// Where a star is at time t (seconds). Safe for any t, including negative.
export function starAt(star, t, { width, height, T = DRIFT.T }) {
  const u = t / T;
  const span = height + star.h;   // travel includes entering and leaving off-canvas
  return {
    x:        star.x0 + star.swayAmp * Math.sin(TAU * (star.swayCycles * u + star.swayPhase)),
    y:        frac(star.phase0 + star.laps * u) * span - star.h / 2,
    rotation: star.rot0 + star.wobbleAmp * Math.sin(TAU * star.wobbleCycles * u + star.rot0),
  };
}

// How solid star `index` of `count` is, `elapsed` seconds after they started appearing: each begins a little
// after the one before (in a jumbled order, so it isn't far-to-near), then fades up over `fade` seconds.
export function entranceAlpha(index, count, elapsed, { spread, fade }) {
  const place = count > 1 ? ((index * 7) % count) / (count - 1) : 0;
  const k = clamp((elapsed - place * spread) / fade, 0, 1);
  return k * k * (3 - 2 * k);   // eases in and out
}
