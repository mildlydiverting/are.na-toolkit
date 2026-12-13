// arriving.js: the Arriving screen's DOM, and the scatter of the person's images that it shares with Looking
// back. All looks and timings are in styles.css and tokens.css; this only hands CSS random numbers from 0 to 1
// (--r-x, --r-y, --r-size, --r-delay).
//
//   createScatter()            → { element, setImages(list), destroy() }   list: [{ src, src2x? }]
//   createArriving({ lines })  → { element, setImages(list), setStatus(text), destroy() }
const SCATTER_SLOTS = 12;

// Where a slot's picture is centred, as fractions of the screen. The slots share out the way round the edge,
// so pictures can't bunch up, and many sit half off the screen. The middle is left to the words.
export function scatterPosition(slot, rng = Math.random, slots = SCATTER_SLOTS) {
  const p = ((slot + rng()) / slots) * 4;   // 0–4: once round top, right, bottom, left
  const side = Math.floor(p) % 4, along = p % 1;
  const [x, y] = [[along, 0], [1, along], [1 - along, 1], [0, 1 - along]][side];
  const inward = rng() * 0.18;
  return { x: x + (0.5 - x) * inward, y: y + (0.5 - y) * inward };
}

// The order tiles are added in jumps about the slots, so neighbours don't arrive one after the other.
export const slotFor = (index) => (index * 5) % SCATTER_SLOTS;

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
    const { x, y } = scatterPosition(Number(tile.dataset.slot));
    tile.style.setProperty('--r-x', x.toFixed(3));
    tile.style.setProperty('--r-y', y.toFixed(3));
    tile.style.setProperty('--r-size', Math.random().toFixed(3));
  }

  function addTile() {
    const tile = document.createElement('img');
    tile.className = 'arrive__tile';
    tile.alt = '';
    tile.referrerPolicy = 'no-referrer';
    // Each starts an equal step after the last, so they never come in as a lump.
    const index = element.children.length;
    tile.dataset.slot = slotFor(index);
    tile.style.setProperty('--r-delay', (index / SCATTER_SLOTS).toFixed(3));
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
