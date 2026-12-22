import { extractTerms } from './providers/index.js';

const MAX_TEXT_LENGTH = 4000;
const MIN_TEXT_LENGTH = 30;

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '';
  const allowed = (env.ALLOWED_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean);
  const headers = { 'Vary': 'Origin', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
  if (allowed.includes(origin)) headers['Access-Control-Allow-Origin'] = origin;
  return { originAllowed: allowed.includes(origin), headers };
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers } });
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors.headers });
    if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405, cors.headers);
    if (!cors.originAllowed) return json({ error: 'This origin is not allowed.' }, 403, cors.headers);
    if (Number(request.headers.get('Content-Length') || 0) > 16000) return json({ error: 'That reflection is too long.' }, 413, cors.headers);

    let body;
    try { body = await request.json(); } catch { return json({ error: 'Please send valid JSON.' }, 400, cors.headers); }
    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    if (text.length < MIN_TEXT_LENGTH) return json({ error: 'Write a little more before asking for words.' }, 400, cors.headers);
    if (text.length > MAX_TEXT_LENGTH) return json({ error: 'That reflection is too long.' }, 413, cors.headers);

    // How many words to offer: three unless asked for more.
    const count = Number.isInteger(body?.count) ? Math.min(Math.max(body.count, 3), 10) : 3;

    // Per connection first, so one person over their limit doesn't use up everyone's allowance.
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    for (const [limiter, key] of [[env.RATE_LIMITER, ip], [env.RATE_LIMITER_ALL, 'all']]) {
      if (limiter && !(await limiter.limit({ key })).success) {
        return json({ error: 'A lot of requests are arriving. Please pause for a moment.' }, 429, cors.headers);
      }
    }

    try {
      const terms = await extractTerms(text, env, count);
      return json({ terms }, 200, cors.headers);
    } catch (error) {
      console.error('reflective extraction failed:', error.message);
      return json({ error: 'The word service is having trouble just now. Please try again.' }, 502, cors.headers);
    }
  }
};
