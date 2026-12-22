// writing.js: the words around the freewriting. Pure: nudges, phrases to float on the Stars screen, and the
// file of everything someone wrote. Nudge copy is a first draft for Kim to rewrite.
import { isDifficult } from './difficult.js';

export const NUDGES = Object.freeze({
  back: [
    'What everyday moments come to mind?',
    'Who were you with?',
    'Where were you?',
    'How did it feel?',
    'What could you see, hear, smell or taste?',
    'What were you doing?',
    'When did you feel calm, content, or safe?',
    'What discoveries felt generative, or hopeful for you?',
    'Pay attention to the images around you. What else are they bringing to mind?',
  ],
  ahead: [
    'What would be good change for you?',
    'And for the people you love?',
    'For your neighbours?',
    'For the wider world?',
    'For the creatures and plants around you?',
    'For the earth?',
    'What do you want to remember?',
    'What have you learned?',
  ],
});

// Follow-up prompts gather under the writing, one for each pause or Return, up to this many.
export const MAX_PROMPTS = 9;
export const promptsShown = (list, count) => list.slice(0, Math.min(Math.max(1, count), MAX_PROMPTS, list.length));

export const wordCount = (text) => String(text ?? '').trim().split(/\s+/).filter(Boolean).length;

// Short fragments of someone's own writing, for floating past on the Stars screen.
export function phrasesFrom(text, max = 6) {
  const phrases = String(text ?? '')
    .split(/[.!?;,:\n]+/)
    .map(p => p.trim().replace(/\s+/g, ' '))
    .filter(p => { const n = wordCount(p); return n >= 3 && n <= 12 && !isDifficult(p); });
  if (phrases.length <= max) return phrases;
  return Array.from({ length: max }, (_, i) => phrases[Math.floor((i * phrases.length) / max)]);
}

export const hasWriting = ({ back = '', ahead = '', wish = '' } = {}) => !!(back.trim() || ahead.trim() || wish.trim());

export const longDate = (date) => date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

// Everything the person wrote, in order, as [title, body]. Empty ones are left out.
export function writingSections({ back = '', words = [], ahead = '', wish = '' } = {}) {
  return [
    ['Looking back', back],
    ['Your words', words.map(w => w.trim()).filter(Boolean).join(', ')],
    ['The coming year', ahead],
    ['Your wish', wish],
  ].filter(([, body]) => body.trim());
}

// The same, as one Markdown file.
export function writingDocument({ date = new Date(), ...written } = {}) {
  const sections = writingSections(written).map(([title, body]) => `## ${title}\n\n${body.trim()}`);
  return [`# Midwintering, ${longDate(date)}`, ...sections].join('\n\n') + '\n';
}
