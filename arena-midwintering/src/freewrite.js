// freewrite.js: DOM for the writing screens: a quiet text box with follow-up prompts gathering under it.
// Looks are in styles.css; timings come from tokens.css.
//
//   createFreewrite({ value, label, placeholder, prompts, shown, onInput, onShown }) → { element, destroy() }
import { promptsShown, MAX_PROMPTS } from './writing.js';

// A time token such as "12s" or "800ms", in milliseconds.
export function tokenMs(name, fallback = 1000) {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const n = parseFloat(raw);
  if (!Number.isFinite(n)) return fallback;
  return raw.endsWith('ms') ? n : n * 1000;
}

// shown: how many prompts they have had already, so coming back keeps them.
export function createFreewrite({ value = '', label, placeholder = '', prompts, shown = 1, onInput, onShown = () => {} }) {
  const element = document.createElement('div');
  element.className = 'freewrite';
  const box = window.ArenaToolkit.Textarea({ rows: 6, value, onInput: (e) => { onInput(e.target.value); wait(); } });
  box.classList.add('freewrite__box');
  box.setAttribute('aria-label', label);
  box.placeholder = placeholder;
  const list = document.createElement('ul');
  list.className = 'freewrite__prompts';
  list.setAttribute('aria-live', 'polite');   // each new prompt is read once, without interrupting
  element.append(box, list);

  let count = 0;
  function showUpTo(n) {
    const texts = promptsShown(prompts, n);
    for (const text of texts.slice(count)) {
      const item = document.createElement('li');
      item.className = 'freewrite__prompt';
      item.textContent = text;
      list.append(item);
    }
    if (texts.length > count) { count = texts.length; onShown(count); }
  }

  // One more after a pause (and only one until they type again), or on Return.
  let timer = 0;
  let last = 0;
  function next() {
    if (count >= MAX_PROMPTS || Date.now() - last < 1000) return;
    last = Date.now();
    showUpTo(count + 1);
  }
  function wait() {
    clearTimeout(timer);
    timer = setTimeout(next, tokenMs('--mw-nudge-pause', 10000));
  }
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && box.value.trim()) next(); });
  showUpTo(shown);
  wait();

  return { element, destroy() { clearTimeout(timer); } };
}
