// arriving.js: the Arriving screen's DOM: three lines that fade in, a status line, and the person's images
// fading up at random places. All looks and timings are in styles.css and tokens.css; this only hands CSS
// random numbers from 0 to 1 (--r-x, --r-y, --r-size, --r-time, --r-delay).
//
//   createArriving({ lines }) → { element, setImages(list), setStatus(text), destroy() }
const SCATTER_SLOTS = 12;

export function createArriving({ lines }) {
  const element = document.createElement('div');
  element.className = 'arrive';
  const scatter = document.createElement('div');
  scatter.className = 'arrive__scatter';
  scatter.setAttribute('aria-hidden', 'true');   // decoration; the status line carries the news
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
  element.append(scatter, words);

  let images = [];
  let next = 0;

  // A new picture and a new place, set while the tile is invisible.
  function place(tile) {
    const image = images[next++ % images.length];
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
    place(tile);
    scatter.append(tile);
  }

  return {
    element,
    setStatus(text) { status.textContent = text; },
    // The list grows as pages arrive; tiles are added until there are enough, then simply draw from it.
    setImages(list) {
      images = list;
      while (images.length && scatter.children.length < Math.min(SCATTER_SLOTS, images.length)) addTile();
    },
    destroy() { element.remove(); },
  };
}
