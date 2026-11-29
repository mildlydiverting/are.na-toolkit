import { describe, it, expect } from 'vitest';
import { webcrypto } from 'node:crypto';
import {
  OAUTH, TOKEN_KEY, PENDING_KEY, redirectUriFor, isRegisteredPage, base64Url, randomToken, challengeFor,
  authoriseUrl, beginSignIn, parseCallback, takePending, exchangeCode, describeSignInError,
} from './oauth.js';

const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), has: k => m.has(k) }; };
const LIVE = { origin: 'https://mildlydiverting.github.io', pathname: '/are.na-toolkit/arena-midwintering.html' };

describe('PKCE helpers', () => {
  it('matches the RFC 7636 example challenge', async () => {
    expect(await challengeFor('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk', webcrypto)).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
  });
  it('makes 43-character verifiers from the allowed characters', () => {
    const v = randomToken(webcrypto);
    expect(v).toHaveLength(43);
    expect(/^[A-Za-z0-9_-]+$/.test(v)).toBe(true);
    expect(randomToken(webcrypto)).not.toBe(v);
  });
  it('encodes base64url without padding', () => {
    expect(base64Url(new Uint8Array([251, 255, 254]))).toBe('-__-');
    expect(base64Url(new Uint8Array([1]))).toBe('AQ');
  });
});

describe('addresses', () => {
  it('uses this page without query or hash as the redirect', () => {
    expect(redirectUriFor({ origin: 'http://localhost:8000', pathname: '/x.html', search: '?a=1', hash: '#b' })).toBe('http://localhost:8000/x.html');
  });
  it('knows only the registered page', () => {
    expect(isRegisteredPage(LIVE)).toBe(true);
    expect(isRegisteredPage({ origin: 'http://localhost:8000', pathname: '/arena-midwintering.html' })).toBe(false);
    expect(isRegisteredPage({ origin: LIVE.origin, pathname: '/are.na-toolkit/other.html' })).toBe(false);
  });
  it('builds the authorise URL with every PKCE field and the write scope', () => {
    const u = new URL(authoriseUrl({ redirectUri: 'https://x.test/p.html', state: 'S', challenge: 'C' }));
    expect(u.origin + u.pathname).toBe('https://www.are.na/oauth/authorize');
    expect(Object.fromEntries(u.searchParams)).toEqual({
      client_id: OAUTH.clientId, redirect_uri: 'https://x.test/p.html', response_type: 'code', scope: 'write',
      state: 'S', code_challenge: 'C', code_challenge_method: 'S256',
    });
  });
  it('keeps its own token key', () => {
    expect(TOKEN_KEY).toBe('arena_midwintering_token');
  });
});

describe('beginSignIn and takePending', () => {
  it('saves verifier, state and the page state, and sends the right challenge', async () => {
    const session = memory();
    const url = new URL(await beginSignIn({ loc: LIVE, cryptoImpl: webcrypto, session, saved: { search: '?block=1', wish: 'hope' } }));
    const pending = JSON.parse(session.getItem(PENDING_KEY));
    expect(pending.saved).toEqual({ search: '?block=1', wish: 'hope' });
    expect(url.searchParams.get('state')).toBe(pending.state);
    expect(url.searchParams.get('code_challenge')).toBe(await challengeFor(pending.verifier, webcrypto));
    expect(url.searchParams.get('redirect_uri')).toBe(LIVE.origin + LIVE.pathname);
  });
  it('reads it once, then it is gone', async () => {
    const session = memory();
    await beginSignIn({ loc: LIVE, cryptoImpl: webcrypto, session });
    expect(takePending(session)).toMatchObject({ saved: {} });
    expect(session.has(PENDING_KEY)).toBe(false);
    expect(takePending(session)).toBeNull();
  });
  it('ignores damaged data and still removes it', () => {
    const session = memory(); session.setItem(PENDING_KEY, '{nope');
    expect(takePending(session)).toBeNull();
    expect(session.has(PENDING_KEY)).toBe(false);
    session.setItem(PENDING_KEY, JSON.stringify({ verifier: 1 }));
    expect(takePending(session)).toBeNull();
  });
});

describe('parseCallback', () => {
  it('finds a code and state', () => {
    expect(parseCallback('?code=abc&state=xyz')).toEqual({ kind: 'code', code: 'abc', state: 'xyz' });
  });
  it('finds a refusal', () => {
    expect(parseCallback('?error=access_denied&error_description=No&state=x')).toEqual({ kind: 'error', error: 'access_denied', description: 'No' });
  });
  it('says none for anything else, including our own link state', () => {
    for (const s of ['', '?block=1&seed=2', '?code=only', '?state=only']) expect(parseCallback(s), s).toEqual({ kind: 'none' });
  });
});

describe('exchangeCode', () => {
  const ok = (body, status = 200) => async () => ({ ok: status < 400, status, text: async () => JSON.stringify(body) });
  it('posts a form with no secret and returns the access token', async () => {
    let seen;
    const fetchImpl = async (url, init) => { seen = { url, init }; return ok({ access_token: 'tok', token_type: 'Bearer', scope: 'write' })(); };
    const t = await exchangeCode({ fetchImpl, code: 'C', verifier: 'V', redirectUri: 'https://x.test/p.html' });
    expect(t).toBe('tok');
    expect(seen.url).toBe('https://api.are.na/v3/oauth/token');
    expect(seen.init.headers['Content-Type']).toBe('application/x-www-form-urlencoded');
    const body = new URLSearchParams(seen.init.body);
    expect(Object.fromEntries(body)).toEqual({ grant_type: 'authorization_code', client_id: OAUTH.clientId, code: 'C', redirect_uri: 'https://x.test/p.html', code_verifier: 'V' });
    expect(body.has('client_secret')).toBe(false);
  });
  it('throws are.na’s message on failure, with the status', async () => {
    const err = await exchangeCode({ fetchImpl: ok({ error: 'invalid_grant', error_description: 'The code is wrong.' }, 400), code: 'C', verifier: 'V', redirectUri: 'r' }).catch(e => e);
    expect(err.message).toBe('The code is wrong.');
    expect(err.status).toBe(400);
  });
  it('throws if a success has no token', async () => {
    const err = await exchangeCode({ fetchImpl: ok({}), code: 'C', verifier: 'V', redirectUri: 'r' }).catch(e => e);
    expect(err).toBeInstanceOf(Error);
  });
});

describe('describeSignInError', () => {
  it('has a kind line for each case', () => {
    expect(describeSignInError({ kind: 'denied' })).toContain('cancelled');
    expect(describeSignInError({ kind: 'state' })).toContain('didn’t match');
    expect(describeSignInError({ status: 400, message: 'bad' })).toBe('are.na said: bad');
    expect(describeSignInError(new TypeError('x'))).toContain('Couldn’t reach');
  });
});
