// stars-ritual.js: what floats over the glimmers on the Stars screen: the three words, phrases from the
// person's own writing, and a few slow breaths before the prompt turns to the new year.
//
//   createStarsRitual({ words, phrases, done, onDone }) → { element, destroy() }
//
// done: they have sat through it before, so go straight to the closing prompt. Timings are in tokens.css.
import { tokenMs } from './freewrite.js';

export const CARRY_PROMPT = 'As the year turns, what would you like to carry with you?';

export function createStarsRitual({ words, phrases, done = false, onDone = () => {} }) {
  const element = document.createElement('div');
  element.className = 'ritual';
  const line = (className, text = '') => {
    const p = document.createElement('p');
    p.className = className;
    p.textContent = text;
    element.append(p);
    return p;
  };
  const wordLine = line('ritual__words');
  words.forEach((word) => {
    const span = document.createElement('span');
    span.textContent = word;
    wordLine.append(span);
  });
  const phrase = line('ritual__phrase');
  phrase.setAttribute('aria-hidden', 'true');   // their own writing, drifting by
  const breath = line('ritual__breath');

  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  // Phrases take turns: fade in, rest, fade out.
  let at = 0;
  function nextPhrase() {
    phrase.classList.remove('is-on');
    later(() => {
      phrase.textContent = phrases[at++ % phrases.length];
      phrase.classList.add('is-on');
      later(nextPhrase, tokenMs('--mw-phrase-every', 7000));
    }, tokenMs('--mw-phrase-fade', 2500));
  }
  if (phrases.length && still) { phrase.textContent = phrases[0]; phrase.classList.add('is-on'); }
  else if (phrases.length) nextPhrase();

  function finish() {
    breath.textContent = CARRY_PROMPT;
    onDone();
  }

  function breathe(left) {
    if (!left) return finish();
    breath.textContent = 'Breathe in…';
    later(() => {
      breath.textContent = '…and out.';
      later(() => breathe(left - 1), tokenMs('--mw-breath-out', 6000));
    }, tokenMs('--mw-breath-in', 4000));
  }
  const count = Number(getComputedStyle(document.documentElement).getPropertyValue('--mw-breaths')) || 3;
  // With reduced motion there is nothing to wait for.
  if (done || still) queueMicrotask(finish);
  else breathe(count);

  return { element, destroy() { timers.forEach(clearTimeout); timers.clear(); } };
}
