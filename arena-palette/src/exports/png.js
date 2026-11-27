// exports/png.js: canvas renderers (bars, dots, stars) and PNG downloads.
import { rgbToHex, hexToRgb } from '../colour.js';
import { exportSlug } from './text.js';

// ── PNG RENDERER — shared ─────────────────────────────────────────────────────

// Are.na logo path (SVG viewBox 0 0 13 8)
export const LOGO_PATH_D = 'M12.8745 5.60598L11.0723 4.13301C10.962 4.04311 10.962 3.89549 11.0723 3.80532L12.8745 2.33271C12.9852 2.24262 13.0314 2.09042 12.9774 1.99467C12.9233 1.8992 12.7722 1.86521 12.642 1.91915L10.499 2.80685C10.3687 2.86134 10.246 2.78708 10.2265 2.64233L9.90419 0.263056C9.88431 0.118402 9.77971 0 9.67139 0C9.56359 0 9.45908 0.118402 9.43972 0.262966L9.11728 2.64242C9.09757 2.78717 8.97499 2.86125 8.84454 2.80694L6.737 1.93399C6.6063 1.87987 6.39338 1.87987 6.26302 1.93399L4.15514 2.80694C4.02478 2.86125 3.90203 2.78717 3.88249 2.64242L3.56048 0.262966C3.5406 0.118402 3.43617 0 3.32829 0C3.22006 0 3.11538 0.118402 3.09593 0.262966L2.77348 2.64242C2.75395 2.78717 2.63128 2.86125 2.50092 2.80694L0.358028 1.91942C0.227755 1.86521 0.076908 1.89938 0.0227932 1.99476C-0.0312351 2.0906 0.0148402 2.24289 0.125145 2.3328L1.92753 3.80541C2.03792 3.89558 2.03792 4.0432 1.92753 4.13319L0.125145 5.60598C0.0144945 5.69606 -0.0313216 5.85735 0.0226203 5.96415C0.0768216 6.07114 0.227669 6.11411 0.357769 6.05981L2.48147 5.17283C2.612 5.11862 2.73337 5.19243 2.75161 5.33717L3.05798 7.73721C3.07648 7.88169 3.19784 8 3.32769 8C3.45735 8 3.57881 7.88178 3.5974 7.73721L3.90428 5.33717C3.92243 5.19243 4.04432 5.1187 4.17416 5.17283L6.26302 6.0447C6.39321 6.09918 6.60621 6.09918 6.73649 6.0447L8.82501 5.17283C8.95502 5.11862 9.07656 5.19243 9.09515 5.33717L9.40203 7.73721C9.42035 7.88169 9.54181 8 9.67131 8C9.80115 8 9.9226 7.88178 9.94102 7.73721L10.2479 5.33717C10.2666 5.19243 10.3879 5.1187 10.518 5.17283L12.6419 6.05981C12.7716 6.11411 12.9229 6.07105 12.977 5.96424C13.0312 5.85762 12.9851 5.69633 12.8745 5.60625L12.8745 5.60598ZM8.28939 4.15171L6.70225 5.42249C6.59117 5.51149 6.40894 5.51149 6.29821 5.42249L4.71055 4.15171C4.59956 4.06271 4.59869 3.91617 4.70882 3.82581L6.29942 2.52285C6.40955 2.4325 6.59013 2.4325 6.70035 2.52285L8.29095 3.82581C8.40134 3.91608 8.40047 4.06262 8.28922 4.1518L8.28939 4.15171Z';

export function drawLogoOnCanvas(ctx, x, y, w, h, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / 13, h / 8);
  ctx.fillStyle = colour || '#000000';
  ctx.fill(new Path2D(LOGO_PATH_D));
  ctx.restore();
}

export function drawChrome(ctx, blockUrl, logoX, logoY, logoW, logoH, logoColour, textColour) {
  drawLogoOnCanvas(ctx, logoX, logoY, logoW, logoH, logoColour || '#000000');
  ctx.font = '400 28px Karla, sans-serif';
  ctx.fillStyle = textColour || '#000000';
  ctx.textBaseline = 'middle';
  ctx.fillText(blockUrl, logoX + logoW + 16, logoY + logoH / 2 - 2);
}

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
  };
}

// The cells one palette row draws, darkest first: the ramp, or just the base colour.
export const pngRowColours = (col) => col.tones || [col.base];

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
  ctx.clearRect(0, 0, 1200, 1200);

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
    const colours = pngRowColours(col);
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
      if (pi < palette.length) cell(palCols[ci], y, CELL, CELL, palette[pi].base);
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

  drawChrome(ctx, data.blockUrl, 85, 1070, 65, 40);
}

// ── PNG RENDERER — DOTS 1 ─────────────────────────────────────────────────────

