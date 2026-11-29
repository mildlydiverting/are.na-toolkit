// colours.js: the 16 colours a glimmers canvas is made from (10 base + up to 6 semantic).
// Each is { hex, proportion, role? }. Base proportions sum to 1; so do the semantic ones, so the drift
// engine should normalise across the whole list before sizing stars. Names are not looked up here.
import { rgbToHex } from '../../shared/colour/colour.js';
import { EXTRACT_DEFAULTS, extractPalette, extractSwatches, swatchProportions } from '../../shared/colour/extract.js';

export const BASE_COUNT = 10;
export const MAX_COLOURS = 16;
export const EXTRACT_SETTINGS = { ...EXTRACT_DEFAULTS, count: BASE_COUNT, quality: 'hi' };

// base: extractPalette output ({ rgb, proportion }); semantic: swatchProportions output ({ role, hex, proportion }).
export function buildColours(base, semantic) {
  const baseColours = (base || []).map(c => ({ hex: rgbToHex(c.rgb), proportion: c.proportion }));
  const semanticColours = (semantic || []).map(c => ({ hex: c.hex, proportion: c.proportion, role: c.role }));
  return [...baseColours, ...semanticColours].slice(0, MAX_COLOURS);
}

// Reads the image's pixels, so it throws if the host doesn't allow cross-origin reads.
export function extractColours(img) {
  const base = extractPalette(img, EXTRACT_SETTINGS);
  const semantic = swatchProportions(extractSwatches(img), base);
  return buildColours(base, semantic);
}
