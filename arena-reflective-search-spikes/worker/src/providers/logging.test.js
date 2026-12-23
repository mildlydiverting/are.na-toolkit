// Nothing the person wrote may reach the logs, whatever a provider sends back.
import { describe, it, expect, vi, afterEach } from 'vitest';
import worker from '../index.js';

const WRITING = 'Marmalade mornings with Wilhelmina beside the harbour, watching the boats come home.';
const reply = (status, body) => new Response(body, { status });
const request = () => new Request('https://words.test/', {
  method: 'POST',
  headers: { Origin: 'https://tool.test', 'Content-Type': 'application/json' },
  body: JSON.stringify({ text: WRITING, count: 10 }),
});

async function run(mistral, ai) {
  const lines = [];
  for (const level of ['log', 'warn', 'error']) vi.spyOn(console, level).mockImplementation((...args) => lines.push(args.join(' ')));
  vi.stubGlobal('fetch', async () => mistral());
  const env = { ALLOWED_ORIGIN: 'https://tool.test', FALLBACK_PROVIDER: 'cloudflare', MISTRAL_API_KEY: 'k', AI: { run: async () => ai() } };
  const res = await worker.fetch(request(), env);
  return { status: res.status, body: await res.text(), logged: lines.join('\n') };
}
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

const quotes = [
  ['an error that quotes it', () => reply(422, JSON.stringify({ detail: [{ input: WRITING }] }))],
  ['a reply that is not JSON', () => reply(200, WRITING)],
  ['words that are not JSON', () => reply(200, JSON.stringify({ choices: [{ message: { content: WRITING } }] }))],
];
const failures = [
  ['throws an error that quotes it', () => { throw new Error('5006: bad input: ' + WRITING); }],
  ['uses it as a field name', () => ({ response: { [WRITING]: 1 } })],
];

describe('logs', () => {
  for (const [m, mistral] of quotes) for (const [c, ai] of failures) {
    it(`never include the writing when Mistral sends ${m} and Cloudflare ${c}`, async () => {
      const out = await run(mistral, ai);
      expect(out.status).toBe(502);
      expect(out.logged).toContain('mistral failed');
      for (const word of ['Marmalade', 'Wilhelmina', 'harbour']) {
        expect(out.logged).not.toContain(word);
        expect(out.body).not.toContain(word);
      }
    });
  }
  it('still say which error it was', async () => {
    const out = await run(quotes[0][1], failures[0][1]);
    expect(out.logged).toContain('HTTP 422');
    expect(out.logged).toContain('error 5006');
  });
  it('still get words from Mistral, and from the fallback', async () => {
    const good = JSON.stringify({ terms: ['mornings', 'harbour', 'boats'] });
    expect((await run(() => reply(200, JSON.stringify({ choices: [{ message: { content: good } }] })), failures[0][1])).status).toBe(200);
    expect((await run(quotes[0][1], () => ({ response: good }))).body).toContain('harbour');
  });
});
