// oauth.js: "Sign in with are.na" (authorisation code with PKCE). No server, no client secret.
// Pure helpers plus three small functions that take their dependencies (crypto, storage, fetch) as arguments, so Node can test them.
// Docs: https://www.are.na/developers/explore/authentication/post-token
// The token goes through the shared auth-step, so it is checked, then kept in memory, session or local storage like a pasted one.

export const OAUTH = {
  clientId: 'RxpTNdy_ONm_o2FRCasPrrQb4M6c_r-Hc07ibAzxNVQ',   // public by design (PKCE has no secret)
  authoriseUrl: 'https://www.are.na/oauth/authorize',
  tokenUrl: 'https://api.are.na/v3/oauth/token',
  scope: 'write',
  // Only this page is registered as a redirect. Local previews use paste-a-token instead.
  liveOrigin: 'https://mildlydiverting.github.io',
  livePath: '/are.na-toolkit/arena-midwintering.html',
};
// Midwintering's own storage key (Kim, 29 Nov): the shared arena_toolkit_pat key is left alone.
export const TOKEN_KEY = 'arena_midwintering_token';
export const PENDING_KEY = 'arena_midwintering_signin';   // sessionStorage: lives for the length of the sign-in only

// Where are.na sends people back to: this page, with no query or hash. Must match the registered URI exactly.
export const redirectUriFor = (loc) => `${loc.origin}${loc.pathname}`;
export const isRegisteredPage = (loc) => redirectUriFor(loc) === OAUTH.liveOrigin + OAUTH.livePath;

export function base64Url(bytes) {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// 32 random bytes become 43 characters of A–Z a–z 0–9 - _, inside the 43–128 range and character set the docs ask for.
export const randomToken = (cryptoImpl, bytes = 32) => base64Url(cryptoImpl.getRandomValues(new Uint8Array(bytes)));

export async function challengeFor(verifier, cryptoImpl) {
  const digest = await cryptoImpl.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
}

export function authoriseUrl({ redirectUri, state, challenge }) {
  const u = new URL(OAUTH.authoriseUrl);
  u.search = new URLSearchParams({
    client_id: OAUTH.clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: OAUTH.scope,
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  }).toString();
  return u.toString();
}

// Saves what the return trip needs, then returns the address to send the browser to.
// `saved` is the page's own state (the glimmers link, and the wish and name), restored on return then deleted.
export async function beginSignIn({ loc, cryptoImpl, session, saved = {} }) {
  const verifier = randomToken(cryptoImpl);
  const state = randomToken(cryptoImpl, 16);
  session.setItem(PENDING_KEY, JSON.stringify({ verifier, state, saved }));
  return authoriseUrl({ redirectUri: redirectUriFor(loc), state, challenge: await challengeFor(verifier, cryptoImpl) });
}

// What the address bar says about a sign-in coming back: nothing, a code, or are.na's refusal (e.g. the person pressed Deny).
export function parseCallback(search) {
  const p = new URLSearchParams(search || '');
  if (p.has('error')) return { kind: 'error', error: p.get('error'), description: p.get('error_description') || '' };
  if (p.has('code') && p.has('state')) return { kind: 'code', code: p.get('code'), state: p.get('state') };
  return { kind: 'none' };
}

// Reads and deletes what beginSignIn saved. Returns null if there is nothing or it can't be read.
export function takePending(session) {
  let raw = null;
  try { raw = session.getItem(PENDING_KEY); session.removeItem(PENDING_KEY); } catch { return null; }
  if (!raw) return null;
  try {
    const p = JSON.parse(raw);
    return p && typeof p.verifier === 'string' && typeof p.state === 'string' ? p : null;
  } catch { return null; }
}

// Form-encoded, which browsers send without a CORS preflight. Resolves to the access token string.
export async function exchangeCode({ fetchImpl, code, verifier, redirectUri }) {
  const res = await fetchImpl(OAUTH.tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: OAUTH.clientId,
      code,
      redirect_uri: redirectUri,
      code_verifier: verifier,
    }).toString(),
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

export function describeSignInError(err) {
  if (err?.kind === 'denied') return 'Sign-in was cancelled, so nothing was posted. You can try again whenever you like.';
  if (err?.kind === 'state') return 'That sign-in didn’t match this page, so it was ignored. Please try again.';
  if (err?.status) return `are.na said: ${err.message}`;
  return 'Couldn’t reach are.na to finish signing in. Check your connection and try again.';
}
