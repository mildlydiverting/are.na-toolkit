// exports/svg.js: a stand-in for the canvas, so the PNG renderers can also write SVG. It covers only the
// calls those renderers make. Shapes stay as vectors; pictures are embedded as data URLs.

const svgNum = (n) => Math.round(n * 1000) / 1000;
const svgText = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// `toDataUrl(source, sx, sy, sw, sh)` turns a cropped image or canvas into a data URL.
export function createSvgContext(size, toDataUrl) {
  const parts = [];
  const stack = [];
  let state = { transform: '', alpha: 1, fill: '#000000' };
  let arcs = [];

  const attrs = () => [
    `fill="${state.fill}"`,
    state.transform ? ` transform="${state.transform.trim()}"` : '',
    state.alpha < 1 ? ` opacity="${state.alpha}"` : '',
  ].join(' ').replace(/ +/g, ' ').trimEnd();
  const move = (step) => { state.transform += step + ' '; };

  return {
    font: '', textBaseline: 'alphabetic',
    imageSmoothingEnabled: true, imageSmoothingQuality: 'high',
    get fillStyle() { return state.fill; },
    set fillStyle(v) { state.fill = v; },
    get globalAlpha() { return state.alpha; },
    set globalAlpha(v) { state.alpha = v; },

    save() { stack.push({ ...state }); },
    restore() { if (stack.length) state = stack.pop(); },
    translate(x, y) { move(`translate(${svgNum(x)} ${svgNum(y)})`); },
    scale(x, y) { move(`scale(${svgNum(x)} ${svgNum(y)})`); },
    rotate(rad) { move(`rotate(${svgNum(rad * 180 / Math.PI)})`); },

    clearRect() {},
    fillRect(x, y, w, h) {
      parts.push(`<rect x="${svgNum(x)}" y="${svgNum(y)}" width="${svgNum(w)}" height="${svgNum(h)}" ${attrs()}/>`);
    },
    beginPath() { arcs = []; },
    arc(x, y, r) { arcs.push({ x, y, r }); },   // the renderers only draw whole circles
    fill(path) {
      if (path) return void parts.push(`<path d="${path.svgD}" ${attrs()}/>`);
      arcs.forEach(a => parts.push(`<circle cx="${svgNum(a.x)}" cy="${svgNum(a.y)}" r="${svgNum(a.r)}" ${attrs()}/>`));
    },
    fillText(text, x, y) {
      const size = parseFloat(/([\d.]+)px/.exec(this.font)?.[1] || 16);
      const baseline = this.textBaseline === 'middle' ? y + size * 0.35 : y;   // not every editor reads dominant-baseline
      parts.push(`<text x="${svgNum(x)}" y="${svgNum(baseline)}" font-family="Karla, sans-serif" font-size="${size}" ${attrs()}>${svgText(text)}</text>`);
    },
    // Both canvas forms: (source, dx, dy, dw, dh) and (source, sx, sy, sw, sh, dx, dy, dw, dh).
    drawImage(source, ...n) {
      const [sx, sy, sw, sh, dx, dy, dw, dh] = n.length === 8 ? n : [0, 0, source.width, source.height, ...n];
      const opacity = state.alpha < 1 ? ` opacity="${state.alpha}"` : '';
      parts.push(`<image x="${svgNum(dx)}" y="${svgNum(dy)}" width="${svgNum(dw)}" height="${svgNum(dh)}" preserveAspectRatio="none"${opacity} href="${toDataUrl(source, sx, sy, sw, sh)}"/>`);
    },

    toSvg() {
      return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">\n${parts.join('\n')}\n</svg>\n`;
    },
  };
}
