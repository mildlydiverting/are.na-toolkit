import { describe, it, expect } from 'vitest';
import { webcrypto } from 'node:crypto';
import { beginOAuth, parseOAuthCallback, takeOAuthPending, exchangeOAuthCode, oauthChallenge, isOAuthPage } from './oauth.js';

const app = { clientId: 'abc', liveUrl: 'https://example.test/x/tool.html', pendingKey: 'p' };
const loc = { origin: 'https://example.test', pathname: '/x/tool.html' };
const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };

describe('are.na sign-in', () => {
  it('builds an authorise address with a matching challenge and saves the verifier once', async () => {
    const session = store();
    const url = new URL(await beginOAuth({ app, loc, cryptoImpl: webcrypto, session, saved: { a: 1 } }));
    const pending = takeOAuthPending(app, session);
    expect(url.searchParams.get('client_id')).toBe('abc');
    expect(url.searchParams.get('redirect_uri')).toBe(app.liveUrl);
    expect(url.searchParams.get('state')).toBe(pending.state);
    expect(url.searchParams.get('code_challenge')).toBe(await oauthChallenge(pending.verifier, webcrypto));
    expect(pending.saved).toEqual({ a: 1 });
    expect(takeOAuthPending(app, session)).toBeNull();
  });
  it('reads the callback and knows its own page', () => {
    expect(parseOAuthCallback('?code=1&state=2')).toEqual({ kind: 'code', code: '1', state: '2' });
    expect(parseOAuthCallback('?error=access_denied').kind).toBe('error');
    expect(parseOAuthCallback('?source=5').kind).toBe('none');
    expect(isOAuthPage(app, loc)).toBe(true);
    expect(isOAuthPage(app, { origin: 'http://localhost', pathname: '/tool.html' })).toBe(false);
  });
  it('swaps the code for a token, and reports a refusal', async () => {
    const reply = (ok, body) => async () => ({ ok, status: ok ? 200 : 400, text: async () => JSON.stringify(body) });
    expect(await exchangeOAuthCode({ app, fetchImpl: reply(true, { access_token: 't' }), code: 'c', verifier: 'v', redirectUri: 'r' })).toBe('t');
    await expect(exchangeOAuthCode({ app, fetchImpl: reply(false, { error: 'invalid_grant' }), code: 'c', verifier: 'v', redirectUri: 'r' })).rejects.toThrow('invalid_grant');
  });
});
