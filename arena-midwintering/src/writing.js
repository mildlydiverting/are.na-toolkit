// writing.js: the words around the freewriting. Pure: nudges, phrases to float on the Stars screen, and the
// file of everything someone wrote. Nudge copy is a first draft for Kim to rewrite.

export const NUDGES = Object.freeze({
  back: [
    'Who were you with?',
    'Where were you?',
    'How did it feel?',
    'What could you see, hear, smell or taste?',
    'What were you doing?',
    'What would you like more of?',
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

export const WORDS_PER_NUDGE = 15;

export const wordCount = (text) => String(text ?? '').trim().split(/\s+/).filter(Boolean).length;

// The nudge moves on as the writing grows; `bumps` moves it on when someone has paused for a while.
export function nudgeFor(list, words, bumps = 0) {
  return list[(Math.floor(words / WORDS_PER_NUDGE) + bumps) % list.length];
}

// Short fragments of someone's own writing, for floating past on the Stars screen.
export function phrasesFrom(text, max = 6) {
  const phrases = String(text ?? '')
    .split(/[.!?;,:\n]+/)
    .map(p => p.trim().replace(/\s+/g, ' '))
    .filter(p => { const n = wordCount(p); return n >= 3 && n <= 12; });
  if (phrases.length <= max) return phrases;
  return Array.from({ length: max }, (_, i) => phrases[Math.floor((i * phrases.length) / max)]);
}

export const hasWriting = ({ back = '', ahead = '', wish = '' } = {}) => !!(back.trim() || ahead.trim() || wish.trim());

// Everything the person wrote, as one Markdown file.
export function writingDocument({ back = '', words = [], ahead = '', wish = '', date = new Date() } = {}) {
  const day = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const sections = [
    ['Looking back', back],
    ['Your words', words.map(w => w.trim()).filter(Boolean).join(', ')],
    ['The coming year', ahead],
    ['Your wish', wish],
  ].filter(([, body]) => body.trim()).map(([title, body]) => `## ${title}\n\n${body.trim()}`);
  return [`# Midwintering, ${day}`, ...sections].join('\n\n') + '\n';
}
