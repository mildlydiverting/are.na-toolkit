// arriving.js: the Arriving screen's DOM, and the scatter of the person's images that it shares with Looking
// back. All looks and timings are in styles.css and tokens.css; this only hands CSS random numbers from 0 to 1
// (--r-x, --r-y, --r-size, --r-time, --r-delay).
//
//   createScatter()            → { element, setImages(list), destroy() }   list: [{ src, src2x? }]
//   createArriving({ lines })  → { element, setImages(list), setStatus(text), destroy() }
const SCATTER_SLOTS = 12;

export function createScatter() {
  const element = document.createElement('div');
  element.className = 'arrive__scatter';
  element.setAttribute('aria-hidden', 'true');   // decoration

  let images = [];
  let next = 0;

  // A new picture and a new place, set while the tile is invisible.
  function place(tile) {
    const image = images[next++ % images.length];
    tile.srcset = image.src2x ? `${image.src} 1x, ${image.src2x} 2x` : '';
    tile.src = image.src;
    for (const name of ['--r-x', '--r-y', '--r-size']) tile.style.setProperty(name, Math.random().toFixed(3));
  }

  function addTile() {
    const tile = document.createElement('img');
    tile.className = 'arrive__tile';
    tile.alt = '';
    tile.referrerPolicy = 'no-referrer';
    tile.style.setProperty('--r-time', Math.random().toFixed(3));
    tile.style.setProperty('--r-delay', Math.random().toFixed(3));
    tile.addEventListener('animationiteration', () => place(tile));
    // A picture that won't load leaves a blank slot, so try another (not for ever).
    let misses = 0;
    tile.addEventListener('error', () => { if (misses++ < 3) place(tile); else tile.remove(); });
    place(tile);
    element.append(tile);
  }

  return {
    element,
    // The list grows as pages arrive; tiles are added until there are enough, then simply draw from it.
    setImages(list) {
      images = list;
      while (images.length && element.children.length < Math.min(SCATTER_SLOTS, images.length)) addTile();
    },
    destroy() { element.remove(); },
  };
}

export function createArriving({ lines }) {
  const element = document.createElement('div');
  element.className = 'arrive';
  const scatter = createScatter();
  const words = document.createElement('div');
  words.className = 'arrive__words';
  lines.forEach((line, i) => {
    const p = document.createElement('p');
    p.className = 'lede arrive__line';
    p.style.setProperty('--line', i);
    p.textContent = line;
    words.append(p);
  });
  const status = document.createElement('p');
  status.className = 'muted arrive__line';
  status.style.setProperty('--line', lines.length);
  words.append(status);
  element.append(scatter.element, words);

  return {
    element,
    setStatus(text) { status.textContent = text; },
    setImages(list) { scatter.setImages(list); },
    destroy() { element.remove(); },
  };
}
