// freewrite.js: DOM for the writing screens: a quiet text box with changing nudges, and a strip of the
// person's images slowly changing underneath. Looks are in styles.css; timings come from tokens.css.
//
//   createFreewrite({ value, label, placeholder, nudges, onInput }) → { element, destroy() }
//   createStrip(images) → { element, destroy() }
import { nudgeFor, wordCount } from './writing.js';

const STRIP_SLOTS = 6;

// A time token such as "12s" or "800ms", in milliseconds.
export function tokenMs(name, fallback = 1000) {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const n = parseFloat(raw);
  if (!Number.isFinite(n)) return fallback;
  return raw.endsWith('ms') ? n : n * 1000;
}

export function createFreewrite({ value = '', label, placeholder = '', nudges, onInput }) {
  const element = document.createElement('div');
  element.className = 'freewrite';
  const box = window.ArenaToolkit.Textarea({ rows: 8, value, onInput: (e) => { onInput(e.target.value); wait(); show(); } });
  box.classList.add('freewrite__box');
  box.setAttribute('aria-label', label);
  box.placeholder = placeholder;
  const nudge = document.createElement('p');
  nudge.className = 'muted freewrite__nudge';
  element.append(box, nudge);

  let bumps = 0;
  let timer = 0;
  function show() {
    const text = nudgeFor(nudges, wordCount(box.value), bumps);
    if (nudge.textContent !== text) nudge.textContent = text;
  }
  // A pause in the writing brings the next nudge.
  function wait() {
    clearTimeout(timer);
    timer = setTimeout(() => { bumps++; show(); wait(); }, tokenMs('--mw-nudge-pause', 20000));
  }
  show();
  wait();

  return { element, destroy() { clearTimeout(timer); } };
}

export function createStrip(images) {
  const element = document.createElement('div');
  element.className = 'strip';
  element.setAttribute('aria-hidden', 'true');
  let next = 0;
  const take = () => images[next++ % images.length];
  const tiles = images.slice(0, STRIP_SLOTS).map(() => {
    const img = document.createElement('img');
    img.className = 'strip__tile';
    img.alt = '';
    img.referrerPolicy = 'no-referrer';
    img.src = take().src;
    element.append(img);
    return img;
  });

  // One tile at a time fades out, changes, and fades back. Nothing moves for reduced motion.
  let timer = 0;
  let swap = 0;
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!still && images.length > tiles.length) {
    timer = setInterval(() => {
      const tile = tiles[Math.floor(Math.random() * tiles.length)];
      tile.classList.add('is-out');
      swap = setTimeout(() => {
        tile.addEventListener('load', () => tile.classList.remove('is-out'), { once: true });
        tile.src = take().src;
      }, tokenMs('--mw-strip-fade', 2400));
    }, tokenMs('--mw-strip-every', 4000));
  }

  return { element, destroy() { clearInterval(timer); clearTimeout(swap); } };
}
