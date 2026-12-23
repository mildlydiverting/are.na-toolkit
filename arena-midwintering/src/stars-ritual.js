// stars-ritual.js: what floats over the glimmers on the Stars screen, as one block: a few slow breaths, then
// the three words one after another, then phrases from the person's own writing, then the closing prompt.
//
//   createStarsRitual({ words, phrases, done, onDone, onStage }) → { element, destroy() }
//
// onStage('background') and onStage('stars') are called during the first breath, so the sky can arrive with it:
// breathe in (blank screen), hold (background fades in), out (stars begin), hold. Then the breaths repeat.
//
// done: they have sat through it before, so show the words and the prompt at once. Timings are in tokens.css.
import { tokenMs } from './freewrite.js';

export const CARRY_PROMPT = 'As the year turns, what would you like to carry with you?';

export function createStarsRitual({ words, phrases, done = false, onDone = () => {}, onStage = () => {} }) {
  const element = document.createElement('div');
  element.className = 'ritual';
  const block = document.createElement('div');
  block.className = 'ritual__block';
  element.append(block);
  const line = (className) => {
    const p = document.createElement('p');
    p.className = className;
    block.append(p);
    return p;
  };
  const wordLine = line('ritual__words');
  const spans = words.map((word) => {
    const span = document.createElement('span');
    span.textContent = word;
    wordLine.append(span);
    return span;
  });
  // The text of these sits in a span, so the backing hugs the words and not the whole width.
  const inner = (p) => p.appendChild(document.createElement('span'));
  const phrase = line('ritual__phrase');
  phrase.setAttribute('aria-hidden', 'true');   // their own writing, drifting by
  const phraseText = inner(phrase);
  const breath = line('ritual__breath');
  const breathText = inner(breath);

  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // Text that wraps would leave its box, and so its backing, as wide as the screen allows. Fit it to the longest line.
  function fit(span) {
    span.style.width = '';
    if (!span.textContent || !span.isConnected) return;
    const range = document.createRange();
    range.selectNodeContents(span);
    const { paddingLeft, paddingRight } = getComputedStyle(span);
    span.style.width = `${Math.ceil(range.getBoundingClientRect().width + parseFloat(paddingLeft) + parseFloat(paddingRight)) + 1}px`;
  }
  const refit = () => { fit(phraseText); fit(breathText); };
  window.addEventListener('resize', refit);
  // One line fades out before the next fades in, both within the beat, so the rhythm is unchanged.
  function say(text) {
    const swap = () => {
      breathText.textContent = text;
      fit(breathText);
      breathText.classList.remove('is-leaving');
    };
    block.classList.add('is-on');
    if (!breathText.textContent) return swap();
    breathText.classList.add('is-leaving');
    later(swap, tokenMs('--mw-breath-fade', 800));
  }

  function finish() {
    phrase.classList.remove('is-on');
    breathText.classList.add('is-arriving');
    say(CARRY_PROMPT);
    onDone();
  }

  // Each phrase drifts in and out once.
  function showPhrases(at) {
    if (at >= phrases.length) return finish();
    phraseText.textContent = phrases[at];
    fit(phraseText);
    phrase.classList.add('is-on');
    later(() => {
      phrase.classList.remove('is-on');
      later(() => showPhrases(at + 1), tokenMs('--mw-phrase-fade', 2000));
    }, tokenMs('--mw-phrase-every', 4000));
  }

  function showWords(at) {
    if (at >= spans.length) return later(() => showPhrases(0), tokenMs('--mw-word-step', 2000));
    spans[at].classList.add('is-on');
    later(() => showWords(at + 1), tokenMs('--mw-word-step', 2000));
  }

  // Four equal beats: in, hold, out, hold. The first time round, the sky arrives with the hold and the out.
  function breathe(left, first = true) {
    if (!left) { say(''); return showWords(0); }
    const beat = tokenMs('--mw-breath-beat', 4000);
    // Every other line waits for the one before to fade; the very first doesn't, so its beat is that much shorter.
    const opening = first ? beat - tokenMs('--mw-breath-fade', 800) : beat;
    say('Breathe in…');
    later(() => {
      say('hold…');
      if (first) onStage('background');
      later(() => {
        say('and out…');
        if (first) onStage('stars');
        later(() => {
          say('and hold…');
          later(() => breathe(left - 1, false), beat);
        }, beat);
      }, beat);
    }, opening);
  }

  const count = Number(getComputedStyle(document.documentElement).getPropertyValue('--mw-breaths')) || 3;
  // Seen it, or prefers no motion: nothing to wait for.
  if (done || still) {
    spans.forEach(s => s.classList.add('is-on'));
    onStage('background'); onStage('stars');
    queueMicrotask(finish);
  } else later(() => breathe(count), tokenMs('--mw-breath-start', 5000));   // let the stars arrive first

  return { element, destroy() { timers.forEach(clearTimeout); timers.clear(); window.removeEventListener('resize', refit); } };
}
