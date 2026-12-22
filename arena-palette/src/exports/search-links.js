// exports/search-links.js: web addresses that search other sites for images in the palette's colours.
// Pure URL building, no API calls. Checked against the live sites in December 2026.

export const SEARCH_MAX_COLOURS = 5;

// The colours covering most of the image, as six lower-case hex digits with no #.
export function searchColours(palette, max = SEARCH_MAX_COLOURS) {
  return [...palette]
    .sort((a, b) => (b.proportion ?? 0) - (a.proportion ?? 0))
    .slice(0, max)
    .map(c => ({ hex: c.hex.replace('#', '').toLowerCase(), proportion: c.proportion ?? 0 }));
}

// TinEye Multicolr takes a weight per colour, as whole percentages adding to 100.
export function searchWeights(colours) {
  const total = colours.reduce((sum, c) => sum + c.proportion, 0);
  const shares = colours.map(c => (total ? c.proportion / total : 1 / colours.length) * 100);
  const weights = shares.map(Math.floor);
  // Hand the points lost to rounding down to the largest remainders.
  const order = shares.map((s, i) => [s - weights[i], i]).sort((a, b) => b[0] - a[0]);
  const short = 100 - weights.reduce((sum, w) => sum + w, 0);
  for (let i = 0; i < short; i++) weights[order[i][1]] += 1;
  return weights;
}

export function buildSearchLinks(palette) {
  const colours = searchColours(palette);
  if (!colours.length) return [];
  const hexes = colours.map(c => c.hex);
  return [
    { label: 'TinEye Multicolr', url: `https://tineye.com/labs/multicolr/#colors=${hexes.join(',')};weights=${searchWeights(colours).join(',')};` },
    { label: 'Designspiration', url: `https://www.designspiration.com/search/saves/?q=${encodeURIComponent(hexes.map(h => `#${h}`).join(' '))}` },
    // Behance searches one colour only.
    { label: 'Behance (main colour)', url: `https://www.behance.net/search/projects?color_hex=${hexes[0].toUpperCase()}` },
  ];
}