export function buildDotSequence(palette, semantic) {
  const dots = [];
  palette.slice(0, PNG_MAX_COLOURS).forEach(col => dots.push(...pngRowColours(col)));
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
  ctx.clearRect(0, 0, 1200, 1200);


  if (withBackground) {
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

  const dots = buildDotSequence(data.palette, data.semantic);
  const layout = dotsLayout(dots.length);
  dots.forEach((colour, i) => {
    if (!colour) return;
    const { x, y } = layout.centre(i);
    ctx.beginPath();
    ctx.arc(x, y, layout.r, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
  });

  drawChrome(ctx, data.blockUrl, 100, 1110, 65, 40);
}

// ── PNG RENDERER — STARS ──────────────────────────────────────────────────────
// A transparent square with are.na asterisks scattered across it, one per colour. A star's area follows
// its colour's share of the image, and the stars together cover a fixed share of the field, so fewer
// colours means bigger stars. The scatter is seeded from the block id: the same palette always lands
// the same way, so the preview matches the download.

// Are.na asterisk (SVG viewBox 0 0 7 8)
export const ASTERISK_PATH_D = 'M2.60945 5.17281C2.74616 5.11862 2.87398 5.19243 2.89351 5.33702L3.21624 7.73707C3.23551 7.88153 3.36324 7.99984 3.49941 7.99984C3.63558 7.99984 3.76365 7.88161 3.78301 7.73707L4.10574 5.33702C4.12539 5.19227 4.253 5.11854 4.38971 5.17281L6.62327 6.0597C6.75961 6.114 6.91872 6.07091 6.9756 5.96413C7.03249 5.85736 6.98404 5.69619 6.8679 5.60612V5.60588L4.97276 4.13289C4.85679 4.04297 4.85679 3.89539 4.97276 3.80519L6.86799 2.3326C6.98433 2.24249 7.03296 2.09029 6.97615 1.99457C6.91935 1.89885 6.76032 1.86509 6.62344 1.91904L4.36981 2.80684C4.23284 2.86135 4.10371 2.7871 4.08305 2.64232L3.74429 0.263054C3.72346 0.11839 3.6134 0 3.4995 0C3.38559 0 3.27646 0.11839 3.25588 0.262974L2.91678 2.64244C2.89604 2.78718 2.76716 2.86123 2.63002 2.80696L0.376309 1.91912C0.239382 1.86517 0.0804835 1.89909 0.0235534 1.99465C-0.0333768 2.09021 0.0154145 2.24257 0.131763 2.33268L2.02694 3.80527C2.14296 3.89547 2.14296 4.04305 2.02694 4.13297H2.02665L0.131552 5.60592V5.6062C0.0152879 5.69627 -0.0331659 5.85756 0.0238485 5.96417C0.080863 6.07079 0.239846 6.11408 0.376183 6.05978L2.60974 5.17277Z';

export const STARS = {
  field:      { x: 60, y: 60, w: 1080, h: 980 },  // keeps clear of the logo and link at the bottom
  coverage:   0.30,   // share of the field the stars' bounding boxes add up to
  toneWeight: 0.5,    // a ramp tone counts as half its base colour's share
  minH:       28,
  maxH:       440,
  tries:      200,    // random positions tried per star before settling for the least crowded one
};

// Small, fast, seeded PRNG (mulberry32) → floats in [0, 1).
export function pngRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pngHashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

// Every colour that goes on the card, with a weight: base colours and semantic colours by their share
// of the image, ramp tones by a fraction of their base colour's share (the base itself appears once).
export function starItems(data) {
  const items = [];
  data.palette.forEach(col => {
    items.push({ hex: col.base, weight: col.proportion });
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
  ctx.clearRect(0, 0, 1200, 1200);
  const star = new Path2D(ASTERISK_PATH_D);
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
  drawChrome(ctx, data.blockUrl, 100, 1110, 65, 40);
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

export async function exportPngBars(state) {
  const data = buildRendererData(state);
  if (!data) return;
  const c = document.createElement('canvas');
  c.width = 1200; c.height = 1200;
  await document.fonts.ready;
  await renderBars(c, data);
  triggerCanvasDownload(c, `${exportSlug(state.image)}-bars.png`);
}

export async function exportPngDots(state, withBackground) {
  const data = buildRendererData(state);
  if (!data) return;
  const c = document.createElement('canvas');
  c.width = 1200; c.height = 1200;
  await document.fonts.ready;
  await renderDots(c, data, withBackground);
  const suffix = withBackground ? 'dots-bg' : 'dots';
  triggerCanvasDownload(c, `${exportSlug(state.image)}-${suffix}.png`);
}

export async function exportPngStars(state) {
  const data = buildRendererData(state);
  if (!data) return;
  const c = document.createElement('canvas');
  c.width = 1200; c.height = 1200;
  await document.fonts.ready;
  renderStars(c, data);
  triggerCanvasDownload(c, `${exportSlug(state.image)}-stars.png`);
}
