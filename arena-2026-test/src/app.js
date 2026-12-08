// 2026 (test): sign in, pick three channels updated in 2026, see 12 images from each.
// Plain DOM, built from ArenaToolkit components. Reads only; no search endpoint, so any tier works.
//
// API calls, all through the shared throttle and fetched one page at a time:
//   GET /me                                                         (on connect)
//   GET /users/{id}/contents?type=Channel&sort=updated_at_desc&per=24   page 1, more only on "Load more"
//   GET /channels/{id}/contents?sort=created_at_desc&per=24           page 1, then a few more only while
//                                                                     the page still ends in 2026 (select.js)
(function () {
  const ATK = window.ArenaToolkit;
  const h = (tag, attrs, kids) => ATK._el(tag, attrs, kids);

  const app = document.getElementById('app');

  const S = {
    user: null,
    view: 'connect',          // connect | channels | images
    channels: [],             // recent channels loaded so far
    channelsPage: 0,
    channelsMore: false,
    loadingChannels: false,
    picked: [],               // channel ids, in the order chosen
    pools: new Map(),         // channel id → recent Image blocks found
    shown: [],                // [{ block, channel }]
    progress: null,           // { label, detail }
    status: null,             // { tone, label?, text }
    seed: Date.now() >>> 0,
  };

  /* ── Client and rate-limit feedback ─────────────────────────── */
  const throttle = createThrottle({
    onWait: (s) => setStatus({ tone: 'info', text: `Waiting ${s}s for are.na's rate limit…` }),
  });
  const client = createArenaClient({ throttle });

  function setStatus(status) { S.status = status; render(); }

  function describeError(err) {
    if (err?.status === 401) return 'are.na no longer accepts this sign-in. Please connect again.';
    if (err?.status === 403) return "You don't have access to that channel.";
    if (err?.status === 429) return 'are.na is asking us to slow down. Wait a minute, then try again.';
    if (err?.status) return `are.na said: ${err.message}`;
    return "Couldn't reach are.na. Check your connection and try again.";
  }

  function fail(err) {
    if (err?.status === 401) auth.disconnect();
    S.progress = null;
    setStatus({ tone: 'error', label: 'Something went wrong', text: describeError(err) });
  }

  /* ── Header and Connect ──────────────────────────────────────── */
  const account = ATK.AccountMenu({ onConnect: () => { S.view = 'connect'; render(); }, onDisconnect: () => auth.disconnect() });

  const auth = createAuthStep({
    client,
    onChange: (user) => {
      account.setUser(user);
      S.user = user;
      S.channels = []; S.channelsPage = 0; S.channelsMore = false;
      S.picked = []; S.pools = new Map(); S.shown = []; S.status = null;
      S.view = user ? 'channels' : 'connect';
      render();
      if (user) loadChannels();
    },
  });

  function mountHeader() {
    const crumbs = h('nav', { className: 'crumbs', 'aria-label': 'Breadcrumb' },
      h('ol', null, [
        h('li', null, ATK.Link({ variant: 'muted', href: 'index.html', children: 'Are.na Tools' })),
        h('li', { 'aria-current': 'page' }, '2026 (test)'),
      ]));
    document.getElementById('header').append(crumbs, h('div', { className: 'y26-header__end' }, [account, ATK.ThemeChooser()]));
    document.getElementById('footer').replaceWith(ATK.Footer({
      toolNote: 'A test page: it only reads from are.na, and fetches a page at a time.',
      homeHref: 'index.html',
    }));
  }

  /* ── Step 1: channels updated in 2026 ────────────────────────── */
  async function loadChannels() {
    if (S.loadingChannels || !S.user) return;
    S.loadingChannels = true;
    S.status = null;
    render();
    try {
      const page = S.channelsPage + 1;
      const body = await client.request(`/users/${encodeURIComponent(S.user.id)}/contents`, {
        type: 'Channel', sort: 'updated_at_desc', per: PAGE_SIZE, page,
      });
      const items = body?.data || [];
      S.channels.push(...recentChannels(items));
      S.channelsPage = page;
      S.channelsMore = moreChannelsWorthLoading(items, body?.meta);
    } catch (err) {
      S.loadingChannels = false;
      fail(err);
      return;
    }
    S.loadingChannels = false;
    render();
  }

  function pick(id) {
    S.picked = togglePick(S.picked, id);
    render();
  }

  const fmtDate = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const blockVariant = (vis) => `channel-${vis === 'public' ? 'open' : vis === 'private' ? 'private' : 'closed'}`;

  function channelCell(c) {
    const order = S.picked.indexOf(c.id);
    const chosen = order >= 0;
    const full = !chosen && S.picked.length >= PICK_COUNT;
    return h('button', {
      type: 'button',
      className: 'channel-pick',
      'aria-pressed': chosen ? 'true' : 'false',
      'data-order': chosen ? String(order + 1) : null,
      disabled: full || null,
      title: full ? 'You have picked three. Unpick one to choose another.' : null,
      onClick: () => pick(c.id),
    }, ATK.Block({
      variant: blockVariant(c.visibility),
      title: c.title,
      byline: c.owner?.name || '',
      meta: `${c.counts?.blocks ?? 0} blocks · updated ${fmtDate(c.updated_at)}`,
    }));
  }

  function renderChannels() {
    const kids = [];
    kids.push(h('div', { className: 'row row--spread' }, [
      h('h2', { className: 'y26-section-title' }, `Your channels updated in 2026 (${S.channels.length}${S.channelsMore ? '+' : ''})`),
      h('p', { className: 'muted', style: { margin: 0 } }, `Picked ${S.picked.length} of ${PICK_COUNT}`),
    ]));
    if (S.channels.length) kids.push(h('div', { className: 'channel-grid' }, S.channels.map(channelCell)));
    else if (!S.loadingChannels) kids.push(h('p', { className: 'muted' }, 'No channels of yours were updated in 2026.'));

    const row = [];
    if (S.loadingChannels) row.push(ATK.StatusMessage({ tone: 'info', children: 'Loading channels…' }));
    else if (S.channelsMore) row.push(ATK.Button({ variant: 'secondary', children: 'Load more channels', onClick: loadChannels }));
    row.push(ATK.Button({
      variant: 'primary',
      disabled: S.picked.length !== PICK_COUNT || null,
      children: 'Show images',
      onClick: showImages,
    }));
    kids.push(h('div', { className: 'row' }, row));
    return kids;
  }

  /* ── Step 2: 12 images from each picked channel ─────────────── */
  // Pages through one channel only as far as select.js allows; returns that channel's 2026 images.
  async function fetchPool(channel, onPage) {
    const pool = [];
    for (let pageNo = 1; ; pageNo++) {
      const body = await client.request(`/channels/${encodeURIComponent(channel.id)}/contents`, {
        sort: 'created_at_desc', per: PAGE_SIZE, page: pageNo,
      });
      const items = body?.data || [];
      pool.push(...recentImages(items));
      onPage(pageNo, pool.length);
      if (!shouldFetchNextPage({ items, meta: body?.meta, pageNo, poolSize: pool.length })) return pool;
    }
  }

  async function showImages() {
    S.view = 'images';
    S.status = null;
    S.shown = [];
    const chosen = S.picked.map(id => S.channels.find(c => c.id === id)).filter(Boolean);
    try {
      for (const [i, channel] of chosen.entries()) {
        if (S.pools.has(channel.id)) continue;   // already fetched this session: no new calls
        S.progress = { label: `Channel ${i + 1} of ${chosen.length}: ${channel.title}`, detail: '' };
        render();
        const pool = await fetchPool(channel, (pageNo, found) => {
          S.progress = { label: `Channel ${i + 1} of ${chosen.length}: ${channel.title}`, detail: `page ${pageNo} · ${found} images from 2026` };
          render();
        });
        S.pools.set(channel.id, pool);
      }
    } catch (err) {
      fail(err);
      return;
    }
    S.progress = null;
    draw();
  }

  // Pick 12 from each pool. Shuffle re-runs this with a new seed: no API calls.
  function draw() {
    const rng = mulberry32(S.seed);
    const chosen = S.picked.map(id => S.channels.find(c => c.id === id)).filter(Boolean);
    S.shown = chosen.flatMap(channel => sample(S.pools.get(channel.id) || [], PER_CHANNEL, rng).map(block => ({ block, channel })));
    const short = chosen.filter(c => (S.pools.get(c.id) || []).length < PER_CHANNEL);
    S.status = short.length
      ? { tone: 'info', text: `Fewer than ${PER_CHANNEL} images from 2026 found in: ${short.map(c => c.title).join(', ')}.` }
      : null;
    render();
  }

  function imageCell({ block, channel }) {
    const src = safeUrl(block.image?.small?.src || block.image?.src || '');
    const title = block.title || block.generated_title || 'Untitled';
    return h('figure', { className: 'image-cell', style: { margin: 0 } }, [
      ATK.Block({
        variant: 'image',
        src,
        alt: block.image?.alt_text || title,
        actions: [{ label: 'Open on are.na', href: `https://www.are.na/block/${block.id}` }],
      }),
      h('figcaption', { className: 'image-cell__caption', title: `${title} — from ${channel.title}` }, channel.title),
    ]);
  }

  function renderImages() {
    const kids = [];
    const chosen = S.picked.map(id => S.channels.find(c => c.id === id)).filter(Boolean);
    kids.push(h('div', { className: 'row row--spread' }, [
      h('div', { className: 'legend' }, chosen.map(c => ATK.Badge({ children: c.title }))),
      h('div', { className: 'row' }, [
        ATK.Button({ variant: 'secondary', children: 'Choose different channels', onClick: () => { S.view = 'channels'; S.status = null; render(); } }),
        ATK.Button({ variant: 'primary', disabled: !!S.progress || null, children: 'Shuffle', onClick: () => { S.seed = (S.seed + 1) >>> 0; draw(); } }),
      ]),
    ]));
    if (S.progress) kids.push(ATK.Progress({ label: S.progress.label, detail: S.progress.detail }));
    if (S.shown.length) kids.push(h('div', { className: 'image-grid' }, S.shown.map(imageCell)));
    return kids;
  }

  /* ── Render ──────────────────────────────────────────────────── */
  function render() {
    const kids = [];
    if (S.view === 'connect' || !S.user) {
      kids.push(h('p', null, 'Connect with an are.na personal access token. Read access is enough.'));
      kids.push(auth.element);
    } else if (S.view === 'channels') {
      kids.push(...renderChannels());
    } else {
      kids.push(...renderImages());
    }
    if (S.status) kids.push(ATK.StatusMessage({ tone: S.status.tone, label: S.status.label, children: S.status.text }));
    app.replaceChildren(...kids);
  }

  mountHeader();
  render();
  auth.restore();
})();
