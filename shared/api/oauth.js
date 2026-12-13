// oauth.js: "Sign in with are.na" (authorisation code with PKCE). No server, no client secret.
// Taken from arena-midwintering/src/oauth.js, with the app's settings passed in, so each tool has its own are.na app.
// (Midwintering can move onto this when it is next touched.)
// Docs: https://www.are.na/developers/explore/authentication/post-token
// `app` = { clientId, liveUrl, pendingKey, scope? }. liveUrl must be the registered redirect address exactly.

export const OAUTH_AUTHORISE_URL = 'https://www.are.na/oauth/authorize';
export const OAUTH_TOKEN_URL = 'https://api.are.na/v3/oauth/token';

export const oauthRedirectUri = (loc) => `${loc.origin}${loc.pathname}`;
export const isOAuthPage = (app, loc) => oauthRedirectUri(loc) === app.liveUrl;

export function oauthBase64Url(bytes) {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const oauthRandom = (cryptoImpl, bytes = 32) => oauthBase64Url(cryptoImpl.getRandomValues(new Uint8Array(bytes)));

export async function oauthChallenge(verifier, cryptoImpl) {
  const digest = await cryptoImpl.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return oauthBase64Url(new Uint8Array(digest));
}

// Saves what the return trip needs, then returns the address to send the browser to.
export async function beginOAuth({ app, loc, cryptoImpl, session, saved = {} }) {
  const verifier = oauthRandom(cryptoImpl);
  const state = oauthRandom(cryptoImpl, 16);
  session.setItem(app.pendingKey, JSON.stringify({ verifier, state, saved }));
  const u = new URL(OAUTH_AUTHORISE_URL);
  u.search = new URLSearchParams({
    client_id: app.clientId,
    redirect_uri: oauthRedirectUri(loc),
    response_type: 'code',
    scope: app.scope || 'write',
    state,
    code_challenge: await oauthChallenge(verifier, cryptoImpl),
    code_challenge_method: 'S256',
  }).toString();
  return u.toString();
}

// What the address bar says about a sign-in coming back: nothing, a code, or a refusal.
export function parseOAuthCallback(search) {
  const p = new URLSearchParams(search || '');
  if (p.has('error')) return { kind: 'error', error: p.get('error') };
  if (p.has('code') && p.has('state')) return { kind: 'code', code: p.get('code'), state: p.get('state') };
  return { kind: 'none' };
}

// Reads and deletes what beginOAuth saved. null if there is nothing or it can't be read.
export function takeOAuthPending(app, session) {
  let raw = null;
  try { raw = session.getItem(app.pendingKey); session.removeItem(app.pendingKey); } catch { return null; }
  if (!raw) return null;
  try {
    const p = JSON.parse(raw);
    return p && typeof p.verifier === 'string' && typeof p.state === 'string' ? p : null;
  } catch { return null; }
}

// Form-encoded, which browsers send without a CORS preflight. Resolves to the access token.
export async function exchangeOAuthCode({ app, fetchImpl, code, verifier, redirectUri }) {
  const res = await fetchImpl(OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({ grant_type: 'authorization_code', client_id: app.clientId, code, redirect_uri: redirectUri, code_verifier: verifier }).toString(),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  if (!res.ok || !data?.access_token) {
    const err = new Error(data?.error_description || data?.error || `are.na error ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data.access_token;
}
