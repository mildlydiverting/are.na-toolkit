// exports/png.js: canvas renderers (bars, dots, stars) and PNG downloads.
import { rgbToHex, hexToRgb, textColour } from '../../../shared/colour/colour.js';
import { exportSlug } from './text.js';
import { createSvgContext } from './svg.js';
import { LOGO_PATH_D, drawLogoOnCanvas, drawChrome, ASTERISK_PATH_D, svgPath, pngRandom, pngHashString } from '../../../shared/colour/stars.js';

// ── PNG RENDERER — shared ─────────────────────────────────────────────────────

export function loadImageForCanvas(url) {
  return new Promise(resolve => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload  = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

// The renderers draw at most this many base colours (the extraction maximum).
export const PNG_MAX_COLOURS = 12;

// Map the page's state to the renderer data shape. `state` = { image, imageEl, palette, semantic, ramps }:
// the v1-shaped image, its loaded element, S.palette ([{ hex, proportion, … }]), S.semantic
// ([{ role, hex, proportion, … }]) and rampsFor() output, or null for base colours only.
// Ramp steps run light → dark; the renderers draw darkest first (as v1 did), so `tones` is reversed
// and `baseIndex` is the extracted colour's place in that reversed list.
export function buildRendererData(state) {
  if (!state?.palette?.length || !state.image) return null;

  const ramps = state.ramps || null;
  const palette = state.palette.slice(0, PNG_MAX_COLOURS).map((c, i) => {
    const ramp = ramps?.[i];
    return {
      base:       rgbToHex(hexToRgb(c.hex)),
      proportion: c.proportion ?? 0,
      tones:      ramp ? [...ramp.steps].reverse() : null,
      baseIndex:  ramp ? ramp.steps.length - 1 - ramp.markerIndex : null,
    };
  });

  const semanticList = (state.semantic || []).map(({ role, hex, proportion }) => ({ role, hex, proportion: proportion ?? 0 }));
  const semMap = {};
  semanticList.forEach(({ role, hex }) => { semMap[role] = hex; });
  const semantic = {
    darkVibrant:  semMap['DarkVibrant']  || null,
    vibrant:      semMap['Vibrant']      || null,
    lightVibrant: semMap['LightVibrant'] || null,
    darkMuted:    semMap['DarkMuted']    || null,
    muted:        semMap['Muted']        || null,
    lightMuted:   semMap['LightMuted']   || null,
  };

  // blockUrl: strip protocol and www  e.g. "are.na/block/12345678"
  const rawUrl = state.image.blockUrl || '';
  const blockUrl = rawUrl.replace(/^https?:\/\/(www\.)?/, '');

  return {
    blockUrl,
    imageUrl: state.image.original || state.imageEl?.src || '',
    seed:     Number(state.image.id) || pngHashString(blockUrl),
    palette,
    semantic,
    semanticList,
    base:       state.base !== false,
    background: state.background || null,
  };
}

// The cells one palette row draws, darkest first: the ramp, or just the base colour.
export const pngRowColours = (col) => col.tones || [col.base];

// Clears the card, lays down the background colour if there is one, and returns the colour for the
// logo and link: black, or near-white on a dark background.
function startCard(ctx, data) {
  ctx.clearRect(0, 0, 1200, 1200);
  if (!data.background) return '#000000';
  ctx.fillStyle = data.background;
  ctx.fillRect(0, 0, 1200, 1200);
  const rgb = hexToRgb(ctx.fillStyle);   // the canvas hands any CSS colour back as #rrggbb
  return textColour(rgb) === '#1a1814' ? '#000000' : '#f5f3ef';
}

// ── PNG RENDERER — BARS 2 ─────────────────────────────────────────────────────

// Cells for one row of the bars grid: [x, width] for each of n tones, evenly spaced across v1's grid
// (x 100 to 570, 10 px gaps). Edges are rounded to whole pixels so neighbouring cells don't blur.
export const BARS_GRID = { x: 100, width: 470, gap: 10 };
export function barsRowCells(n) {
  const { x, width, gap } = BARS_GRID;
  const w = (width - gap * (n - 1)) / n;
  return Array.from({ length: n }, (_, j) => {
    const x0 = Math.round(x + j * (w + gap));
    return [x0, Math.round(x + j * (w + gap) + w) - x0];
  });
}

export async function renderBars(canvas, data) {
  const ctx = canvas.getContext('2d');
  const ink = startCard(ctx, data);

  const CELL = 50, GUTTER = 10, STEP = 60, DOUBLE = 110, DSTEP = 120;
  const GRID_X = 100, GRID_Y = 100, BOT_Y = 880;
  const IMG_X = 580, IMG_Y = 100, IMG_W = 520, IMG_H = 950;

  const palette = data.palette.slice(0, 12);
  const sem = data.semantic;

  function cell(x, y, w, h, colour) {
    if (!colour) return;
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, w, h);
  }

  // Ramp grid: one row per colour, every tone the same width (darkest left). Base only: one full-width bar.
  palette.forEach((col, i) => {
    const y = GRID_Y + i * STEP;
    const colours = data.base || col.tones ? pngRowColours(col) : [];
    barsRowCells(colours.length).forEach(([x, w], j) => cell(x, y, w, CELL, colours[j]));
  });

  // Bottom section — palette colours in groups of 4
  const palCols = [0,1,2,3].map(i => i * STEP + GRID_X);
  const XSEM1 = GRID_X + STEP * 4;
  const XSEM2 = XSEM1 + DSTEP;
  const botRows = [BOT_Y, BOT_Y + STEP, BOT_Y + STEP * 2];

  [[0,1,2,3],[4,5,6,7],[8,9,10,11]].forEach((idxs, rowI) => {
    const y = botRows[rowI];
    idxs.forEach((pi, ci) => {
      if (data.base && pi < palette.length) cell(palCols[ci], y, CELL, CELL, palette[pi].base);
    });
  });

  // Semantic colours — dark / mid / light rows
  [
    [sem.darkMuted,  sem.darkVibrant],
    [sem.muted,      sem.vibrant],
    [sem.lightMuted, sem.lightVibrant],
  ].forEach(([left, right], rowI) => {
    const y = botRows[rowI];
    cell(XSEM1, y, DOUBLE, CELL, left);
    cell(XSEM2, y, DOUBLE, CELL, right);
  });

  // Image with centre-crop
  const img = await loadImageForCanvas(data.imageUrl);
  if (img) {
    const srcAspect = img.width / img.height;
    const dstAspect = IMG_W / IMG_H;
    let sx, sy, sw, sh;
    if (srcAspect > dstAspect) {
      sh = img.height; sw = sh * dstAspect;
      sx = (img.width - sw) / 2; sy = 0;
    } else {
      sw = img.width; sh = sw / dstAspect;
      sx = 0; sy = (img.height - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, IMG_X, IMG_Y, IMG_W, IMG_H);
  }

  drawChrome(ctx, data.blockUrl, 85, 1070, 65, 40, ink, ink);
}

// ── PNG RENDERER — DOTS 1 ─────────────────────────────────────────────────────

export function buildDotSequence(palette, semantic, base = true) {
  const dots = [];
  palette.slice(0, PNG_MAX_COLOURS).forEach(col => { if (base || col.tones) dots.push(...pngRowColours(col)); });
  [semantic.darkVibrant, semantic.vibrant, semantic.lightVibrant,
   semantic.darkMuted, semantic.muted, semantic.lightMuted].forEach(c => {
    if (c) dots.push(c);
  });
  return dots;
}

// Dot positions for n dots in the 1000 px field at (100, 100). Up to 100 dots this is v1's grid
// (10 columns, 100 px apart, radius 30); more dots get a finer square grid so they still fit.
export function dotsLayout(n) {
  const cols = Math.max(10, Math.ceil(Math.sqrt(n)));
  const grid = 1000 / cols;
  return {
    r: grid * 0.3,
    centre: (i) => ({ x: 100 + (i % cols) * grid + grid / 2, y: 100 + Math.floor(i / cols) * grid + grid / 2 }),
  };
}

export async function renderDots(canvas, data, withBackground) {
  const ctx = canvas.getContext('2d');
  let ink = startCard(ctx, data);

  if (withBackground) {
    ink = '#000000';
    const img = await loadImageForCanvas(data.imageUrl);
    if (img) {
      // Centre-crop the source image to a square first
      const srcAspect = img.width / img.height;
      let sx, sy, sw, sh;
      if (srcAspect > 1) {
        sh = img.height; sw = sh; sx = (img.width - sw) / 2; sy = 0;
      } else {
        sw = img.width; sh = sw; sx = 0; sy = (img.height - sh) / 2;
      }

      // Multi-pass downscale blur — each halving pass blurs the previous
      // result, giving a smooth gaussian-like wash without blocky artifacts.
      // Single-step approaches (tiny canvas stretched up) always show either
      // pixel grid (too small) or edge stepping (too large).
      const makeCanvas = (w, h) => {
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        return c;
      };
      const smoothDraw = (dstCtx, src, dw, dh) => {
        dstCtx.imageSmoothingEnabled = true;
        dstCtx.imageSmoothingQuality = 'high';
        dstCtx.drawImage(src, 0, 0, dw, dh);
      };

      // Step 1 — crop source image to square
      const full = makeCanvas(sw, sh);
      full.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

      // Step 2 — downscale to a floor of ~40px.
      // Staying at 40px (not 10px) means diagonals are still represented
      // smoothly — going lower creates a pixel grid too coarse to avoid
      // staircase artifacts when stretched back up.
      let current = full;
      let size = Math.max(sw, sh);
      while (size > 40) {
        size = Math.max(Math.round(size / 2), 40);
        const next = makeCanvas(size, size);
        smoothDraw(next.getContext('2d'), current, size, size);
        current = next;
      }

      // Step 3 — ping-pong: upscale to 300px then back down to 40px,
      // repeated 3 times. Each round-trip smears colour boundaries further
      // without ever going below the 40px resolution floor, so diagonals
      // stay smooth throughout.
      for (let i = 0; i < 3; i++) {
        const up = makeCanvas(100, 100);
        smoothDraw(up.getContext('2d'), current, 100, 100);
        const down = makeCanvas(40, 40);
        smoothDraw(down.getContext('2d'), up, 40, 40);
        current = down;
      }

      // Step 4 — sample luminance from the blurred result
      const lumPx = current.getContext('2d').getImageData(0, 0, current.width, current.height).data;
      let lumSum = 0;
      for (let i = 0; i < lumPx.length; i += 4) {
        lumSum += (0.299 * lumPx[i] + 0.587 * lumPx[i+1] + 0.114 * lumPx[i+2]) / 255;
      }
      const avgLum = lumSum / (lumPx.length / 4);

      // Step 5 — fill base colour matched to image tone
      ctx.fillStyle = avgLum < 0.5 ? '#000000' : '#ffffff';
      ctx.fillRect(0, 0, 1200, 1200);
      if (avgLum < 0.5) ink = '#f5f3ef';

      // Step 6 — upscale to output via 300px intermediate for a final
      // smoothing pass before the big stretch to 1200px.
      const mid = makeCanvas(100, 100);
      smoothDraw(mid.getContext('2d'), current, 100, 100);

      ctx.save();
      ctx.globalAlpha = avgLum < 0.5 ? 0.65 : 0.80;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(mid, 0, 0, 1200, 1200);
      ctx.restore();
    }
  }

  const dots = buildDotSequence(data.palette, data.semantic, data.base);
  const layout = dotsLayout(dots.length);
  dots.forEach((colour, i) => {
    if (!colour) return;
    const { x, y } = layout.centre(i);
    ctx.beginPath();
    ctx.arc(x, y, layout.r, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
  });

  drawChrome(ctx, data.blockUrl, 100, 1110, 65, 40, ink, ink);
}

// ── PNG RENDERER — STARS ──────────────────────────────────────────────────────
// A transparent square with are.na asterisks scattered across it, one per colour. A star's area follows
// its colour's share of the image, and the stars together cover a fixed share of the field, so fewer
// colours means bigger stars. The scatter is seeded from the block id: the same palette always lands
// the same way, so the preview matches the download.

export const STARS = {
  field:      { x: 60, y: 60, w: 1080, h: 980 },  // keeps clear of the logo and link at the bottom
  coverage:   0.30,   // share of the field the stars' bounding boxes add up to
  toneWeight: 0.5,    // a ramp tone counts as half its base colour's share
  minH:       28,
  maxH:       440,
  tries:      200,    // random positions tried per star before settling for the least crowded one
};

// Every colour that goes on the card, with a weight: base colours and semantic colours by their share
// of the image, ramp tones by a fraction of their base colour's share (the base itself appears once).
export function starItems(data) {
  const items = [];
  data.palette.forEach(col => {
    if (data.base !== false || col.tones) items.push({ hex: col.base, weight: col.proportion });
    (col.tones || []).forEach((hex, j) => {
      if (j !== col.baseIndex) items.push({ hex, weight: col.proportion * STARS.toneWeight });
    });
  });
  (data.semanticList || []).forEach(s => items.push({ hex: s.hex, weight: s.proportion }));
  return items;
}

// Sizes and positions → [{ hex, x, y, h, rotation }], largest first (so smaller stars draw on top).
// x, y is the star's centre; h its height (width is 7/8 of that).
export function starsLayout(items, seed) {
  const { field, coverage, minH, maxH, tries } = STARS;
  const rand = pngRandom(seed);
  const total = items.reduce((sum, it) => sum + it.weight, 0) || 1;
  const k = (coverage * field.w * field.h) / ((7 / 8) * total);   // bounding area = 7/8 · h²
  const sized = items
    .map(it => ({ hex: it.hex, h: Math.min(maxH, Math.max(minH, Math.sqrt(k * (it.weight || 0)))) }))
    .sort((a, b) => b.h - a.h);

  const placed = [];
  const clearance = (x, y, r) => placed.reduce((m, p) => Math.min(m, Math.hypot(x - p.x, y - p.y) - r - p.h * 0.45), Infinity);
  sized.forEach(st => {
    const r = st.h * 0.45;
    let best = null;
    for (let t = 0; t < tries; t++) {
      const x = field.x + r + rand() * Math.max(0, field.w - 2 * r);
      const y = field.y + r + rand() * Math.max(0, field.h - 2 * r);
      const c = clearance(x, y, r);
      if (!best || c > best.c) best = { x, y, c };
      if (c >= 0) break;
    }
    placed.push({ hex: st.hex, x: best.x, y: best.y, h: st.h, rotation: rand() * Math.PI * 2 });
  });
  return placed;
}

export function renderStars(canvas, data) {
  const ctx = canvas.getContext('2d');
  const ink = startCard(ctx, data);
  const star = svgPath(ASTERISK_PATH_D);
  starsLayout(starItems(data), data.seed).forEach(({ hex, x, y, h, rotation }) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.scale(h / 8, h / 8);
    ctx.translate(-3.5, -4);
    ctx.fillStyle = hex;
    ctx.fill(star);
    ctx.restore();
  });
  drawChrome(ctx, data.blockUrl, 100, 1110, 65, 40, ink, ink);
}

// ── PNG EXPORTS ───────────────────────────────────────────────────────────────

export function triggerCanvasDownload(canvas, filename) {
  canvas.toBlob(blob => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
  });
}

// The PNG styles offered on the Export step. `suffix` ends the file name.
export const PNG_STYLES = [
  { value: 'bars',    label: 'Bars',                       suffix: 'bars' },
  { value: 'dots',    label: 'Dots',                       suffix: 'dots' },
  { value: 'dots-bg', label: 'Dots on the image', suffix: 'dots-bg' },
  { value: 'stars',   label: 'Stars',                      suffix: 'stars' },
];

export const pngStyle = (value) => PNG_STYLES.find(s => s.value === value) || PNG_STYLES[0];

// Draws one style onto a 1200 px square canvas, for both the preview and the download.
export async function renderPng(canvas, style, state) {
  const data = buildRendererData(state);
  if (!data) return false;
  canvas.width = 1200; canvas.height = 1200;
  await document.fonts.ready;
  if (style === 'stars') renderStars(canvas, data);
  else if (style === 'dots' || style === 'dots-bg') await renderDots(canvas, data, style === 'dots-bg');
  else await renderBars(canvas, data);
  return true;
}

export async function exportPng(style, state) {
  const c = document.createElement('canvas');
  if (!await renderPng(c, style, state)) return;
  triggerCanvasDownload(c, `${exportSlug(state.image)}-${pngStyle(style).suffix}.png`);
}

// A crop of an image or canvas as a data URL, for embedding in SVG. Photographs go in as JPEG.
function cropDataUrl(source, sx, sy, sw, sh) {
  const scale = Math.min(1, 1600 / Math.max(sw, sh));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(sw * scale)); c.height = Math.max(1, Math.round(sh * scale));
  c.getContext('2d').drawImage(source, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return source instanceof HTMLImageElement ? c.toDataURL('image/jpeg', 0.92) : c.toDataURL('image/png');
}

export async function exportSvg(style, state) {
  const ctx = createSvgContext(1200, cropDataUrl);
  if (!await renderPng({ getContext: () => ctx }, style, state)) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ctx.toSvg()], { type: 'image/svg+xml' }));   // a blob: the picture makes these large
  a.download = `${exportSlug(state.image)}-${pngStyle(style).suffix}.svg`;
  a.click();
}
