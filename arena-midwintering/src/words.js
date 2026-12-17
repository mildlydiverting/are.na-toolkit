// words.js: free writing → three steering words, through the Worker (plan §11).
// The Worker holds the AI provider keys; this file only knows its URL, from config.js.
// Worker contract: POST { text } → 200 { terms: [three single lowercase words] }, or { error } with
// 400 (too short / bad JSON), 403 (origin not allowed), 413 (too long), 429 (busy), 502 (provider trouble).
// Parsing and checks are pure; requestSteeringWords takes fetch as an argument so Node can test it.
import { MIDWINTERING_CONFIG } from './config.js';

// Same limits as the Worker, so we don't send what it would refuse.
export const REFLECTION = Object.freeze({ min: 30, max: 4000, count: 3, offered: 10, maxMessage: 200 });

export const WORDS_COPY = Object.freeze({
  tooShort: 'Write a little more, and the robot oracle will have something to work with.',
  tooLong: `That’s more than ${REFLECTION.max.toLocaleString('en-GB')} characters. The robot oracle will only read the first ${REFLECTION.max.toLocaleString('en-GB')} signs.`,
  busy: 'A lot of words are being shared, and the robot oracle is overwhelmed. Wait a moment, then try again.',
  notAllowed: 'This page can’t reach the robot oracle. Perhaps you have offended it.',
  offline: 'The robot oracle couldn’t be reached. It may be down, or your connection may be. Try again in a moment.',
  unavailable: 'The robot oracle is having trouble just now. Try again in a moment.',
  unexpected: 'The robot oracle sent back something unexpected. Try again.',
  notConfigured: 'The robot oracle hasn’t been set up on this page.',
});

export class WordsError extends Error {
  constructor(kind, message, status = null) {
    super(message);
    this.name = 'WordsError';
    this.kind = kind;     // tooShort | tooLong | busy | notAllowed | offline | unavailable | unexpected | notConfigured
    this.status = status;
  }
}

// The Worker's rule: letters, with one optional internal apostrophe.
const STEERING_WORD = /^\p{L}+(?:['’]\p{L}+)?$/u;

// Tidies line endings and trims, as the Worker does before measuring.
export function cleanReflection(text) {
  return String(text ?? '').replace(/\r\n?/g, '\n').trim();
}

// null if the writing can be sent, otherwise 'tooShort'. Longer writing is fine: only the first REFLECTION.max characters are sent.
export function reflectionProblem(text) {
  const t = cleanReflection(text);
  if (t.length < REFLECTION.min) return 'tooShort';
  return null;
}

// The Worker's own error text, if it is a short plain string; otherwise null.
function workerMessage(body) {
  const m = body?.error;
  return typeof m === 'string' && m.trim() && m.length <= REFLECTION.maxMessage ? m.trim() : null;
}

// HTTP status and parsed body (or null) → three to ten words (the first three are shown), or a WordsError.
// A Worker that hasn't been redeployed still answers with three.
export function parseWordsResponse(status, body) {
  if (status >= 200 && status < 300) {
    const terms = body?.terms;
    if (!Array.isArray(terms) || terms.length < REFLECTION.count || terms.length > REFLECTION.offered) throw new WordsError('unexpected', WORDS_COPY.unexpected, status);
    const words = terms.map(t => (typeof t === 'string' ? t.trim().toLowerCase() : ''));
    if (words.some(w => !STEERING_WORD.test(w)) || new Set(words).size !== words.length) {
      throw new WordsError('unexpected', WORDS_COPY.unexpected, status);
    }
    return words;
  }
  if (status === 400) throw new WordsError('tooShort', workerMessage(body) || WORDS_COPY.tooShort, status);
  if (status === 413) throw new WordsError('tooLong', workerMessage(body) || WORDS_COPY.tooLong, status);
  if (status === 429) throw new WordsError('busy', workerMessage(body) || WORDS_COPY.busy, status);
  if (status === 403) throw new WordsError('notAllowed', WORDS_COPY.notAllowed, status);
  throw new WordsError('unavailable', WORDS_COPY.unavailable, status);
}

// Sends the writing to the Worker and resolves to three words. An AbortError (signal) is passed on untouched.
// Nothing is sent if the writing is too short; longer writing is cut to the first REFLECTION.max characters.
export async function requestSteeringWords(text, {
  endpoint = MIDWINTERING_CONFIG.wordsEndpoint,
  fetchImpl = (...a) => globalThis.fetch(...a),
  signal = undefined,
} = {}) {
  if (!endpoint) throw new WordsError('notConfigured', WORDS_COPY.notConfigured);
  const problem = reflectionProblem(text);
  if (problem) throw new WordsError(problem, WORDS_COPY[problem]);

  let res;
  try {
    res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ text: cleanReflection(text).slice(0, REFLECTION.max), count: REFLECTION.offered }),
      signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new WordsError('offline', WORDS_COPY.offline);
  }

  let body = null;
  try { body = await res.json(); } catch { body = null; }
  return parseWordsResponse(res.status, body);
}

// The offered words that aren't in one of the three boxes.
export function unusedWords(offered, chosen) {
  const taken = new Set(chosen.map(w => String(w).trim().toLowerCase()));
  return offered.filter(w => !taken.has(w));
}
