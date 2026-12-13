// app.js: six-step wizard for arena-palette v2.0. Steps 1 (Source), 2 (Pick image, with per-slot refresh and lock), 3 (Base palette), 4 (Edit), 5 (Ramps) and 6 (Export) are built.
// Plain DOM, built from ArenaToolkit components. No framework.
(function () {
  const ATK = window.ArenaToolkit;
  const h = (tag, attrs, kids) => ATK._el(tag, attrs, kids);

  const STEPS = [
    { id: 'source',  label: 'Source',       description: 'Choose the channels or blocks to draw images from.' },
    { id: 'pick',    label: 'Pick image',   description: 'Choose the image to take colours from.' },
    { id: 'base',    label: 'Base palette', description: 'Extract the colours and check their names.' },
    { id: 'edit',    label: 'Edit',         description: 'Adjust, add, remove or lock colours.' },
    { id: 'ramps',   label: 'Ramps',        description: 'Make tints and shades for each colour.' },
    { id: 'export',  label: 'Export',       description: 'Download or copy the palette.' },
  ];

  // All palette state lives in S, so the stepper can move backwards without losing work (plan §8).
  const S = {
    sources:  STORE_DEFAULT_SOURCES.map(input => ({ kind: 'channel', input, slug: null, id: null, meta: null, error: null })),
    token:    '',
    rememberToken: true,
    grid:     [],                       // [{ block, locked, kind: 'channel'|'block', source, busy }] × up to 12
    image:    null,                     // { index, block, img } once chosen (img is the loaded element)
    extract:  { ...STORE_DEFAULT_EXTRACT },
    palette:  [],                       // [{ hex, name, proportion, locked, source }]; name undefined = not looked up yet, '' = no name
    semantic: [],                       // [{ role, hex, name, proportion }], read-only in v2.0
    ramps:    { tones: 7, lMax: 0.95, lMin: 0.20, hueRotate: 0, drift: { tint: 0, shade: 0 }, result: null },
    export:   { base: true, semantic: true, ramps: true, background: true, png: 'bars' },
    step:     0,
    furthest: 0,
  };

  const els = {
    header: document.getElementById('header'),
    rail: document.getElementById('step-rail'),
    pane: document.getElementById('step-pane'),
  };

  // One throttled are.na client for every read (150 ms apart; backs off on 429).
  const throttle = createThrottle({
    onWait: (seconds) => ATK.Toast.show({ message: `are.na asked us to slow down. Waiting ${seconds}s, then carrying on.`, variant: 'notification', duration: seconds * 1000 }),
  });
  const client = createArenaClient({ throttle });
  const imageCache = createImageCache(loadImageElement);   // each image loads once; asking again reuses it

  // Sources, token (only if "Remember token" is ticked) and extraction settings survive a reload.
  // While a ?source= link is in use, the sources saved earlier are left as they were, until one is edited.
  let keptSources = null;

  function persist() {
    savePaletteStorage(localStorage, { sources: keptSources || S.sources.map(s => s.input), token: S.token, rememberToken: true, extract: S.extract });
  }

  let fetching = false;   // Source step: a fetch is in flight
  let gridLoading = false, gridError = null, gridGen = 0;   // Pick step: loading the grid (gen drops stale results)
  let imageLoading = false, imageError = null;               // Pick step: loading the chosen image
  let refreshingAll = false;                                 // Pick step: Refresh all is running
  let autoForward = false;                                   // a lone block source skips straight past Pick
  // Signing in: this tool's own are.na app. The client ID is public by design (PKCE has no secret).
  const ARENA_APP = {
    clientId: 'eFO2s27ODmn3O4tc_vvWPWzhbUc2BzemsQWVHzRR_hU',
    liveUrl: 'https://mildlydiverting.github.io/are.na-toolkit/arena-palette.html',
    pendingKey: 'arena_palette_signin',
  };
  const TOKEN_KEY = 'arena_palette_token';   // this tool's own key; the toolkit's shared one is left alone
  // Add to are.na: the channel typed in, then the review of exactly what will be posted.
  const post = { input: '', channel: null, stage: 'form', error: null, url: null, channels: null };   // channels: yours, loaded once
  let connectModal = null;
  const account = ATK.AccountMenu({ onConnect: () => openConnect(), onDisconnect: () => auth.disconnect() });
  const auth = createAuthStep({
    client,
    storageKey: TOKEN_KEY,
    panel: true,
    onChange: (user) => {
      account.setUser(user);
      post.stage = 'form';
      post.channels = null;
      if (user) {
        closeConnect();
        S.sources.forEach(src => { src.error = null; });   // a source that failed may work now
      }
      render();
    },
  });

  function signInControls() {
    return isOAuthPage(ARENA_APP, location)
      ? h('div', null, ATK.Button({ variant: 'primary', children: 'Sign in with are.na', onClick: signIn }))
      : h('p', { className: 'muted' }, '“Sign in with are.na” works on the published page. Here, connect a token instead.');
  }

  function openConnect() {
    if (connectModal) return;
    connectModal = ATK.Modal({
      title: 'Connect to are.na',
      children: [h('div', { className: 'stack' }, [signInControls(), auth.element])],
      onClose: () => { connectModal = null; render(); },   // hands the sign-in panel back to the Source step
    });
    document.body.append(connectModal);
  }

  function closeConnect() {
    connectModal?.remove();
    connectModal = null;
  }

  // Signing in leaves the page, so the work so far waits in sessionStorage until are.na sends you back.
  async function signIn() {
    try {
      const saved = {
        step: S.step, sources: S.sources.map(s => s.input), channel: S.image?.block.channel || '', blockId: S.image?.block.id || null,
        palette: S.palette.map(({ hex, name, proportion, locked, source, point }) => ({ hex, name, proportion, locked, source, point })),
        semantic: S.semantic, ramps: { ...S.ramps, result: null }, export: S.export, postInput: post.input,
      };
      location.assign(await beginOAuth({ app: ARENA_APP, loc: location, cryptoImpl: crypto, session: sessionStorage, saved }));
    } catch (err) {
      console.error('arena-palette: sign-in failed to start', err);
      ATK.Toast.show({ message: 'Couldn’t start signing in. Try again, or connect a token instead.', variant: 'warning', duration: 6000 });
    }
  }

  async function restoreWork(saved) {
    if (saved.sources?.length) S.sources = saved.sources.map(input => emptySource(input));
    post.input = saved.postInput || '';
    if (!saved.blockId || !saved.palette?.length) return render();
    try {
      const block = imageFromBlock(await fetchBlock(client, saved.blockId), saved.channel);
      const img = await imageCache.get(block.original);
      const source = { kind: 'block', id: saved.blockId };
      S.grid = [{ block, locked: true, kind: 'block', source, busy: false }];
      S.image = { index: 0, block, img };
      Object.assign(S, { palette: saved.palette, semantic: saved.semantic || [], export: { ...S.export, ...saved.export } });
      Object.assign(S.ramps, saved.ramps);
      S.furthest = saved.step;
      S.step = saved.step;
    } catch (err) {
      console.error('arena-palette: couldn’t restore after sign-in', err);
      ATK.Toast.show({ message: 'You’re back, but the palette couldn’t be restored. Fetch the image again.', variant: 'warning', duration: 8000 });
    }
    render();
  }

  async function finishSignIn(callback) {
    const pending = takeOAuthPending(ARENA_APP, sessionStorage);
    try { history.replaceState(null, '', location.pathname); } catch (err) { /* a sandboxed frame may refuse */ }
    let failure = null;
    if (callback.kind === 'error') failure = 'Sign-in was cancelled. You can try again whenever you like.';
    else if (!pending || callback.state !== pending.state) failure = 'That sign-in didn’t match this page, so it was ignored. Please try again.';
    else {
      try {
        const token = await exchangeOAuthCode({ app: ARENA_APP, fetchImpl: (...args) => fetch(...args), code: callback.code, verifier: pending.verifier, redirectUri: oauthRedirectUri(location) });
        if (!(await auth.connect(token))) failure = 'are.na gave a token that didn’t work.';
      } catch (err) {
        failure = err.status ? `are.na said: ${err.message}` : 'Couldn’t reach are.na to finish signing in.';
      }
    }
    if (failure) ATK.Toast.show({ message: failure, variant: 'warning', duration: 8000 });
    await restoreWork(pending?.saved || {});
  }

  let settingsOpen = false;                                  // Base palette step: likewise the extraction settings
  let tokenOpen = false;                                     // Source step: the token panel stays as it was left

  /* ── Navigation ───────────────────────────────────────────── */
  // A step can be entered once the one before it has been completed.
  function canEnter(i) {
    return i <= S.furthest;
  }

  function go(i) {
    if (i < 0 || i >= STEPS.length || !canEnter(i)) return;
    if (i < S.step) autoForward = false;   // going back cancels a pending skip past Pick
    S.step = i;
    render();
  }

  function advance() {
    S.furthest = Math.max(S.furthest, S.step + 1);
    go(S.step + 1);
  }

  /* ── Rail ─────────────────────────────────────────────────── */
  function renderRail() {
    const items = STEPS.map((s, i) => ({
      label: s.label,
      description: s.description,
      state: i === S.step ? 'current' : i < S.step ? 'done' : 'upcoming',
    }));
    const stepper = ATK.Stepper({ items });
    stepper.querySelectorAll('.atk-stepper__item').forEach((item, i) => {
      if (!canEnter(i)) item.classList.add('is-locked');
      item.addEventListener('click', () => go(i));
    });
    els.rail.replaceChildren(stepper);
  }

  /* ── Steps ────────────────────────────────────────────────── */
  function nav({ back = true, next = null } = {}) {
    const row = h('div', { className: 'step-nav' });
    row.append(
      back ? ATK.Button({ variant: 'ghost', children: '← Back', onClick: () => go(S.step - 1) }) : h('span'),
      next ? ATK.Button({ variant: 'primary', children: next.label, disabled: next.disabled, onClick: next.onClick }) : h('span'),
    );
    return row;
  }

  /* ── Step 1: Source ───────────────────────────────────────── */
  const emptySource = (input = '') => ({ kind: 'channel', input, slug: null, id: null, meta: null, error: null });
  const isResolved = (src) => !!src.meta;
  const hasResolved = () => S.sources.some(isResolved);

  function describeSource(src) {
    if (src.kind === 'block') return `Block ${src.id}: ${src.meta.title || 'Untitled'}`;
    const n = src.meta.counts?.contents;
    return `${src.meta.title || src.slug}${n != null ? `: ${n} block${n === 1 ? '' : 's'}` : ''}`;
  }

  async function fetchSources() {
    const filled = S.sources.filter(src => src.input.trim());
    if (!filled.length) {
      S.sources.forEach(src => { src.error = null; });
      S.sources[0].error = 'Add a channel or block to fetch.';
      return render();
    }
    persist();
    fetching = true;
    // New sources mean a new grid, and anything built from the old one is stale.
    gridGen++;
    Object.assign(S, { grid: [], image: null, palette: [], semantic: [], furthest: 0 });
    gridLoading = false; gridError = null; imageLoading = false; imageError = null;
    render();
    let stop = false;
    for (const src of S.sources) {
      Object.assign(src, { slug: null, id: null, meta: null, error: null });
      if (stop || !src.input.trim()) continue;
      const parsed = parseSourceInput(src.input);
      if (parsed.kind === 'invalid') { src.error = 'That is not a channel slug, channel link or block link.'; continue; }
      try {
        if (parsed.kind === 'channel') {
          src.meta = await fetchChannelMeta(client, parsed.slug);
          Object.assign(src, { kind: 'channel', slug: parsed.slug, id: src.meta.id });
        } else {
          src.meta = await fetchBlock(client, parsed.id);
          Object.assign(src, { kind: 'block', id: parsed.id });
        }
      } catch (err) {
        src.error = err.message;
        if (err.status === 429) stop = true;   // still rate limited after the backoffs: stop, don't hammer
      }
    }
    fetching = false;
    render();
  }

  // A single block needs no choosing, so Pick is passed straight through once the block has loaded.
  function continueFromSource() {
    const resolved = S.sources.filter(isResolved);
    autoForward = resolved.length === 1 && resolved[0].kind === 'block';
    advance();
  }

  function stepSource() {
    const rows = S.sources.map((src, i) => {
      const setSource = (text) => {
        Object.assign(src, { input: text, slug: null, id: null, meta: null, error: null });
        keptSources = null;
        persist();
        refreshActions();
      };
      const label = `Source ${i + 1}`, placeholder = 'Channel slug, channel link or block link';
      // Connected: the box lists your channels too. Enter on anything else fetches it.
      const finder = auth.getUser() ? yourChannelFinder({
        label, value: src.input, placeholder: 'Find one of your channels, or paste a channel or block link',
        onText: setSource,
        onPick: (c) => setSource(c.slug),
        onSubmit: (text) => { if (text !== src.input) setSource(text); },
      }) : null;
      const input = finder ? finder.input : ATK.Input({ value: src.input, placeholder, onInput: (e) => setSource(e.target.value) });
      input.setAttribute('aria-label', label);
      input.setAttribute('autocomplete', 'off');
      input.setAttribute('spellcheck', 'false');
      // Tidy a pasted channel link down to its slug.
      input.addEventListener('blur', () => {
        const parsed = parseSourceInput(input.value);
        if (parsed.kind === 'channel' && parsed.slug !== input.value.trim()) { input.value = parsed.slug; src.input = parsed.slug; }
      });
      const remove = ATK.Button({
        variant: 'ghost',
        children: '×',
        disabled: fetching || S.sources.length === 1,
        onClick: () => { S.sources.splice(i, 1); keptSources = null; persist(); render(); },
      });
      remove.setAttribute('aria-label', `Remove source ${i + 1}`);
      return h('div', { className: 'source-row' }, [finder ? finder.element : input, remove]);
    });

    const add = S.sources.length < STORE_MAX_SOURCES
      ? ATK.Button({
        variant: 'secondary',
        children: 'Add another source',
        disabled: fetching,
        onClick: () => {
          S.sources.push(emptySource());
          keptSources = null;
          render();
          const inputs = els.pane.querySelectorAll('.source-row .atk-input');
          if (inputs.length) inputs[inputs.length - 1].focus();
        },
      })
      : null;
    add?.classList.add('source-add');

    const actions = h('div', { className: 'stack' });
    function refreshActions() {
      const results = S.sources.map((src, i) => {
        if (src.error) return ATK.StatusMessage({ tone: 'error', label: src.input.trim() ? `Couldn't read “${src.input.trim()}”` : `Source ${i + 1}`, children: src.error });
        if (isResolved(src)) return ATK.StatusMessage({ tone: 'success', children: describeSource(src) });
        return null;
      }).filter(Boolean);
      // One button: Fetch until everything typed in has been looked up, then Continue.
      const ready = !fetching && hasResolved() && S.sources.every(src => !src.input.trim() || isResolved(src) || src.error);
      const next = ready
        ? { label: 'Continue →', onClick: continueFromSource }
        : { label: fetching ? 'Fetching…' : 'Fetch', disabled: fetching, onClick: fetchSources };
      actions.replaceChildren(...results, nav({ back: false, next }));
    }
    refreshActions();

    return [
      h('h2', null, 'Source'),
      h('p', { className: 'muted' }, 'Paste up to four channels or image blocks to draw from. Channel slugs, channel links and block links all work.'),
      h('details', { className: 'settings', open: tokenOpen || null, ontoggle: (e) => { tokenOpen = e.target.open; } }, [
        h('summary', null, 'Sign in with are.na (for private channels)'),
        h('div', { className: 'stack' }, auth.getUser()
          ? [auth.element]
          : [h('p', { className: 'muted' }, 'Optional. Only needed for private channels, or to add your palette to are.na.'), signInControls(), auth.element]),
      ]),
      h('div', { className: 'stack' }, [...rows, add].filter(Boolean)),
      actions,
    ];
  }

  /* ── Step 2: Pick image ───────────────────────────────────── */
  async function loadGrid() {
    const gen = ++gridGen;
    gridLoading = true; gridError = null;
    S.grid = [];
    const sources = S.sources.filter(isResolved);
    const errors = [];
    for (const slot of planGridSlots(sources)) {
      if (gen !== gridGen) return;
      const src = sources[slot.index];
      if (slot.kind === 'block') {
        S.grid.push({ block: imageFromBlock(src.meta, ''), locked: true, kind: 'block', source: src, busy: false });
      } else {
        try {
          const imgs = await fetchChannelImages(client, src.slug, slot.count, { meta: src.meta });
          if (gen !== gridGen) return;
          imgs.forEach(block => S.grid.push({ block, locked: false, kind: 'channel', source: src, busy: false }));
        } catch (err) {
          if (gen !== gridGen) return;
          errors.push(err.message);
          if (err.status === 429) break;   // still rate limited after the backoffs: stop, don't hammer
        }
      }
      if (S.step === 1) render();
    }
    gridLoading = false;
    if (!S.grid.length) gridError = errors[0] || 'No images found.';
    else if (errors.length) ATK.Toast.show({ message: `${errors.length} source${errors.length > 1 ? 's' : ''} could not be read: ${errors[0]}`, variant: 'warning', duration: 8000 });
    if (S.step === 1) render();
    if (autoForward && S.grid.length === 1) selectImage(0);
  }

  async function selectImage(i) {
    const entry = S.grid[i];
    if (!entry) return;
    // Clicking the image already chosen keeps its palette, edits included.
    if (S.image?.img && S.image.index === i && S.image.block === entry.block) return;
    S.image = { index: i, block: entry.block, img: null };
    imageLoading = true; imageError = null;
    // Anything built from an earlier image is stale; the later steps are entered afresh.
    Object.assign(S, { palette: [], semantic: [] });
    S.furthest = Math.min(S.furthest, 1);
    if (S.step === 1) render();
    const chosen = S.image;
    try {
      const img = await imageCache.get(entry.block.original);
      if (S.image !== chosen) return;   // another image was chosen meanwhile
      chosen.img = img;
      imageLoading = false;
      if (autoForward) {
        autoForward = false;
        S.furthest = Math.max(S.furthest, 2);
        return go(2);
      }
    } catch (err) {
      console.error('arena-palette: image load failed', err);
      if (S.image !== chosen) return;
      imageLoading = false;
      imageError = 'Couldn’t load that image. The host may not allow it to be read for colour extraction; try another.';
      autoForward = false;
    }
    if (S.step === 1) render();
  }

  // Picking a different image for a slot that held the chosen one means nothing is chosen any more.
  function dropSelectionIf(entry) {
    if (!S.image || S.grid[S.image.index] !== entry) return;
    S.image = null; imageLoading = false; imageError = null;
    Object.assign(S, { palette: [], semantic: [] });
    S.furthest = Math.min(S.furthest, 1);
  }

  async function refreshSlot(i) {
    const entry = S.grid[i];
    if (!entry || entry.locked || entry.busy || refreshingAll || entry.kind !== 'channel') return;
    const gen = gridGen;
    entry.busy = true;
    if (S.step === 1) render();
    try {
      const exclude = new Set(S.grid.map(e => e.block.id));
      const [block] = await fetchChannelImages(client, entry.source.slug, 1, { meta: entry.source.meta, exclude });
      if (gen !== gridGen) return;
      dropSelectionIf(entry);
      entry.block = block;
    } catch (err) {
      if (gen !== gridGen) return;
      ATK.Toast.show({ message: `Couldn’t refresh that image: ${err.message}`, variant: 'warning', duration: 6000 });
    } finally {
      if (gen === gridGen) { entry.busy = false; if (S.step === 1) render(); }
    }
  }

  // New images for every unlocked channel slot, one source at a time. Locked slots and pasted blocks stay as they are.
  async function refreshAll() {
    if (refreshingAll) return;
    const gen = gridGen;
    const sources = [...new Set(S.grid.filter(e => e.kind === 'channel' && !e.locked).map(e => e.source))];
    if (!sources.length) return;
    refreshingAll = true;
    const exclude = new Set(S.grid.map(e => e.block.id));
    const errors = [];
    for (const src of sources) {
      const slots = S.grid.filter(e => e.kind === 'channel' && !e.locked && e.source === src);
      slots.forEach(e => { e.busy = true; });
      if (S.step === 1) render();
      try {
        const blocks = await fetchChannelImages(client, src.slug, slots.length, { meta: src.meta, exclude });
        if (gen !== gridGen) return;
        blocks.forEach((block, n) => { dropSelectionIf(slots[n]); slots[n].block = block; exclude.add(block.id); });
      } catch (err) {
        if (gen !== gridGen) return;
        errors.push(err.message);
        if (err.status === 429) { slots.forEach(e => { e.busy = false; }); break; }   // still rate limited: stop, don't hammer
      }
      slots.forEach(e => { e.busy = false; });
    }
    if (gen !== gridGen) return;
    refreshingAll = false;
    S.grid.forEach(e => { e.busy = false; });
    if (errors.length) ATK.Toast.show({ message: `Some images couldn’t be refreshed: ${errors[0]}`, variant: 'warning', duration: 6000 });
    if (S.step === 1) render();
  }

  const longDate = (iso) => iso ? new Date(iso).toLocaleDateString('en-GB', { year: 'numeric', month: 'long', day: 'numeric' }) : '';

  // A link that opens in a new tab, only ever to an http(s) address.
  function extLink(href, text, label) {
    const url = safeUrl(href);
    if (!url) return h('span', null, text);
    const a = ATK.Link({ href: url, children: text });
    a.target = '_blank';
    a.rel = 'noopener';
    if (label) a.setAttribute('aria-label', label);
    return a;
  }

  function creditRow(label, ...kids) {
    return h('div', { className: 'credit-row' }, [h('span', { className: 'muted' }, label), ...kids]);
  }

  // Title, description, source, who saved it, and the are.na link: what to credit if the palette is shared.
  function creditBlock(b) {
    const date = longDate(b.createdAt);
    const rows = [];
    if (b.title) rows.push(h('strong', null, b.title));
    if (b.description.trim()) rows.push(h('details', { className: 'credit-description' }, [h('summary', null, 'Description'), h('p', null, b.description)]));
    if (b.sourceUrl && b.sourceTitle) rows.push(creditRow('source', extLink(b.sourceUrl, b.sourceTitle), date ? h('span', { className: 'muted' }, `accessed ${date}`) : null));
    else if (date) rows.push(creditRow('accessed', h('span', null, date)));
    if (b.userName && b.userSlug) rows.push(creditRow('via', extLink(`https://www.are.na/${encodeURIComponent(b.userSlug)}`, b.userName, `View ${b.userName}’s are.na profile (opens in new tab)`)));
    rows.push(creditRow('', extLink(b.blockUrl, 'view on are.na ↗', `View ${b.title || 'this image'} on are.na (opens in new tab)`)));
    return h('div', { className: 'credit' }, rows.filter(Boolean));
  }

  function stepPick() {
    // Start the load after this render finishes, so loadGrid's own renders don't nest inside it.
    if (!S.grid.length && !gridLoading && !gridError) { gridLoading = true; queueMicrotask(loadGrid); }

    const tiles = S.grid.map((entry, i) => {
      const b = entry.block;
      const selected = S.image?.index === i;
      // Pasted blocks are fixed. Channel images can be locked (kept through Refresh all) or swapped for another.
      const actions = entry.kind === 'channel' ? [
        { label: 'Refresh', disabled: entry.locked || entry.busy || refreshingAll, onClick: () => refreshSlot(i) },
        { label: entry.locked ? 'Unlock' : 'Lock', disabled: entry.busy, onClick: () => { entry.locked = !entry.locked; render(); } },
      ] : null;
      const cell = ATK.Block({ variant: 'image', src: safeUrl(b.url), alt: '', label: entry.locked ? 'Locked' : null, actions });
      // A transparent button over the image does the choosing, so Refresh and Lock can sit on top of it.
      const select = h('button', {
        type: 'button',
        className: 'pick-select',
        'aria-pressed': String(selected),
        'aria-label': `Use ${b.title || 'this image'}${b.channel ? ` from ${b.channel}` : ''}`,
        disabled: entry.busy,
        onclick: () => selectImage(i),
      });
      cell.querySelector('img').after(select);
      if (selected) cell.classList.add('is-selected');
      if (entry.busy) cell.classList.add('is-busy');
      return cell;
    });

    const unlocked = S.grid.filter(e => e.kind === 'channel' && !e.locked).length;
    const locked = S.grid.filter(e => e.locked && e.kind === 'channel').length;
    const refreshRow = S.grid.some(e => e.kind === 'channel') && !gridLoading ? h('div', { className: 'pick-tools' }, [
      ATK.Button({ variant: 'secondary', children: refreshingAll ? 'Refreshing…' : 'Refresh all', disabled: refreshingAll || !unlocked, onClick: refreshAll }),
      h('span', { className: 'muted' }, locked ? `${locked} locked image${locked === 1 ? '' : 's'} will stay.` : 'Hover an image to refresh or lock it.'),
    ]) : null;

    const chosen = S.image && !imageLoading && !imageError && S.image.img ? S.image : null;
    return [
      h('h2', null, 'Pick image'),
      h('p', { className: 'muted' }, 'Choose the image to take colours from.'),
      gridError ? ATK.StatusMessage({ tone: 'error', label: 'No images', children: gridError }) : null,
      gridError ? ATK.Button({ variant: 'secondary', children: 'Try again', onClick: () => { gridError = null; render(); } }) : null,
      gridLoading ? ATK.StatusMessage({ tone: 'info', children: S.grid.length ? `Fetching images… ${S.grid.length} so far` : 'Fetching images…' }) : null,
      refreshRow,
      tiles.length ? h('div', { className: 'pick-grid', role: 'group', 'aria-label': 'Images to choose from' }, tiles) : null,
      imageLoading ? ATK.StatusMessage({ tone: 'info', children: 'Loading image…' }) : null,
      imageError ? ATK.StatusMessage({ tone: 'error', label: 'Image', children: imageError }) : null,
      chosen ? h('figure', { className: 'pick-chosen' }, [
        h('img', { src: safeUrl(chosen.img.src), alt: chosen.block.title || 'Selected image', crossOrigin: 'anonymous' }),
        h('figcaption', null, creditBlock(chosen.block)),
      ]) : null,
      nav({ back: true, next: { label: 'Continue →', disabled: !chosen, onClick: advance } }),
    ].filter(Boolean);
  }

  /* ── Step 3: Base palette ─────────────────────────────────── */
  let resultsEl = null;          // the palette panel, redrawn without touching the settings controls
  let continueBtn = null;        // Continue on this step: enabled once there are colours
  let extractError = null;
  let extractTimer = null;
  let nameGen = 0;
  let fieldCount = 0;

  // Some embedded browsers refuse the clipboard API, so fall back to the old select-and-copy.
  function copyBySelection(text) {
    const box = h('textarea', { readonly: true, 'aria-hidden': 'true', style: { position: 'fixed', top: '0', left: '0', opacity: '0' } });
    box.value = text;
    const before = document.activeElement;
    document.body.append(box);
    box.select();
    let done = false;
    try { done = document.execCommand('copy'); } catch (err) { done = false; }
    box.remove();
    before?.focus?.();
    return done;
  }

  const copyHex = (text, message = `Copied ${text}`) => (navigator.clipboard?.writeText(text) || Promise.reject())
    .catch(() => (copyBySelection(text) ? undefined : Promise.reject()))
    .then(
      () => ATK.Toast.show({ message, variant: 'success', duration: 1500 }),
      () => ATK.Toast.show({ message: 'Couldn’t copy. Your browser may have blocked it.', variant: 'warning' }),
    );

  function runExtraction() {
    const img = S.image?.img;
    if (!img) return;
    extractError = null;
    try {
      const data = extractPalette(img, S.extract);
      const semantic = swatchProportions(extractSwatches(img), data);
      const extracted = data.map(d => ({ hex: rgbToHex(d.rgb), name: undefined, proportion: d.proportion, locked: false, source: 'extracted' }));
      S.palette = mergeLocked(S.palette, extracted);
      S.semantic = semantic.map(({ role, hex, proportion }) => ({ role, hex, name: undefined, proportion }));
    } catch (err) {
      console.error('arena-palette: extraction failed', err);
      S.palette = S.palette.filter(keepsColour); S.semantic = [];
      extractError = 'Couldn’t read the colours from that image. Its host may not allow it; try another image.';
    }
    renderResults();
    if (S.palette.length) loadNames();
  }

  // Names for the base and semantic colours in one request. Late answers for an old palette are dropped.
  async function loadNames() {
    const gen = ++nameGen;
    const all = [...S.palette, ...S.semantic];
    const names = await fetchColorNames([...new Set(all.map(c => c.hex))], S.extract.nameVocabulary);
    if (gen !== nameGen) return;
    all.forEach(c => { c.name = nameFor(names, c.hex); });
    if (S.step !== 3) renderResults();
    else if (!dragging) render();   // a redraw would drop the circle being dragged; releasing it redraws
  }

  // Settings that change the colours re-extract (sliders wait a moment); the vocabulary only renames.
  function settingChanged({ renames = false, debounce = false } = {}) {
    persist();
    clearTimeout(extractTimer);
    if (renames) {
      [...S.palette, ...S.semantic].forEach(c => { c.name = undefined; });
      renderResults();
      loadNames();
    } else if (debounce) extractTimer = setTimeout(runExtraction, 400);
    else runExtraction();
  }

  // The whole square is the colour, with its label on top in whichever of dark or light text reads better.
  function swatchCard(c, subtitle) {
    return h('button', {
      type: 'button',
      className: 'swatch-card',
      style: { background: c.hex, color: textColour(hexToRgb(c.hex)) },
      'aria-label': `Copy ${c.name ? c.name + ' ' : ''}${c.hex} to clipboard`,
      onclick: () => copyHex(c.hex),
    }, [
      h('span', { className: 'swatch-card__name' }, c.name === undefined ? h('span', { title: 'Looking up the colour name' }, '…') : c.name),
      h('span', { className: 'swatch-card__meta' }, subtitle),
    ]);
  }

  // One bar for either palette. `label(c)` names a colour in the tooltip and the screen-reader text.
  // Base colours get a 1% floor here; semantic proportions already carry a 5% floor from swatchProportions.
  function proportionBar(colours, label, floor) {
    const pct = (c) => Math.round(c.proportion * 100);
    const items = floor ? applyFloor(colours.map(c => ({ ...c })), floor) : colours;
    return h('div', { className: 'prop-bar', role: 'img', 'aria-label': `Share of the image each colour covers: ${colours.map(c => `${label(c)} ${pct(c)}%`).join(', ')}` },
      items.map(it => h('span', { style: { flex: String(it.proportion), background: it.hex }, title: `${label(it)} · ${pct(it)}%` })));
  }

  // The results panel's contents. Built straight into the panel when the step is drawn (it isn't on the
  // page yet then), and redrawn by renderResults() when the extraction or the names change.
  function resultsContent() {
    if (extractError) return [ATK.StatusMessage({ tone: 'error', label: 'Extraction', children: extractError })];
    if (!S.palette.length) return [ATK.StatusMessage({ tone: 'info', children: 'Extracting colours…' })];
    const semantic = S.semantic.length ? [
      h('h2', null, 'Semantic palette'),
      h('p', { className: 'muted' }, 'Six roles picked from the same image. Read-only here; you can include them when you export.'),
      proportionBar(S.semantic, c => `${c.role} ${c.hex}`),
      h('div', { className: 'swatch-grid' }, S.semantic.map(c => swatchCard(c, `${c.role} · ${c.hex}`))),
    ] : [];
    return [
      proportionBar(S.palette, c => c.hex, 0.01),
      h('div', { className: 'swatch-grid' }, S.palette.map(c => swatchCard(c, `${c.hex} · ${Math.round(c.proportion * 100)}%`))),
      ...semantic,
    ];
  }

  function renderResults() {
    if (!resultsEl || !resultsEl.isConnected) return;
    if (continueBtn) continueBtn.disabled = !S.palette.length;
    resultsEl.replaceChildren(...resultsContent());
  }

  function stepBase() {
    const e = S.extract;
    const chosen = S.image;
    resultsEl = h('div', { className: 'stack stack--loose', 'aria-live': 'polite' });

    const settings = h('details', { className: 'settings', open: settingsOpen || null, ontoggle: (ev) => { settingsOpen = ev.target.open; } }, [
      h('summary', null, 'Extraction settings'),
      h('div', { className: 'stack settings__body' }, [
        ATK.Slider({ label: 'Colours', min: 4, max: 12, step: 1, value: e.count, format: String, onInput: (v) => { e.count = v; settingChanged({ debounce: true }); } }),
        ATK.OptionList({ label: 'Quality', options: [{ value: 'hi', label: 'High (slow)' }, { value: 'med', label: 'Medium' }, { value: 'lo', label: 'Low (fast)' }], value: e.quality, onChange: (v) => { e.quality = v; settingChanged(); } }),
        ATK.OptionList({ label: 'Colour space', options: [{ value: 'oklch', label: 'OKLCH (perceptual)' }, { value: 'rgb', label: 'RGB' }], value: e.colorSpace, onChange: (v) => { e.colorSpace = v; settingChanged(); } }),
        ATK.Slider({ label: 'Minimum saturation', min: 0, max: 0.5, step: 0.05, value: e.minSaturation, format: (v) => v.toFixed(2), onInput: (v) => { e.minSaturation = v; settingChanged({ debounce: true }); } }),
        ATK.Checkbox({ label: 'Ignore white and near-white pixels', checked: e.ignoreWhite, onChange: (checked) => { e.ignoreWhite = checked; settingChanged(); } }),
        ATK.OptionList({ label: 'Colour name vocabulary', options: Object.entries(NAME_LISTS).map(([value, label]) => ({ value, label })), value: e.nameVocabulary, onChange: (v) => { e.nameVocabulary = v; settingChanged({ renames: true }); } }),
        h('div', { className: 'settings__action' }, ATK.Button({ variant: 'secondary', children: 'Extract again', onClick: () => settingChanged() })),
      ]),
    ]);

    const left = h('div', { className: 'stack stack--loose' }, [
      chosen?.img ? h('img', { className: 'base-image', src: safeUrl(chosen.img.src), alt: chosen.block.title || 'Selected image' }) : null,
      settings,
    ]);

    const navRow = nav({ back: true, next: { label: 'Continue →', disabled: !S.palette.length, onClick: advance } });
    continueBtn = navRow.lastElementChild;

    resultsEl.replaceChildren(...resultsContent());   // "Extracting colours…" until the first extraction lands
    if (S.palette.length) {
      if ([...S.palette, ...S.semantic].some(c => c.name === undefined)) loadNames();
    } else {
      extractTimer = setTimeout(runExtraction, 30);
    }

    return [
      h('h2', null, 'Base palette'),
      h('p', { className: 'muted' }, 'The colours taken from the image, with their names. Click a colour to copy its hex.'),
      h('div', { className: 'base-layout' }, [left, resultsEl]),
      navRow,
    ];
  }

  /* ── Step 5: Ramps ────────────────────────────────────────── */
  // One ramp of tints and shades per base colour, in OKLCH (ramps.js). The extracted colour keeps its own tone.
  let rampsEl = null;   // the ramps panel, redrawn without touching the controls

  const rampOpts = () => ({ tones: S.ramps.tones, lMax: S.ramps.lMax, lMin: S.ramps.lMin, hueRotate: S.ramps.hueRotate });

  function computeRamps() {
    S.ramps.result = S.palette.length ? rampsFor(S.palette, rampOpts()) : null;
  }

  function rampRow(c, ramp) {
    const total = ramp.steps.length;
    const strip = h('div', { className: 'ramp-strip' }, ramp.steps.map((hex, i) => {
      const isMarker = i === ramp.markerIndex;
      return h('button', {
        type: 'button',
        className: 'ramp-step' + (isMarker ? ' is-marker' : ''),
        style: { background: hex, color: textColour(hexToRgb(hex)) },
        title: `${hex} · tone ${i + 1} of ${total}`,
        'aria-label': `Copy ${hex}, tone ${i + 1} of ${total}${isMarker ? ', the extracted colour' : ''}`,
        onclick: () => copyHex(hex),
      });
    }));
    return h('div', { className: 'ramp-row' }, [
      h('div', { className: 'ramp-row__head' }, [
        h('span', { className: 'ramp-row__name' }, c.name || c.hex),
        h('span', { className: 'muted' }, `${c.hex} · tone ${ramp.markerIndex + 1} of ${total}`),
      ]),
      strip,
    ]);
  }

  // The ramps panel's contents. Built straight into the panel when the step is drawn (it isn't on the
  // page yet then), and redrawn by renderRamps() when a control changes.
  function rampsContent() {
    if (!S.palette.length) {
      return [ATK.StatusMessage({ tone: 'info', children: 'There is no base palette yet. Go back to Base palette first.' })];
    }
    computeRamps();
    return [
      h('p', { className: 'muted' }, 'Dot marks the colour taken from the image. Click any tone to copy its hex.'),
      h('div', { className: 'ramp-list' }, S.palette.map((c, i) => rampRow(c, S.ramps.result[i]))),
    ];
  }

  function renderRamps() {
    if (!rampsEl || !rampsEl.isConnected) return;
    rampsEl.replaceChildren(...rampsContent());
  }

  function stepRamps() {
    const r = S.ramps;
    rampsEl = h('div', { className: 'stack stack--loose', 'aria-live': 'polite' });

    const controls = h('details', { className: 'settings' }, [
      h('summary', null, 'Ramp settings'),
      h('div', { className: 'stack' }, [
        ATK.Slider({ label: 'Tones per colour', min: 3, max: 11, step: 1, value: r.tones, format: String, onInput: (v) => { r.tones = v; renderRamps(); } }),
        ATK.Slider({ label: 'Lightest tone', min: 0.6, max: 1, step: 0.01, value: r.lMax, format: (v) => v.toFixed(2), onInput: (v) => { r.lMax = v; renderRamps(); } }),
        ATK.Slider({ label: 'Darkest tone', min: 0, max: 0.5, step: 0.01, value: r.lMin, format: (v) => v.toFixed(2), onInput: (v) => { r.lMin = v; renderRamps(); } }),
        ATK.Slider({ label: 'Hue rotation', min: -30, max: 30, step: 1, value: r.hueRotate, format: (v) => `${v > 0 ? '+' : ''}${v}°`, onInput: (v) => { r.hueRotate = v; renderRamps(); } }),
      ]),
    ]);

    rampsEl.replaceChildren(...rampsContent());
    return [
      h('h2', null, 'Ramps'),
      h('p', { className: 'muted' }, 'Optional. Each base colour gets a ramp from light to dark, with its hue kept and its own tone left exactly as extracted.'),
      controls,
      rampsEl,
      nav({ back: true, next: { label: 'Continue →', onClick: advance } }),
    ];
  }

  /* ── Step 4: Edit ─────────────────────────────────────────── */
  // Changes the base palette only; the rules are in edit.js. `focus` names the button to return to,
  // because render() rebuilds the pane.
  function changePalette(next, focus) {
    if (next === S.palette) return;
    S.palette = next;
    render();
    els.pane.querySelector(`[data-focus="${focus}"]:not([disabled])`)?.focus();
    if (S.palette.some(c => c.name === undefined)) loadNames();
  }

  // The chosen image's pixels, scaled down: plenty for picking colours, and quick to search.
  const SAMPLE_SIZE = 500;
  const pixelCache = new WeakMap();
  let dragging = false;

  function imagePixels(img) {
    if (!pixelCache.has(img)) {
      const scale = Math.min(1, SAMPLE_SIZE / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * scale));
      c.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, c.width, c.height);
      pixelCache.set(img, ctx.getImageData(0, 0, c.width, c.height));
    }
    return pixelCache.get(img);
  }

  // A circle keeps its place on the colour's entry, so it survives redraws and, when locked, re-extraction.
  function placePoints(pixels) {
    const taken = S.palette.filter(c => c.point).map(c => c.point);
    S.palette.forEach(c => {
      if (c.point) return;
      c.point = nearestPoint(pixels, c.hex, taken);
      taken.push(c.point);
    });
  }

  function pickColour(i, point, hex, focus) {
    const next = editColour(S.palette, i, hex).map((c, j) => (j === i ? { ...c, point } : c));
    changePalette(next, focus);
  }

  // Drag (mouse or touch) or use the arrow keys; the row below follows along, and letting go saves it.
  function sampleDot(c, i, pixels, stage, list) {
    const dot = h('button', {
      type: 'button',
      className: 'sample-dot' + (i === S.editSelected ? ' is-selected' : ''),
      'aria-label': `Circle for colour ${i + 1}, ${c.name ? c.name + ' ' : ''}${c.hex}. ${c.locked ? 'Locked.' : 'Drag, or use the arrow keys.'}`,
      disabled: c.locked || null,
      style: { left: `${c.point.x * 100}%`, top: `${c.point.y * 100}%`, background: c.hex },
    });
    dot.dataset.focus = `dot-${i}`;
    dot.addEventListener('focus', () => selectColour(i));
    // No listeners at all: a disabled button still receives pointer events.
    if (c.locked) return dot;
    let point = c.point, hex = c.hex, moved = false;

    const moveTo = (to) => {
      point = clampPoint(to);
      hex = sampleAt(pixels, point) || hex;
      moved = true;
      dot.style.left = `${point.x * 100}%`;
      dot.style.top = `${point.y * 100}%`;
      dot.style.background = hex;
      const row = list.children[i];
      row.querySelector('.edit-row__chip').style.background = hex;
      row.querySelector('.edit-row__text .muted').textContent = hex;
    };
    const release = () => {
      if (!dragging) return;
      dragging = false;
      if (moved) pickColour(i, point, hex, `dot-${i}`);
      else render();
    };

    dot.addEventListener('pointerdown', (e) => {
      dragging = true; moved = false;
      selectColour(i);
      dot.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    dot.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const box = stage.getBoundingClientRect();
      moveTo({ x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height });
    });
    dot.addEventListener('pointerup', release);
    dot.addEventListener('pointercancel', release);

    const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    dot.addEventListener('keydown', (e) => {
      const arrow = ARROWS[e.key];
      if (!arrow) return;
      e.preventDefault();
      const step = e.shiftKey ? 0.05 : 0.01;
      dragging = true;
      moveTo({ x: point.x + arrow[0] * step, y: point.y + arrow[1] * step });
    });
    dot.addEventListener('keyup', (e) => { if (ARROWS[e.key]) release(); });
    return dot;
  }

  function sampleStage(pixels, list) {
    const img = S.image.img;
    const stage = h('div', { className: 'sample-stage' });
    stage.append(h('img', { src: img.src, alt: 'The chosen image, with a circle for each colour', width: img.naturalWidth, height: img.naturalHeight, draggable: 'false' }),
      ...S.palette.map((c, i) => sampleDot(c, i, pixels, stage, list)));
    return stage;
  }

  // A new colour starts from the middle of the image, ready to drag.
  function addFromImage(pixels) {
    const point = { x: 0.5, y: 0.5 };
    const next = addColour(S.palette, sampleAt(pixels, point) || undefined);
    if (next === S.palette) return;
    next[next.length - 1].point = point;
    changePalette(next, `dot-${next.length - 1}`);
  }

  function resetPalette() {
    S.palette = [];          // nothing left to keep, so extraction starts clean
    runExtraction();
    render();
    els.pane.querySelector('[data-focus="reset"]')?.focus();
  }

  function editButton(label, ariaLabel, focus, onClick, disabled = false) {
    const button = ATK.Button({ variant: 'ghost', size: 'sm', children: label, disabled, onClick });
    button.setAttribute('aria-label', ariaLabel);
    button.dataset.focus = focus;
    if (typeof label !== 'string') button.title = ariaLabel;   // icon buttons get a tooltip
    return button;
  }

  // Padlocks, drawn here because the design system has no icons. The shackle lifts when unlocked.
  function lockIcon(locked) {
    const icon = h('span', { className: 'lock-icon', 'aria-hidden': 'true' });
    icon.innerHTML = `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="7" width="10" height="7.5" rx="1" fill="${locked ? 'currentColor' : 'none'}"/><path d="${locked ? 'M5 7V5a3 3 0 0 1 6 0v2' : 'M5 7V4a3 3 0 0 1 6 0'}"/></svg>`;
    return icon;
  }

  // Six-dot handle: drag a row (mouse or touch), or focus the handle and use the up and down arrows.
  function gripHandle(title, i) {
    const grip = h('button', { type: 'button', className: 'grip', 'aria-label': `Reorder ${title}. Drag, or use the up and down arrow keys.`, title: 'Drag to reorder' });
    grip.innerHTML = '<svg viewBox="0 0 10 16" width="10" height="16" fill="currentColor" aria-hidden="true"><circle cx="2" cy="3" r="1.5"/><circle cx="8" cy="3" r="1.5"/><circle cx="2" cy="8" r="1.5"/><circle cx="8" cy="8" r="1.5"/><circle cx="2" cy="13" r="1.5"/><circle cx="8" cy="13" r="1.5"/></svg>';
    grip.dataset.focus = `grip-${i}`;

    grip.addEventListener('keydown', (e) => {
      const delta = { ArrowUp: -1, ArrowDown: 1 }[e.key];
      if (!delta) return;
      e.preventDefault();
      changePalette(moveColour(S.palette, i, i + delta), `grip-${i + delta}`);
    });

    grip.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      const row = grip.closest('li');
      const list = row.parentNode;
      dragging = true;
      row.classList.add('is-dragging');
      // The row stays put; a line shows where it will land. `to` is its new place among the others.
      const others = [...list.children].filter(li => li !== row);
      const unmark = () => others.forEach(li => li.classList.remove('is-drop-before', 'is-drop-after'));
      let to = i;
      const move = (ev) => {
        to = others.filter(li => { const box = li.getBoundingClientRect(); return ev.clientY > box.top + box.height / 2; }).length;
        unmark();
        if (to === i) return;   // dropping here changes nothing, so no line
        if (others[to]) others[to].classList.add('is-drop-before');
        else others[others.length - 1].classList.add('is-drop-after');
      };
      const end = (ev) => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', end);
        window.removeEventListener('pointercancel', end);
        dragging = false;
        unmark();
        if (ev.type === 'pointerup' && to !== i) changePalette(moveColour(S.palette, i, to), `grip-${to}`);
        else render();
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', end);
      window.addEventListener('pointercancel', end);
    });
    return grip;
  }

  // The row you are on (clicked, focused or dragged) gets a stronger ring round its circle.
  function selectColour(i) {
    S.editSelected = i;
    els.pane.querySelectorAll('.sample-dot').forEach((dot, j) => dot.classList.toggle('is-selected', j === i));
    els.pane.querySelectorAll('.edit-row').forEach((row, j) => row.classList.toggle('is-selected', j === i));
  }

  function editRow(c, i) {
    const title = c.name ? `${c.name} ${c.hex}` : c.hex;
    const last = S.palette.length - 1;
    return h('li', { className: 'edit-row' + (i === S.editSelected ? ' is-selected' : ''), onclick: () => selectColour(i), onfocusin: () => selectColour(i) }, [
      gripHandle(title, i),
      h('span', { className: 'edit-row__chip', style: { background: c.hex }, 'aria-hidden': 'true' }),
      h('span', { className: 'edit-row__text' }, [
        h('span', { className: 'swatch-card__name' }, c.name || (c.name === undefined ? '…' : '')),
        h('span', { className: 'muted' }, [c.hex, c.source === 'extracted' ? null : c.source, c.locked ? 'locked' : null].filter(Boolean).join(' · ')),
      ]),
      h('span', { className: 'edit-row__actions' }, [
        editButton(lockIcon(c.locked), `${c.locked ? 'Unlock' : 'Lock'} ${title}`, `lock-${i}`, () => changePalette(toggleColourLock(S.palette, i), `lock-${i}`)),
        editButton(lineIcon('remove'), `Remove ${title}`, `remove-${i}`, () => changePalette(removeColour(S.palette, i), `remove-${Math.min(i, last - 1)}`), c.locked || S.palette.length <= EDIT_MIN_COLOURS),
      ]),
    ]);
  }

  function stepEdit() {
    if (!S.image?.img) {
      return [h('h2', null, 'Edit'), ATK.StatusMessage({ tone: 'info', children: 'Extract a palette first.' }), nav({ back: true })];
    }
    const full = S.palette.length >= EDIT_MAX_COLOURS;
    const pixels = imagePixels(S.image.img);
    placePoints(pixels);
    const list = h('ul', { className: 'edit-list' }, S.palette.map(editRow));
    return [
      h('h2', null, 'Edit'),
      h('p', { className: 'muted' }, 'Optional. Drag a circle to pick a different colour, or drag a row’s dots to reorder. Lock a colour to stop it changing. Colours you lock, change or add stay when you extract again.'),
      h('div', { className: 'edit-layout' }, [
        sampleStage(pixels, list),
        h('div', { className: 'stack' }, [
          list,
          h('div', { className: 'export-buttons' }, [
            editButton(full ? `Add colour (${EDIT_MAX_COLOURS} is the most)` : 'Add colour', 'Add a colour', 'add', () => addFromImage(pixels), full),
            editButton('Reset to extracted', 'Reset to the extracted colours, discarding edits', 'reset', resetPalette),
          ]),
        ]),
      ]),
      nav({ back: true, next: { label: 'Continue →', disabled: !S.palette.length, onClick: advance } }),
    ];
  }

  /* ── Step 6: Export ───────────────────────────────────────── */
  // Text, swatch-file and PNG exports. "Base colours and ramps" adds the OKLCH ramps from step 5 (when they are on).
  const exportRamps = () => (S.export.ramps ? rampsFor(S.palette, rampOpts()) : null);
  const exportSemantic = () => (S.export.semantic ? S.semantic : []);
  const exportCtx = () => buildExportContext({ image: S.image.block, palette: S.palette, semantic: exportSemantic(), ramps: exportRamps(), base: S.export.base });
  // The theme's page colour sits behind the PNG unless Background is unticked.
  const pageColour = () => getComputedStyle(document.documentElement).getPropertyValue('--surface-page').trim();
  const pngState = () => ({ image: S.image.block, imageEl: S.image.img, palette: S.palette, semantic: exportSemantic(), ramps: exportRamps(), base: S.export.base, background: S.export.background ? pageColour() : null });
  const nothingChosen = () => !S.export.base && !exportSemantic().length && !exportRamps();

  async function runExport(label, fn) {
    if (nothingChosen()) return ATK.Toast.show({ message: 'Tick at least one set of colours to include.', variant: 'warning' });
    try {
      await fn();
    } catch (err) {
      console.error(`arena-palette: ${label} export failed`, err);
      ATK.Toast.show({ message: `Couldn’t make the ${label} file. ${err.message || ''}`.trim(), variant: 'error', duration: 8000 });
    }
  }

  /* Add to are.na */
  async function reviewPost() {
    const parsed = parseSourceInput(post.input);
    post.error = null;
    if (parsed.kind !== 'channel') { post.error = 'Paste a channel link or slug.'; return render(); }
    if (nothingChosen()) { post.error = 'Tick at least one set of colours to include.'; return render(); }
    try {
      if (await auth.ensureWrite() === false) {
        post.error = 'This token can’t write. Sign in, or connect a token with the write scope ticked.';
        return render();
      }
      const ch = await client.getChannel(parsed.slug);
      post.channel = { id: ch.id, title: ch.title || parsed.slug };
      post.stage = 'review';
    } catch (err) {
      post.error = err.status === 404 ? 'Couldn’t find that channel.' : `Couldn’t check that channel. ${err.message}`;
    }
    render();
  }

  const postFields = () => ({ image: S.image.block, palette: S.palette, link: `${ARENA_APP.liveUrl}?source=${S.image.block.id}` });

  async function addToArena() {
    post.stage = 'posting';
    render();
    try {
      const canvas = document.createElement('canvas');
      await renderPng(canvas, S.export.png, pngState());
      const blob = await new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('no picture'))), 'image/png'));
      const block = await postPalette({
        client, fetchImpl: (...args) => fetch(...args), blob, channel: post.channel.id, fields: postFields(),
        filename: `${exportSlug(S.image.block)}-${pngStyle(S.export.png).suffix}.png`,
      });
      post.url = `https://www.are.na/block/${block.id}`;
      post.stage = 'done';
    } catch (err) {
      console.error('arena-palette: adding to are.na failed', err);
      post.error = err instanceof PalettePostError ? err.message : 'Something went wrong. Nothing was added.';
      post.stage = 'review';
    }
    render();
  }

  // Your channels, fetched the first time they are needed.
  function myChannels() {
    post.channels ||= client.getUserContents(auth.getUser().id, { type: 'Channel' })
      .then(list => list.filter(c => c && c.state !== 'deleted'))
      .catch((err) => { post.channels = null; throw err; });
    return post.channels;
  }

  // A box that lists your channels as you type, and still takes anything pasted in.
  function yourChannelFinder({ label, placeholder, value, onText, onPick, onSubmit }) {
    const finder = createChannelFinder({
      label, placeholder, onPick, onSubmit, showAllOnOpen: true,
      onRefresh: () => { post.channels = null; return myChannels(); },
    });
    finder.setValue(value);
    finder.input.addEventListener('input', () => onText(finder.input.value));
    myChannels().then(list => finder.setChannels(list))
      .catch(() => ATK.Toast.show({ message: 'Couldn’t list your channels. Paste a link instead.', variant: 'warning', duration: 6000 }));
    return finder;
  }

  // Add to are.na: pick one of yours from the list, or paste any channel you can add to.
  const channelChooser = () => yourChannelFinder({
    label: 'Channel to add to',
    value: post.input,
    onText: (text) => { post.input = text; },
    onPick: (c) => { post.input = c.slug; reviewPost(); },
    onSubmit: (text) => { post.input = text; reviewPost(); },
  }).element;

  // What will be added: the picture on the left, its title and description on the right.
  function postPreview(fields) {
    const canvas = h('canvas', { className: 'post-preview__image', role: 'img', 'aria-label': 'The picture that will be added' });
    renderPng(canvas, S.export.png, pngState()).catch(err => console.error('arena-palette: preview failed', err));
    const image = fields.image;
    return ATK.Card({ children: h('div', { className: 'post-preview__columns' }, [
      canvas,
      h('div', null, [
        h('h4', null, paletteTitle(image)),
        h('p', null, ['Colours from ', extLink(image.blockUrl, image.title || `block ${image.id}`)]),
        h('p', null, fields.palette.flatMap(c => [h('code', null, c.hex), c.name ? ` ${c.name}` : '', h('br')])),
      ]),
    ]) });
  }

  function addToArenaPanel() {
    const heading = h('h3', null, 'Add to are.na');
    const error = post.error ? ATK.StatusMessage({ tone: 'error', children: post.error }) : null;
    const wrap = (...kids) => h('div', { className: 'export-group' }, [heading, ...kids.filter(Boolean)]);
    if (!auth.getUser()) {
      return wrap(h('p', { className: 'muted' }, 'Sign in to add this picture to one of your channels.'), signInControls(),
        isOAuthPage(ARENA_APP, location) ? null : h('div', null, ATK.Button({ variant: 'secondary', children: 'Connect a token', onClick: openConnect })));
    }
    if (post.stage === 'posting') return wrap(ATK.StatusMessage({ tone: 'info', children: 'Adding to are.na…' }));
    if (post.stage === 'done') {
      return wrap(ATK.StatusMessage({ tone: 'success', children: `Added to ${post.channel.title}.` }),
        h('p', null, extLink(post.url, 'See your block on are.na')),
        h('div', null, ATK.Button({ variant: 'ghost', children: 'Add another', onClick: () => { post.stage = 'form'; render(); } })));
    }
    if (post.stage === 'review') {
      const fields = postFields();
      return wrap(
        h('p', { className: 'muted' }, 'Nothing is added until you press Add.'),
        h('p', null, ['Channel: ', h('strong', null, post.channel.title)]),
        h('div', { className: 'post-preview' }, postPreview(fields)),
        h('p', { className: 'muted' }, 'Anyone who can see the channel will see it.'),
        error,
        h('div', { className: 'export-buttons' }, [
          ATK.Button({ variant: 'ghost', children: '← Change', onClick: () => { post.stage = 'form'; post.error = null; render(); } }),
          ATK.Button({ variant: 'primary', children: 'Add', onClick: addToArena }),
        ]));
    }
    return wrap(channelChooser(), error, h('div', null, ATK.Button({ variant: 'secondary', children: 'Review →', onClick: reviewPost })));
  }

  // Small line icons, drawn here because the design system has none.
  const ICON_PATHS = {
    remove:   'M4 4l8 8M12 4l-8 8',
    download: 'M8 2v8M4.5 7 8 10.5 11.5 7M3 13.5h10',
    copy:     'M5.5 5.5h8v8h-8zM10.5 5.5v-3h-8v8h3',
  };
  function lineIcon(name) {
    const icon = h('span', { className: 'line-icon', 'aria-hidden': 'true' });
    icon.innerHTML = `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5"><path d="${ICON_PATHS[name]}"/></svg>`;
    return icon;
  }

  // A column of downloads: a heading, a note, then text links each with an icon.
  function downloadColumn(title, note, items) {
    return h('div', { className: 'download-column' }, [
      h('h4', null, title),
      note ? h('p', { className: 'muted' }, note) : null,
      h('ul', null, items.map(([label, fn, icon = 'download']) =>
        h('li', null, h('button', { type: 'button', className: 'download-link', onclick: () => runExport(label, fn) }, [label, lineIcon(icon)])))),
    ]);
  }

  // Drawn off screen, then copied across, so a slow earlier draw can't overwrite a newer choice.
  let pngDraw = 0;
  async function drawPngPreview(target) {
    const draw = ++pngDraw;
    const style = pngStyle(S.export.png);
    const c = document.createElement('canvas');
    try {
      if (!await renderPng(c, style.value, pngState()) || draw !== pngDraw) return;
      target.width = c.width; target.height = c.height;
      target.getContext('2d').drawImage(c, 0, 0);
      target.setAttribute('aria-label', `Preview of the ${style.label} PNG`);
    } catch (err) {
      console.error('arena-palette: PNG preview failed', err);
      ATK.Toast.show({ message: 'Couldn’t draw the PNG preview.', variant: 'error', duration: 8000 });
    }
  }

  // Every hex that the ticked sets contain, in the order the files list them.
  function chosenHexes() {
    const ramps = exportRamps();
    return [
      ...(S.export.base ? S.palette.map(c => c.hex) : []),
      ...exportSemantic().map(c => c.hex),
      ...(ramps ? ramps.flatMap(r => r.steps) : []),
    ];
  }

  // Preview on the left; what goes into it on the right.
  function exportPreview() {
    const preview = h('canvas', { className: 'png-preview', role: 'img' });
    const draw = () => drawPngPreview(preview);
    const tick = (label, key, description, after) => ATK.Checkbox({
      label, description, checked: S.export[key],
      onChange: (checked) => { S.export[key] = checked; after?.(checked); draw(); },
    });
    const node = h('div', { className: 'export-layout' }, [
      preview,
      h('div', { className: 'stack stack--loose' }, [
        ATK.OptionList({ label: 'PNG style', options: PNG_STYLES, value: S.export.png, onChange: (v) => { S.export.png = v; draw(); } }),
        h('div', { className: 'stack' }, [
          h('p', { className: 'muted' }, 'Include, in the picture and in every download:'),
          tick('Base colours', 'base'),
          tick('Semantic palette', 'semantic'),
          // Ticking this also switches ramps on, so there is no need to go back to step 5.
          tick('Ramps (tints and shades)', 'ramps'),
          tick('Background', 'background', 'Picture only, in your theme’s page colour.'),
        ]),
        h('div', null, ATK.Button({ variant: 'primary', children: 'Download PNG', onClick: () => runExport('PNG', () => exportPng(S.export.png, pngState())) })),
      ]),
    ]);
    draw();
    return { node, draw };
  }

  let themeWatcher = null;

  function stepExport() {
    const hasPalette = S.palette.length > 0 && S.image;
    if (!hasPalette) {
      return [h('h2', null, 'Export'), ATK.StatusMessage({ tone: 'info', children: 'Extract a palette first.' }), nav({ back: true })];
    }
    const preview = exportPreview();
    themeWatcher?.disconnect();
    themeWatcher = new MutationObserver(() => preview.draw());
    themeWatcher.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    const shareLink = `${location.origin}${location.pathname}?source=${encodeURIComponent(S.image.block.id)}`;
    return [
      h('h2', null, 'Export'),
      h('p', { className: 'muted' }, 'Download the palette in the format you need. Files are named after the channel and block.'),
      preview.node,
      h('p', { className: 'from-image' }, [
        h('span', null, 'From image'),
        extLink(S.image.block.blockUrl, `are.na/block/${S.image.block.id} ↗`, `View this image on are.na (opens in new tab)`),
        h('button', { type: 'button', className: 'icon-button', title: 'Copy a link to this palette’s image', 'aria-label': 'Copy a link to this palette’s image', onclick: () => copyHex(shareLink, 'Link copied') }, lineIcon('copy')),
      ]),
      addToArenaPanel(),
      h('div', { className: 'export-group' }, [
        h('h3', null, 'Search with these colours'),
        h('p', { className: 'muted' }, 'Find images in similar colours, using up to five of the base colours. Links open in a new tab.'),
        h('div', { className: 'export-buttons' }, buildSearchLinks(S.palette).map(({ label, url }) =>
          extLink(url, `${label} ↗`, `Search ${label} with these colours (opens in new tab)`))),
      ]),
      h('div', { className: 'export-group' }, [
        h('h3', null, 'Download'),
        h('div', { className: 'download-columns' }, [
          downloadColumn('Image', 'In the PNG style chosen above.', [
            ['PNG', () => exportPng(S.export.png, pngState())],
            ['SVG', () => exportSvg(S.export.png, pngState())],
          ]),
          downloadColumn('Text', null, [
            ['Hex', () => exportHex(exportCtx())],
            ['RGB', () => exportRgb(exportCtx())],
            ['HSL', () => exportHsl(exportCtx())],
            ['CSS variables', () => exportCss(exportCtx())],
            ['Copy all hex', () => { const all = chosenHexes(); copyHex(all.join('\n'), `Copied ${all.length} hex values`); }, 'copy'],
          ]),
          downloadColumn('Palette files', 'For design and drawing apps.', [
            ['Adobe .ase', () => exportAse(exportCtx())],
            ['GIMP .gpl', () => exportGpl(exportCtx())],
            ['Procreate .palette', () => {
              const ctx = exportCtx();
              exportProcreatePalette(ctx);
              const left = countProcreateSwatches(ctx) - PROCREATE_SLOTS;
              if (left > 0) ATK.Toast.show({ message: `Procreate holds ${PROCREATE_SLOTS} colours, so the last ${left} were left out.`, variant: 'notification', duration: 8000 });
            }],
            ['Simple Colour Palette (JSON)', () => exportScp(exportCtx())],
          ]),
        ]),
      ]),
      nav({ back: true }),
    ];
  }

  function render() {
    // Redraws can arrive on their own (colour names), so put keyboard focus back where it was.
    const focused = els.pane.contains(document.activeElement) ? document.activeElement.dataset.focus : null;
    renderRail();
    els.pane.replaceChildren(...(S.step === 0 ? stepSource() : S.step === 1 ? stepPick() : S.step === 2 ? stepBase() : S.step === 3 ? stepEdit() : S.step === 4 ? stepRamps() : stepExport()));
    if (focused) els.pane.querySelector(`[data-focus="${focused}"]:not([disabled])`)?.focus({ preventScroll: true });
  }

  /* ── Header ───────────────────────────────────────────────── */
  function mountHeader() {
    const crumbs = h('nav', { className: 'crumbs', 'aria-label': 'Breadcrumb' },
      h('ol', null, [
        h('li', null, ATK.Link({ variant: 'muted', href: 'index.html', children: 'Are.na Tools' })),
        h('li', { 'aria-current': 'page' }, 'Are.na Palette'),
      ]));
    // Neutral is palette-only for now, so it is passed in rather than added to ThemeChooser's defaults (plan §5).
    els.header.append(crumbs, h('div', { className: 'palette-header__end' }, [account, ATK.ThemeChooser({
      storageKey: STORE_V2_THEME_KEY,
      themes: [
        { id: 'light', label: 'Light' },
        { id: 'dusk', label: 'Dusk' },
        { id: 'dark', label: 'Dark' },
        { id: 'dawn', label: 'Dawn' },
        { id: 'neutral', label: 'Neutral' },
      ],
    })]));
  }

  /* ── Start ────────────────────────────────────────────────── */
  // Saved sources, token and settings; the first run after v1 also brings v1's saved values across.
  const saved = loadPaletteStorage(localStorage);
  S.sources = saved.state.sources.map(input => emptySource(input));
  S.token = saved.state.token;
  S.rememberToken = saved.state.rememberToken;
  Object.assign(S.extract, saved.settings.extract);
  // Neutral is the default theme here. The first time, seed this tool's own theme key (v1's choice if there was one),
  // so the shared toolkit theme setting is left alone.
  try { if (localStorage.getItem(STORE_V2_THEME_KEY) == null) localStorage.setItem(STORE_V2_THEME_KEY, saved.theme || 'neutral'); } catch (e) {}

  mountHeader();

  // Connect with what is already saved. A token saved before sign-in existed moves across once.
  async function start() {
    const callback = parseOAuthCallback(location.search);
    const linked = new URLSearchParams(location.search).get('source')?.trim();
    render();
    if (callback.kind !== 'none') return finishSignIn(callback);
    let user = await auth.restore();
    if (!user && S.token) user = await auth.connect(S.token);
    if (user) { S.token = ''; persist(); }
    // ?source= takes anything a Source box does. A block goes straight to its palette, a channel to Pick image.
    if (linked) {
      keptSources = saved.state.sources;
      S.sources = [emptySource(linked)];
      await fetchSources();
      if (S.step === 0 && hasResolved()) continueFromSource();
    }
  }
  start();
})();
