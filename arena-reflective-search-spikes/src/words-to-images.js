const ARENA_SEARCH_ENDPOINT = 'https://api.are.na/v3/search';
const ARENA_SEARCH_PER_WORD = 4;
const ARENA_ME_ENDPOINT = 'https://api.are.na/v3/me';

// The API reports the authenticated account's tier in X-RateLimit-Tier.
// A missing header is treated as unknown and Search remains the final authority.
export async function checkArenaSearchAccess(token, { fetchImpl = (...args) => fetch(...args), signal } = {}) {
  const response = await fetchImpl(ARENA_ME_ENDPOINT, {
    headers: { Accept: 'application/json', Authorization: 'Bearer ' + token },
    signal, credentials: 'omit', referrerPolicy: 'no-referrer'
  });
  if (response.status === 401) throw new Error('Are.na did not recognise that token. Check it and try again.');
  if (!response.ok) throw new Error('Could not check your Are.na account. Please try again.');
  const tier = (response.headers.get('X-RateLimit-Tier') || '').toLowerCase();
  return { allowed: tier === 'premium' || tier === 'supporter', tier: tier || 'unknown' };
}

export async function searchArenaImages(word, token, { fetchImpl = (...args) => fetch(...args), signal } = {}) {
  const query = new URL(ARENA_SEARCH_ENDPOINT);
  query.searchParams.set('query', word);
  query.searchParams.set('type', 'Image');
  query.searchParams.set('per', String(ARENA_SEARCH_PER_WORD));
  query.searchParams.set('page', '1');
  const response = await fetchImpl(query.toString(), {
    headers: { Accept: 'application/json', Authorization: 'Bearer ' + token },
    signal,
    credentials: 'omit',
    referrerPolicy: 'no-referrer'
  });
  let body = null;
  try { body = await response.json(); } catch { /* handled by status below */ }
  if (response.status === 401) throw new Error('Are.na did not recognise that token. Check it and try again.');
  if (response.status === 403) throw new Error('Are.na search is a Premium-only feature. You’ll need a Premium or Supporter account to use this experiment.');
  if (response.status === 429) throw new Error('Are.na is asking us to slow down. Please wait a little before searching again.');
  if (!response.ok) throw new Error(body?.details?.message || body?.error || 'Are.na search could not be completed.');
  return (body?.data || []).filter(block => block?.type === 'Image' && block?.image).map(block => ({
    id: block.id,
    title: block.title || 'Untitled image',
    url: 'https://www.are.na/block/' + encodeURIComponent(block.id),
    image: block.image.large?.src || block.image.medium?.src || block.image.src || block.image.small?.src || null,
    user: block.user?.full_name || ''
  })).filter(item => item.image);
}

(function mountWordsToImages() {
  const button = document.getElementById('search');
  if (!button) return;
  const status = document.getElementById('status');
  const results = document.getElementById('results');
  const tokenField = document.getElementById('arena-token');
  const theme = document.getElementById('theme');
  if (window.ArenaToolkit && theme) theme.append(window.ArenaToolkit.ThemeChooser());
  const params = new URLSearchParams(location.search);
  const initial = (params.get('terms') || '').split('|').slice(0, 3);
  for (let i = 0; i < 3; i++) document.getElementById('word-' + i).value = initial[i] || '';

  let controller = null;
  let requestId = 0;
  function say(message, tone) { status.textContent = message; status.dataset.tone = tone || 'info'; }

  function resultCard(item) {
    const link = document.createElement('a');
    link.className = 'spike-result';
    link.href = item.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    const img = document.createElement('img');
    img.src = item.image;
    img.alt = item.title;
    img.loading = 'lazy';
    const title = document.createElement('span');
    title.className = 'spike-result-title';
    title.textContent = item.title;
    link.append(img, title);
    return link;
  }

  async function runSearch() {
    const words = [0, 1, 2].map(i => document.getElementById('word-' + i).value.trim());
    const token = tokenField.value.trim();
    if (words.some(word => !word)) return say('Please add all three words or phrases.', 'error');
    if (!token) return say('Add an Are.na personal access token to search.', 'error');
    if (controller) controller.abort();
    controller = new AbortController();
    const current = ++requestId;
    button.disabled = true;
    results.replaceChildren();
    say('Checking your Are.na account…');
    try {
      const access = await checkArenaSearchAccess(token, { signal: controller.signal });
      if (!access.allowed && access.tier !== 'unknown') {
        say('Are.na search is available to Premium and Supporter accounts. Your current API tier is ' + access.tier + '.', 'error');
        return;
      }
      say('Looking for images…');
      // Sequential requests respect the toolkit's polite pacing and make Premium failures legible.
      for (const word of words) {
        const items = await searchArenaImages(word, token, { signal: controller.signal });
        if (current !== requestId) return;
        const section = document.createElement('section');
        section.className = 'spike-group';
        const heading = document.createElement('h2');
        heading.textContent = word;
        const grid = document.createElement('div');
        grid.className = 'spike-grid';
        if (!items.length) {
          const empty = document.createElement('p');
          empty.className = 'spike-empty';
          empty.textContent = 'No image results for this word yet.';
          grid.append(empty);
        } else {
          items.forEach(item => grid.append(resultCard(item)));
        }
        section.append(heading, grid);
        results.append(section);
      }
      if (current === requestId) say('That’s what Are.na found for these words.');
    } catch (error) {
      if (error.name === 'AbortError' || current !== requestId) return;
      say(error.message, 'error');
    } finally {
      if (current === requestId) button.disabled = false;
    }
  }
  button.addEventListener('click', runSearch);
})();
