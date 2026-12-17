import { describe, it, expect } from 'vitest';
import { MIDWINTERING_CONFIG } from './config.js';
import { REFLECTION, WORDS_COPY, WordsError, cleanReflection, reflectionProblem, parseWordsResponse, requestSteeringWords, unusedWords } from './words.js';

const ENOUGH = 'This year I found a quiet kind of light in the mornings.';

// A stand-in fetch that records calls and answers with `status` and `body` (or throws `error`).
function fakeFetch({ status = 200, body = { terms: ['light', 'quiet', 'mornings'] }, error = null, badJson = false } = {}) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init });
    if (error) throw error;
    return { status, ok: status >= 200 && status < 300, json: async () => { if (badJson) throw new SyntaxError('bad'); return body; } };
  };
  fn.calls = calls;
  return fn;
}

const catchError = async (p) => { try { await p; } catch (e) { return e; } throw new Error('expected a rejection'); };

describe('config', () => {
  it('has a words endpoint and nothing that looks like a key', () => {
    expect(MIDWINTERING_CONFIG.wordsEndpoint).toMatch(/^https:\/\//);
    expect(JSON.stringify(MIDWINTERING_CONFIG)).not.toMatch(/key|token|secret/i);
  });
});

describe('cleanReflection and reflectionProblem', () => {
  it('tidies line endings and trims', () => {
    expect(cleanReflection('  one\r\ntwo\r ')).toBe('one\ntwo');
    expect(cleanReflection(null)).toBe('');
  });
  it('uses the Worker’s limits, after trimming', () => {
    expect(reflectionProblem('a'.repeat(REFLECTION.min - 1))).toBe('tooShort');
    expect(reflectionProblem('   ' + 'a'.repeat(REFLECTION.min - 1) + '   ')).toBe('tooShort');
    expect(reflectionProblem('a'.repeat(REFLECTION.min))).toBe(null);
    expect(reflectionProblem('a'.repeat(REFLECTION.max))).toBe(null);
    expect(reflectionProblem('a'.repeat(REFLECTION.max + 1))).toBe(null);
  });
});

describe('parseWordsResponse', () => {
  it('returns three trimmed lowercase words', () => {
    expect(parseWordsResponse(200, { terms: [' Light', 'quiet ', 'year’s'] })).toEqual(['light', 'quiet', 'year’s']);
  });
  it('refuses the wrong number, phrases, repeats and non-strings', () => {
    for (const terms of [['a', 'b'], ['a','b','c','d','e','f','g','h','i','j','k'], ['new year', 'b', 'c'], ['a', 'a', 'b'], ['a', 2, 'c'], ['', 'b', 'c']]) {
      expect(() => parseWordsResponse(200, { terms })).toThrow(WORDS_COPY.unexpected);
    }
    expect(() => parseWordsResponse(200, null)).toThrow(WORDS_COPY.unexpected);
  });
  it('passes on the Worker’s own short messages', () => {
    expect(() => parseWordsResponse(400, { error: 'Write a little more before asking for words.' })).toThrow('Write a little more before asking for words.');
    const busy = (() => { try { parseWordsResponse(429, { error: 'Please pause for a moment.' }); } catch (e) { return e; } })();
    expect(busy).toMatchObject({ kind: 'busy', status: 429, message: 'Please pause for a moment.' });
  });
  it('falls back to its own copy when the Worker gives none, or too much', () => {
    expect(() => parseWordsResponse(413, null)).toThrow(WORDS_COPY.tooLong);
    expect(() => parseWordsResponse(429, { error: 'x'.repeat(500) })).toThrow(WORDS_COPY.busy);
  });
  it('maps origin refusals and server trouble to calm messages', () => {
    expect(() => parseWordsResponse(403, { error: 'This origin is not allowed.' })).toThrow(WORDS_COPY.notAllowed);
    const err = (() => { try { parseWordsResponse(502, { error: 'provider stack trace' }); } catch (e) { return e; } })();
    expect(err).toMatchObject({ kind: 'unavailable', message: WORDS_COPY.unavailable });
  });
  it('has no exclamation marks in its copy', () => {
    for (const line of Object.values(WORDS_COPY)) expect(line).not.toContain('!');
  });
});

describe('requestSteeringWords', () => {
  it('posts the tidied writing as JSON to the configured endpoint', async () => {
    const fetchImpl = fakeFetch();
    const words = await requestSteeringWords('  ' + ENOUGH + '\r\n', { fetchImpl });
    expect(words).toEqual(['light', 'quiet', 'mornings']);
    const [{ url, init }] = fetchImpl.calls;
    expect(url).toBe(MIDWINTERING_CONFIG.wordsEndpoint);
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ text: ENOUGH, count: 10 });
    expect(init.credentials).toBe('omit');
    expect(init.headers.Authorization).toBeUndefined();
  });
  it('sends nothing when the writing is too short', async () => {
    const fetchImpl = fakeFetch();
    expect((await catchError(requestSteeringWords('too short', { fetchImpl }))).kind).toBe('tooShort');
    expect(fetchImpl.calls).toHaveLength(0);
  });
  it('sends only the first 4,000 characters of longer writing', async () => {
    const fetchImpl = fakeFetch();
    await requestSteeringWords('a'.repeat(4000) + 'b'.repeat(1000), { fetchImpl });
    expect(JSON.parse(fetchImpl.calls[0].init.body).text).toBe('a'.repeat(4000));
  });
  it('needs an endpoint', async () => {
    expect((await catchError(requestSteeringWords(ENOUGH, { endpoint: '', fetchImpl: fakeFetch() }))).kind).toBe('notConfigured');
  });
  it('reports a network failure plainly', async () => {
    const err = await catchError(requestSteeringWords(ENOUGH, { fetchImpl: fakeFetch({ error: new TypeError('Failed to fetch') }) }));
    expect(err).toBeInstanceOf(WordsError);
    expect(err.kind).toBe('offline');
  });
  it('passes an abort on untouched', async () => {
    const abort = Object.assign(new Error('aborted'), { name: 'AbortError' });
    expect(await catchError(requestSteeringWords(ENOUGH, { fetchImpl: fakeFetch({ error: abort }) }))).toBe(abort);
  });
  it('copes with a body that isn’t JSON', async () => {
    const err = await catchError(requestSteeringWords(ENOUGH, { fetchImpl: fakeFetch({ status: 502, badJson: true }) }));
    expect(err.kind).toBe('unavailable');
  });
});

describe('ten words on offer', () => {
  it('takes up to ten, and leaves out the ones already in a box', () => {
    const terms = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
    expect(parseWordsResponse(200, { terms })).toEqual(terms);
    expect(unusedWords(terms, ['one', ' Four ', 'sea'])).toEqual(['two', 'three', 'five', 'six', 'seven', 'eight', 'nine', 'ten']);
  });
});
