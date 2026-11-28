// app.js: the arena-midwintering wizard. Phase 1: Source and Pick image are built; Glimmers and Wish and post are placeholders.
// Plain DOM, built from ArenaToolkit components. No framework.
(function () {
  const ATK = window.ArenaToolkit;
  const h = (tag, attrs, kids) => ATK._el(tag, attrs, kids);

  const STEPS = [
    { id: 'source',   label: 'Source',        description: 'Choose an image block, or a channel to draw one from.' },
    { id: 'pick',     label: 'Pick image',    description: 'Choose the image to take colours from.' },
    { id: 'glimmers', label: 'Glimmers',      description: 'Watch the colours fall.' },
    { id: 'wish',     label: 'Wish and post', description: 'Add a hope for the year, and post it if you like.' },
  ];
  const GRID_SIZE = 12;
  const IMAGE_ERROR = 'Couldn’t read that image. The host may not allow it to be read for colour; try another.';

  // All state lives in S, so the stepper can move backwards without losing work.
  const S = {
    input:       '',
    source:      null,    // { kind: 'block'|'channel', id, slug?, meta } once fetched
    sourceError: null,
    grid:        [],      // [{ block, busy }] × up to 12 (block is the shape from imageFromBlock)
    image:       null,    // { index, block, img } once chosen (img is the loaded element)
    colours:     [],      // [{ hex, proportion, role? }] ≤ 16, taken from the chosen image
    seed:        Math.floor(Math.random() * 1e9),
    step:        0,
    furthest:    0,
  };

  const els = {
    header: document.getElementById('header'),
    rail:   document.getElementById('step-rail'),
    pane:   document.getElementById('step-pane'),
  };

  // One throttled are.na client for every read (150 ms apart; backs off on 429).
  const throttle = createThrottle({
    onWait: (seconds) => ATK.Toast.show({ message: `are.na asked us to slow down. Waiting ${seconds}s, then carrying on.`, variant: 'notification', duration: seconds * 1000 }),
  });
  const client = createArenaClient({ throttle });
  const imageCache = createImageCache(loadImageElement);

  let fetching = false;                          // Source: a fetch is in flight
  let gridLoading = false, gridError = null, gridGen = 0;   // Pick: loading the grid (gen drops stale results)
  let imageStatus = null, imageError = null;     // Pick: 'Loading image…' / 'Taking colours…', or why that failed
  let refreshingAll = false;
  let autoForward = false;                       // a lone block source skips straight past Pick

  /* ── Navigation ───────────────────────────────────────────── */
  const canEnter = (i) => i <= S.furthest;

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

  function nav({ back = true, next = null } = {}) {
    const row = h('div', { className: 'step-nav' });
    row.append(
      back ? ATK.Button({ variant: 'ghost', children: '← Back', onClick: () => go(S.step - 1) }) : h('span'),
      next ? ATK.Button({ variant: 'primary', children: next.label, disabled: next.disabled, onClick: next.onClick }) : h('span'),
    );
    return row;
  }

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

  /* ── Step 1: Source ───────────────────────────────────────── */
  function describeSource(src) {
    if (src.kind === 'block') return `Block ${src.id}: ${src.meta.title || 'Untitled'}`;
    const n = src.meta.counts?.contents;
    return `${src.meta.title || src.slug}${n != null ? `: ${n} block${n === 1 ? '' : 's'}` : ''}`;
  }

  // New source means a new grid, and anything built from the old one is stale.
  function clearFromSource() {
    gridGen++;
    Object.assign(S, { source: null, sourceError: null, grid: [], image: null, colours: [], furthest: 0 });
    gridLoading = false; gridError = null; imageStatus = null; imageError = null; refreshingAll = false;
  }

  async function fetchSource() {
    const parsed = parseSourceInput(S.input);
    clearFromSource();
    if (parsed.kind === 'empty') { S.sourceError = 'Add an image block or a channel to begin.'; return render(); }
    if (parsed.kind === 'invalid') { S.sourceError = 'That isn’t a block link, block number, channel slug or channel link.'; return render(); }
    fetching = true;
    render();
    try {
      if (parsed.kind === 'block') {
        const meta = await fetchBlock(client, parsed.id);
        S.source = { kind: 'block', id: parsed.id, meta };
      } else {
        const meta = await fetchChannelMeta(client, parsed.slug);
        S.source = { kind: 'channel', id: meta.id, slug: parsed.slug, meta };
      }
    } catch (err) {
      S.sourceError = err.message;
    }
    fetching = false;
    render();
  }

  // A single block needs no choosing, so Pick is passed straight through once the image has loaded.
  function continueFromSource() {
    autoForward = S.source?.kind === 'block';
    advance();
  }

  function stepSource() {
    const input = ATK.Input({
      value: S.input,
      placeholder: 'Block link or number, channel slug or channel link',
      onInput: (e) => {
        S.input = e.target.value;
        // Editing the box means what was fetched no longer matches it.
        if (S.source || S.sourceError) { clearFromSource(); refreshAction(); }
      },
    });
    input.setAttribute('aria-label', 'Image block or channel');
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('spellcheck', 'false');
    // Tidy a pasted channel link down to its slug.
    input.addEventListener('blur', () => {
      const parsed = parseSourceInput(input.value);
      if (parsed.kind === 'channel' && parsed.slug !== input.value.trim()) { input.value = parsed.slug; S.input = parsed.slug; }
    });

    // One button: Fetch until something has been fetched, then Continue. It sits on its own line, right aligned.
    const messages = h('div', { className: 'stack' });
    const action = h('div', { className: 'source-action' });
    function act() {
      if (fetching) return;
      if (S.source) return continueFromSource();
      S.input = input.value;
      fetchSource();
    }
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') act(); });
    function refreshAction() {
      action.replaceChildren(ATK.Button({
        variant: 'primary',
        children: fetching ? 'Fetching…' : S.source ? 'Continue →' : 'Fetch',
        disabled: fetching,
        onClick: act,
      }));
      messages.replaceChildren(...[
        S.sourceError ? ATK.StatusMessage({ tone: 'error', label: 'Couldn’t read that', children: S.sourceError }) : null,
        S.source ? ATK.StatusMessage({ tone: 'success', children: describeSource(S.source) }) : null,
      ].filter(Boolean));
    }
    refreshAction();

    return [
      h('h2', null, 'Source'),
      h('p', { className: 'muted' }, 'Paste an are.na image block, or a channel to draw an image from. Private channels need you to connect first (top right).'),
      h('div', { className: 'source-row' }, [input]),
      messages,
      action,
    ];
  }

  /* ── Step 2: Pick image ───────────────────────────────────── */
  async function loadGrid() {
    const gen = ++gridGen;
    gridLoading = true; gridError = null;
    S.grid = [];
    const src = S.source;
    try {
      const blocks = src.kind === 'block'
        ? [imageFromBlock(src.meta, '')]
        : await fetchChannelImages(client, src.slug, GRID_SIZE, { meta: src.meta });
      if (gen !== gridGen) return;
      S.grid = blocks.map(block => ({ block, busy: false }));
    } catch (err) {
      if (gen !== gridGen) return;
      gridError = err.message;
    }
    gridLoading = false;
    if (S.step === 1) render();
    if (autoForward && S.grid.length === 1) selectImage(0);
  }

  const nextFrame = () => new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));

  async function selectImage(i) {
    const entry = S.grid[i];
    if (!entry) return;
    const chosen = { index: i, block: entry.block, img: null };
    S.image = chosen;
    S.colours = [];
    S.furthest = Math.min(S.furthest, 1);
    imageStatus = 'Loading image…'; imageError = null;
    if (S.step === 1) render();
    try {
      const img = await imageCache.get(entry.block.original);
      if (S.image !== chosen) return;   // another image was chosen meanwhile
      imageStatus = 'Taking colours…';
      if (S.step === 1) render();
      await nextFrame();                // let the message show before the (synchronous) extraction
      if (S.image !== chosen) return;
      const colours = extractColours(img);
      if (!colours.length) throw new Error('no colours found');
      chosen.img = img;
      S.colours = colours;
      imageStatus = null;
      if (autoForward) {
        autoForward = false;
        S.furthest = Math.max(S.furthest, 2);
        return go(2);
      }
    } catch (err) {
      console.error('arena-midwintering: image failed', err);
      if (S.image !== chosen) return;
      S.image = null;
      imageStatus = null;
      imageError = IMAGE_ERROR;
      autoForward = false;
    }
    if (S.step === 1) render();
  }

  // Swapping the chosen image's slot means nothing is chosen any more.
  function dropSelectionIf(entry) {
    if (!S.image || S.grid[S.image.index] !== entry) return;
    S.image = null; S.colours = []; imageStatus = null; imageError = null;
    S.furthest = Math.min(S.furthest, 1);
  }

  async function refreshSlot(i) {
    const entry = S.grid[i];
    if (!entry || entry.busy || refreshingAll || S.source?.kind !== 'channel') return;
    const gen = gridGen;
    entry.busy = true;
    if (S.step === 1) render();
    try {
      const exclude = new Set(S.grid.map(e => e.block.id));
      const [block] = await fetchChannelImages(client, S.source.slug, 1, { meta: S.source.meta, exclude });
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

  async function refreshAll() {
    if (refreshingAll || S.source?.kind !== 'channel' || !S.grid.length) return;
    const gen = gridGen;
    refreshingAll = true;
    S.grid.forEach(e => { e.busy = true; });
    if (S.step === 1) render();
    try {
      const exclude = new Set(S.grid.map(e => e.block.id));
      const blocks = await fetchChannelImages(client, S.source.slug, S.grid.length, { meta: S.source.meta, exclude });
      if (gen !== gridGen) return;
      blocks.forEach((block, n) => { dropSelectionIf(S.grid[n]); S.grid[n].block = block; });
    } catch (err) {
      if (gen !== gridGen) return;
      ATK.Toast.show({ message: `Couldn’t refresh the images: ${err.message}`, variant: 'warning', duration: 6000 });
    } finally {
      if (gen === gridGen) { refreshingAll = false; S.grid.forEach(e => { e.busy = false; }); if (S.step === 1) render(); }
    }
  }

  function stepPick() {
    // Start the load after this render finishes, so loadGrid's own renders don't nest inside it.
    if (!S.grid.length && !gridLoading && !gridError) { gridLoading = true; queueMicrotask(loadGrid); }

    const tiles = S.grid.map((entry, i) => {
      const b = entry.block;
      const selected = S.image?.index === i;
      const actions = S.source?.kind === 'channel'
        ? [{ label: 'Refresh', disabled: entry.busy || refreshingAll, onClick: () => refreshSlot(i) }]
        : null;
      const cell = ATK.Block({ variant: 'image', src: safeUrl(b.url), alt: '', actions });
      // A transparent button over the image does the choosing, so Refresh can sit on top of it.
      const select = h('button', {
        type: 'button',
        className: 'pick-select',
        'aria-pressed': String(selected),
        'aria-label': `Use ${b.title || 'this image'}${b.channel ? ` from ${b.channel}` : ''}`,
        disabled: entry.busy || !!imageStatus,
        onclick: () => selectImage(i),
      });
      cell.querySelector('img').after(select);
      if (selected) cell.classList.add('is-selected');
      if (entry.busy) cell.classList.add('is-busy');
      return cell;
    });

    const refreshRow = S.source?.kind === 'channel' && S.grid.length && !gridLoading
      ? h('div', { className: 'pick-tools' }, [
        ATK.Button({ variant: 'secondary', children: refreshingAll ? 'Refreshing…' : 'Refresh all', disabled: refreshingAll || !!imageStatus, onClick: refreshAll }),
        h('span', { className: 'muted' }, 'Hover an image to refresh just that one.'),
      ])
      : null;

    const chosen = S.image?.img ? S.image : null;
    return [
      h('h2', null, 'Pick image'),
      h('p', { className: 'muted' }, 'Choose the image to take colours from.'),
      gridError ? ATK.StatusMessage({ tone: 'error', label: 'No images', children: gridError }) : null,
      gridError ? ATK.Button({ variant: 'secondary', children: 'Try again', onClick: () => { gridError = null; render(); } }) : null,
      gridLoading ? ATK.StatusMessage({ tone: 'info', children: 'Fetching images…' }) : null,
      refreshRow,
      tiles.length ? h('div', { className: 'pick-grid', role: 'group', 'aria-label': 'Images to choose from' }, tiles) : null,
      imageStatus ? ATK.StatusMessage({ tone: 'info', children: imageStatus }) : null,
      imageError ? ATK.StatusMessage({ tone: 'error', label: 'Image', children: imageError }) : null,
      chosen ? h('figure', { className: 'pick-chosen' }, [
        h('img', { src: safeUrl(chosen.block.url), alt: chosen.block.title || 'Selected image' }),
        h('figcaption', null, [
          chosen.block.title ? h('strong', null, chosen.block.title) : null,
          extLink(chosen.block.blockUrl, 'view on are.na ↗', `View ${chosen.block.title || 'this image'} on are.na (opens in new tab)`),
        ].filter(Boolean)),
      ]) : null,
      nav({ back: true, next: { label: 'Continue →', disabled: !chosen, onClick: advance } }),
    ].filter(Boolean);
  }

  /* ── Steps 3 and 4: placeholders until Phases 2–6 ──────────── */
  function stepPlaceholder(i, note, withNext) {
    const s = STEPS[i];
    return [
      h('h2', null, s.label),
      h('p', { className: 'muted' }, s.description),
      h('p', null, note),
      nav({ back: true, next: withNext ? { label: 'Make a wish →', onClick: advance } : null }),
    ];
  }

  function render() {
    renderRail();
    els.pane.replaceChildren(...(
      S.step === 0 ? stepSource()
      : S.step === 1 ? stepPick()
      : S.step === 2 ? stepPlaceholder(2, 'The falling colours arrive in a later phase.', true)
      : stepPlaceholder(3, 'Wishing and posting arrive in a later phase.', false)));
  }

  /* ── Header and Connect ───────────────────────────────────── */
  // Connecting is optional here: it is only needed for private channels (and, later, for posting).
  let connectModal = null;
  const account = ATK.AccountMenu({ onConnect: () => openConnect(), onDisconnect: () => auth.disconnect() });
  const auth = createAuthStep({
    client,
    onChange: (user) => { account.setUser(user); if (user) closeConnect(); },
  });

  function openConnect() {
    if (connectModal) return;
    connectModal = ATK.Modal({
      title: 'Connect to are.na',
      children: auth.element,
      onClose: () => { connectModal = null; },
    });
    document.body.append(connectModal);
  }

  function closeConnect() {
    connectModal?.remove();
    connectModal = null;
  }

  function mountHeader() {
    const crumbs = h('nav', { className: 'crumbs', 'aria-label': 'Breadcrumb' },
      h('ol', null, [
        h('li', null, ATK.Link({ variant: 'muted', href: 'index.html', children: 'Are.na Tools' })),
        h('li', { 'aria-current': 'page' }, 'Midwintering'),
      ]));
    els.header.append(crumbs, h('div', { className: 'midwintering-header__end' }, [account, ATK.ThemeChooser()]));
  }

  /* ── Start ────────────────────────────────────────────────── */
  mountHeader();
  render();
  auth.restore();

  // ?block=<id> fetches that block and goes straight on. (Phase 4 replaces this with the full URL state.)
  const wanted = new URLSearchParams(location.search).get('block');
  if (wanted && /^\d+$/.test(wanted)) {
    S.input = wanted;
    fetchSource().then(() => { if (S.source) continueFromSource(); });
  }
})();
