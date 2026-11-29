// url-state.js: the bookmarkable view. Pure: no DOM, no location, no clock.
//
//   parseState(search)      → { kind: 'empty' | 'invalid' | 'block' | 'bookmark', … }
//   serialiseState(state)   → '?block=…&seed=…&c=…&view=full&theme=…'  (or '')
//   quantiseColours(list)   → the same colours with proportions as whole percents of the whole
//
// A bookmark carries the 16 colours (hex.percent) so it needn't re-extract the image. The wish is never in the URL.
// Plan: arena-midwintering-build-plan.md §7.

export const URL_STATE = { maxColours: 20, maxSeed: 2147483647 };

const BLOCK_ID = /^\d{1,12}$/;
const SEED = /^\d{1,10}$/;
const COLOUR = /^([0-9a-f]{6})\.(\d{1,3})$/i;
const THEME = /^[a-z][a-z-]{0,19}$/;

// Each colour's share of the combined whole, rounded to a whole percent. Doing this when the colours are taken
// (not only when the link is made) means a bookmark draws exactly what the person saw.
export function quantiseColours(colours) {
  const raw = colours.map(c => (Number.isFinite(c.proportion) && c.proportion > 0 ? c.proportion : 0));
  const total = raw.reduce((a, b) => a + b, 0);
  return colours.map((c, i) => ({
    ...c,
    proportion: Math.round((total > 0 ? raw[i] / total : 1 / colours.length) * 100) / 100,
  }));
}

// 'e4572e.21,29335c.14,…', or null if anything can't be written safely.
export function encodeColours(colours) {
  if (!Array.isArray(colours) || !colours.length || colours.length > URL_STATE.maxColours) return null;
  const parts = [];
  for (const c of colours) {
    const hex = String(c?.hex ?? '').replace(/^#/, '').toLowerCase();
    const pct = Math.round(c?.proportion * 100);
    if (!/^[0-9a-f]{6}$/.test(hex) || !Number.isFinite(pct) || pct < 0 || pct > 100) return null;
    parts.push(`${hex}.${pct}`);
  }
  return parts.join(',');
}

// [{ hex: '#e4572e', proportion: 0.21 }, …], or null if any part is malformed.
export function decodeColours(text) {
  if (typeof text !== 'string') return null;
  const parts = text.split(',');
  if (parts.length > URL_STATE.maxColours) return null;
  const colours = [];
  for (const part of parts) {
    const m = COLOUR.exec(part);
    if (!m || Number(m[2]) > 100) return null;
    colours.push({ hex: `#${m[1].toLowerCase()}`, proportion: Number(m[2]) / 100 });
  }
  return colours;
}

const INVALID = { kind: 'invalid' };

// empty: nothing to restore. invalid: something was there but wrong, so start afresh with a message.
// block: just a block (start from it, extracting colours). bookmark: block, colours and (maybe) seed, view.
// `theme` is read by the shared ThemeChooser, not here.
export function parseState(search) {
  const params = new URLSearchParams(search || '');
  if (!params.has('block') && !params.has('c') && !params.has('seed')) return { kind: 'empty' };

  const block = params.get('block');
  if (block == null || !BLOCK_ID.test(block)) return INVALID;

  let seed = null;
  if (params.has('seed')) {
    const text = params.get('seed');
    if (!SEED.test(text) || Number(text) > URL_STATE.maxSeed) return INVALID;
    seed = Number(text);
  }

  if (!params.has('c')) return { kind: 'block', block, seed };
  const colours = decodeColours(params.get('c'));
  if (!colours) return INVALID;
  return { kind: 'bookmark', block, seed, colours, full: params.get('view') === 'full' };
}

export function serialiseState({ block, seed, colours, full = false, theme = null } = {}) {
  const parts = [];
  const hasBlock = block != null && BLOCK_ID.test(String(block));
  if (hasBlock) parts.push(`block=${block}`);
  if (hasBlock && Number.isInteger(seed) && seed >= 0 && seed <= URL_STATE.maxSeed) parts.push(`seed=${seed}`);
  const c = hasBlock ? encodeColours(colours) : null;
  if (c) parts.push(`c=${c}`);   // commas stay readable
  if (c && full) parts.push('view=full');
  if (typeof theme === 'string' && THEME.test(theme)) parts.push(`theme=${theme}`);
  return parts.length ? `?${parts.join('&')}` : '';
}
