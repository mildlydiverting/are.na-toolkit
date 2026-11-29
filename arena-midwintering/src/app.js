// app.js: the arena-midwintering wizard. Source, Pick image, Glimmers (with bookmarkable links), and Wish and post (sign-in, review, upload) are built.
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
    wish:        '',      // Wish and post: kept in memory only; never in the URL or localStorage
    name:        '',
    format:      'png',   // 'png' or 'gif'
    wishStage:   'form',  // 'form' → 'review' → 'posting' → 'done'
    postError:   null,
    posted:      null,    // { url, channelTitle } once posted
    step:        0,
    furthest:    0,
    paused:      !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches),   // reduced motion: start still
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
  let glimmers = null;                           // the live canvas player on step 3
  let glimmersLink = null;                       // its link to the block, relabelled if the title arrives late
  let fullViewCleanup = null;                    // removes the full-view key handler
  let fullView = false;                          // opened from a ?view=full link: the canvas alone, filling the window

  /* ── Navigation ───────────────────────────────────────────── */
  const canEnter = (i) => i <= S.furthest;

  function go(i) {
    if (i < 0 || i >= STEPS.length || !canEnter(i)) return;
    if (i < S.step) autoForward = false;   // going back cancels a pending skip past Pick
    S.step = i;
    render();
  }

  // Something went wrong while skipping Pick, so show Pick with its message.
  function fallBackToPick() {
    autoForward = false;
    S.furthest = Math.max(S.furthest, 1);
    go(1);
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
    autoForward = false;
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

  // A single block needs no choosing, so Pick is skipped: stay on Source while the image loads, then go straight on.
  function continueFromSource() {
    if (S.source?.kind !== 'block') { autoForward = false; return advance(); }
    if (S.image?.img && S.colours.length) { S.furthest = Math.max(S.furthest, 2); return go(2); }
    autoForward = true;
    if (S.grid.length) selectImage(0);
    else if (!gridLoading) loadGrid();
    render();
  }

  function stepSource() {
    const input = ATK.Input({
      value: S.input,
      placeholder: 'Block link or number, channel slug or channel link',
      disabled: autoForward,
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
      if (fetching || autoForward) return;
      if (S.source) return continueFromSource();
      S.input = input.value;
      fetchSource();
    }
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') act(); });
    function refreshAction() {
      action.replaceChildren(ATK.Button({
        variant: 'primary',
        children: fetching ? 'Fetching…' : autoForward ? 'Fetching image…' : S.source ? 'Continue →' : 'Fetch',
        disabled: fetching || autoForward,
        onClick: act,
      }));
      messages.replaceChildren(...[
        S.sourceError ? ATK.StatusMessage({ tone: 'error', label: 'Couldn’t read that', children: S.sourceError }) : null,
        S.source ? ATK.StatusMessage({ tone: 'success', children: describeSource(S.source) }) : null,
        autoForward ? ATK.StatusMessage({ tone: 'info', children: imageStatus || 'Fetching image…' }) : null,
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
    if (autoForward && gridError) return fallBackToPick();
    if (S.step <= 1) render();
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
    if (S.step <= 1) render();
    try {
      const img = await imageCache.get(entry.block.original);
      if (S.image !== chosen) return;   // another image was chosen meanwhile
      imageStatus = 'Taking colours…';
      if (S.step <= 1) render();
      await nextFrame();                // let the message show before the (synchronous) extraction
      if (S.image !== chosen) return;
      const colours = extractColours(img);
      if (!colours.length) throw new Error('no colours found');
      chosen.img = img;
      S.colours = quantiseColours(colours);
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
      if (autoForward) return fallBackToPick();
    }
    if (S.step <= 1) render();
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
    if (S.source && !S.grid.length && !gridLoading && !gridError) { gridLoading = true; queueMicrotask(loadGrid); }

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
      !S.source ? ATK.StatusMessage({ tone: 'info', children: 'Add a block or channel on Source first.' }) : null,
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
      nav({ back: true, next: { label: 'Continue →', disabled: !S.colours.length, onClick: advance } }),
    ].filter(Boolean);
  }

  /* ── Step 3: Glimmers ─────────────────────────────────────── */
  const glimmersLabel = (block) => `Glimmers: falling stars in ${S.colours.length} colours from ${block.title || 'an are.na image'}`;
  const viewLabel = (block) => `View ${block.title || 'this image'} on are.na (opens in new tab)`;
  const currentTheme = () => new URLSearchParams(location.search).get('theme');

  function stopGlimmers() {
    fullViewCleanup?.();
    fullViewCleanup = null;
    glimmers?.destroy();
    glimmers = null;
    glimmersLink = null;
  }

  // The block's title can arrive after the canvas has started (from a bookmark), so relabel what uses it.
  function refreshGlimmersLabels() {
    const block = S.image?.block;
    if (!glimmers || !block) return;
    glimmers.setLabel(glimmersLabel(block));
    glimmersLink?.setAttribute('aria-label', viewLabel(block));
  }

  // Keep the address bar in step with what is on screen: the whole state on Glimmers, only the theme elsewhere.
  function syncUrl() {
    const showing = S.step === 2 && S.image && S.colours.length;
    const search = serialiseState(showing
      ? { block: S.image.block.id, seed: S.seed, colours: S.colours, full: fullView, theme: currentTheme() }
      : { theme: currentTheme() });
    try { history.replaceState(null, '', location.pathname + search + location.hash); } catch (err) { /* a sandboxed frame may refuse */ }
  }

  async function copyLink() {
    const base = location.href.split(/[?#]/)[0];
    const link = base + serialiseState({ block: S.image.block.id, seed: S.seed, colours: S.colours, theme: currentTheme() });
    try {
      await navigator.clipboard.writeText(link);
      ATK.Toast.show({ message: 'Link copied.', variant: 'success', duration: 3000 });
    } catch (err) {
      ATK.Toast.show({ message: 'Couldn’t copy it. The link is in your address bar.', variant: 'warning', duration: 6000 });
    }
  }

  // A 1200 px square PNG of the moment on screen, saved through a temporary link.
  async function downloadPng(player, block) {
    try {
      await document.fonts?.ready;   // so the URL is drawn in the page's font
      const canvas = player.snapshot(1200);
      const blob = await new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('no image'))), 'image/png'));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `block-${block.id}-midwintering-glimmers.png`;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    } catch (err) {
      console.error('arena-midwintering: PNG export failed', err);
      ATK.Toast.show({ message: 'Couldn’t make the image. Try again.', variant: 'warning', duration: 6000 });
    }
  }

  // Saves a blob through a temporary link.
  function saveBlob(blob, filename) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  // One full loop as a GIF blob (600 px, 25 fps), or null if cancelled. onProgress gets { label, value, max, detail? }.
  async function renderGifBlob(player, { onProgress = () => {}, isCancelled = () => false } = {}) {
    await document.fonts?.ready;
    const out = await encodeGif({
      gifenc: window.gifenc,
      frameAt: player.frameSource(GIF_SPEC.size, GIF_SPEC.fps),
      frames: gifFrameCount(DRIFT.T, GIF_SPEC.fps), size: GIF_SPEC.size, fps: GIF_SPEC.fps,
      isCancelled,
      onProgress: ({ phase, done, total }) => onProgress(phase === 'palette'
        ? { label: 'Choosing colours…', value: done, max: total }
        : { label: 'Drawing frames', value: done, max: total, detail: `${done} of ${total}` }),
    });
    return out ? new Blob([out.bytes], { type: 'image/gif' }) : null;
  }

  // An optional animated GIF of one full loop: 600 px, 25 fps, about 13 MB. A dialog says so first, then shows progress.
  function downloadGif(player, block) {
    const spec = GIF_SPEC;
    const box = h('div');
    const foot = h('div', { className: 'glimmers-gif-actions' });
    let cancelled = false, running = false, modal = null;
    const wasPlaying = player.isPlaying();
    const close = () => { modal?.remove(); modal = null; if (wasPlaying) player.setPlaying(true); };
    const finish = () => { cancelled = true; close(); };

    const showWarning = () => {
      box.replaceChildren(
        h('p', null, `This makes one ${DRIFT.T}-second loop as a GIF: ${spec.size} × ${spec.size} px, ${spec.fps} frames a second, about 13 MB.`),
        h('p', { className: 'muted' }, 'It takes under a minute here, and the page may feel slow meanwhile. Large GIFs are slow to upload to are.na, so the PNG is the better one to post.'),
      );
      foot.replaceChildren(
        ATK.Button({ variant: 'secondary', children: 'Cancel', onClick: finish }),
        ATK.Button({ variant: 'primary', children: 'Make GIF', onClick: start }),
      );
    };

    const start = async () => {
      running = true;
      player.setPlaying(false);   // one thing at a time: the live canvas rests while this runs
      const progress = ATK.Progress({ label: 'Getting ready…' });
      box.replaceChildren(progress);
      foot.replaceChildren(ATK.Button({ variant: 'secondary', children: 'Cancel', onClick: finish }));
      try {
        const blob = await renderGifBlob(player, { onProgress: (p) => progress.update(p), isCancelled: () => cancelled });
        if (!blob) return;   // cancelled; the dialog is already gone
        saveBlob(blob, `block-${block.id}-midwintering-glimmers.gif`);
        ATK.Toast.show({ message: `GIF saved (${(blob.size / 1048576).toFixed(1)} MB).`, variant: 'success', duration: 4000 });
        close();
      } catch (err) {
        console.error('arena-midwintering: GIF export failed', err);
        ATK.Toast.show({ message: 'Couldn’t make the GIF. The PNG still works.', variant: 'warning', duration: 6000 });
        close();
      } finally {
        running = false;
      }
    };

    showWarning();
    modal = ATK.Modal({
      title: 'Download GIF',
      children: box,
      footer: foot,
      onClose: () => { if (running || modal) { cancelled = true; modal = null; if (wasPlaying) player.setPlaying(true); } },
    });
    document.body.append(modal);
  }

  // Full view has no buttons, so: click or F for full screen (browsers need a gesture), Space to play or pause.
  function addFullViewControls(player, onToggle) {
    const canFs = !!document.fullscreenEnabled;
    const hint = h('p', { className: 'glimmers-hint' }, `${canFs ? 'Press F or click for full screen. ' : ''}Space plays or pauses.`);
    player.element.append(hint);
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|BUTTON|A|SELECT)$/.test(e.target?.tagName || '')) return;
      if (canFs && (e.key === 'f' || e.key === 'F')) { e.preventDefault(); player.toggleFullscreen(); }
      else if (e.key === ' ') { e.preventDefault(); onToggle(); }
    };
    const onClick = () => { if (canFs && !document.fullscreenElement) player.toggleFullscreen(); };
    document.addEventListener('keydown', onKey);
    player.element.addEventListener('click', onClick);
    fullViewCleanup = () => { document.removeEventListener('keydown', onKey); };
  }

  function stepGlimmers() {
    const block = S.image?.block;
    if (!block || !S.colours.length) {
      return [h('h2', null, 'Glimmers'), ATK.StatusMessage({ tone: 'info', children: 'Choose an image first.' }), nav({ back: true })];
    }
    let fsButton = null;
    const player = glimmers = createGlimmers({
      colours: S.colours,
      seed: S.seed,
      blockUrl: block.blockUrl,
      label: glimmersLabel(block),
      paused: S.paused,
      onFullscreen: (on) => { if (fsButton) fsButton.textContent = on ? 'Exit full screen' : 'Full screen'; },
    });

    // The label says what pressing will do, so no aria-pressed (a changing label and a state would double up).
    const playButton = ATK.Button({
      variant: 'secondary',
      children: S.paused ? 'Play' : 'Pause',
      onClick: () => {
        S.paused = !S.paused;
        player.setPlaying(!S.paused);
        playButton.textContent = S.paused ? 'Play' : 'Pause';
      },
    });
    const shuffleButton = ATK.Button({
      variant: 'secondary',
      children: 'Shuffle',
      onClick: () => { S.seed = Math.floor(Math.random() * 1e9); player.setSeed(S.seed); syncUrl(); },
    });
    if (document.fullscreenEnabled) {
      fsButton = ATK.Button({ variant: 'secondary', children: 'Full screen', onClick: () => player.toggleFullscreen() });
    }
    const copyButton = ATK.Button({ variant: 'secondary', children: 'Copy link', onClick: copyLink });
    const pngButton = ATK.Button({ variant: 'secondary', children: 'Download PNG', onClick: () => downloadPng(player, block) });
    const gifButton = ATK.Button({ variant: 'secondary', children: 'Download GIF…', onClick: () => downloadGif(player, block) });
    const another = ATK.Link({ variant: 'muted', href: '#', children: 'Choose another image' });
    another.addEventListener('click', (e) => { e.preventDefault(); go(1); });

    const shownUrl = (block.blockUrl || '').replace(/^https?:\/\/(www\.)?/, '');
    glimmersLink = extLink(block.blockUrl, shownUrl, viewLabel(block));
    if (fullView) {
      addFullViewControls(player, () => {
        S.paused = !S.paused;
        player.setPlaying(!S.paused);
      });
    }
    return [
      h('h2', null, 'Glimmers'),
      h('p', { className: 'muted' }, STEPS[2].description),
      player.element,
      h('div', { className: 'glimmers-tools' }, [playButton, shuffleButton, fsButton, copyButton, pngButton, gifButton, another].filter(Boolean)),
      h('p', { className: 'muted' }, [glimmersLink]),
      nav({ back: true, next: { label: 'Make a wish →', onClick: advance } }),
    ];
  }

  /* ── Step 4: wish and post ─────────────────────────────────── */
  // The file for posting or saving, made off-screen so the live canvas is untouched. Resolves to { blob, filename, contentType } or null if cancelled.
  async function makeFile(format, { onProgress, isCancelled } = {}) {
    const block = S.image.block;
    const player = createGlimmers({ colours: S.colours, seed: S.seed, blockUrl: block.blockUrl, label: '', paused: true });
    try {
      await document.fonts?.ready;
      const base = `block-${block.id}-midwintering-glimmers`;
      if (format === 'gif') {
        const blob = await renderGifBlob(player, { onProgress, isCancelled });
        return blob && { blob, filename: `${base}.gif`, contentType: 'image/gif' };
      }
      const canvas = player.snapshot(1200);
      const blob = await new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('no image'))), 'image/png'));
      return { blob, filename: `${base}.png`, contentType: 'image/png' };
    } finally {
      player.destroy();
    }
  }

  // Posts always link to the published page, so a post made from a local preview still opens.
  const bookmarkLink = () => OAUTH.liveOrigin + OAUTH.livePath + serialiseState({ block: S.image.block.id, seed: S.seed, colours: S.colours });
  const postFields = () => ({
    blockId: S.image.block.id, blockTitle: S.image.block.title, blockUrl: S.image.block.blockUrl,
    bookmarkUrl: bookmarkLink(), seed: S.seed, colours: S.colours, wish: S.wish, name: S.name,
  });

  let postChannel = null;       // { id, slug, title } once looked up
  let postProgress = null;      // the live Progress while posting
  let postCancel = null;
  let stillUrl = null, stillKey = null;   // object URL of the review preview, and what it was made from

  function stepWish() {
    const block = S.image?.block;
    if (!block || !S.colours.length) {
      return [h('h2', null, 'Wish and post'), ATK.StatusMessage({ tone: 'info', children: 'Make some glimmers first.' }), nav({ back: true })];
    }
    return S.wishStage === 'done' ? wishDone()
      : S.wishStage === 'posting' ? wishPosting()
      : S.wishStage === 'review' ? wishReview()
      : wishForm();
  }

  function wishForm() {
    const counter = h('p', { className: 'muted wish-counter', 'aria-live': 'polite' });
    const count = () => {
      const n = Array.from(S.wish).length;
      counter.textContent = n >= LIMITS.wish * 0.8 ? `${n} of ${LIMITS.wish}` : '';
    };
    const wish = ATK.Textarea({ rows: 5, value: S.wish, onInput: (e) => { S.wish = e.target.value; count(); } });
    wish.maxLength = LIMITS.wish;
    wish.setAttribute('aria-label', COPY.wishQuestion);
    const name = ATK.Input({ value: S.name, placeholder: COPY.namePlaceholder, onInput: (e) => { S.name = e.target.value; } });
    name.maxLength = LIMITS.name;
    name.setAttribute('aria-label', 'Your name (optional)');
    name.setAttribute('autocomplete', 'off');
    count();
    return [
      h('h2', null, 'Wish and post'),
      h('p', null, [h('strong', null, COPY.wishQuestion), ' ', h('span', { className: 'muted' }, COPY.wishHint)]),
      wish, counter, name,
      h('fieldset', { className: 'wish-format' }, [
        h('legend', null, 'Post as'),
        ATK.Radio({ label: 'PNG (a still image)', description: 'Quick to post. Its source link opens the moving version.', value: 'png', name: 'format', checked: S.format === 'png', onChange: (v) => { S.format = v; } }),
        ATK.Radio({ label: 'GIF (animated)', description: 'About 13 MB, so slow to upload on some connections.', value: 'gif', name: 'format', checked: S.format === 'gif', onChange: (v) => { S.format = v; } }),
      ]),
      h('p', { className: 'muted' }, COPY.publicNote),
      nav({ back: true, next: { label: 'Review →', onClick: () => { S.postError = null; S.wishStage = 'review'; render(); } } }),
    ];
  }

  function wishReview() {
    const block = S.image.block;
    const f = postFields();
    const channelLine = h('p', null, ['Posting to ', h('strong', null, postChannel?.title || POST_CHANNEL), ' on are.na']);
    if (!postChannel) {
      resolveChannel(client, POST_CHANNEL).then((c) => { postChannel = c; channelLine.replaceChildren('Posting to ', h('strong', null, c.title), ' on are.na'); }).catch(() => {});
    }
    const preview = h('img', { className: 'wish-preview', alt: `A still of the glimmers made from ${block.title || 'the image'}`, width: 240, height: 240 });
    const key = `${block.id}:${S.seed}:${S.colours.map(c => c.hex).join('')}`;
    if (stillKey !== key) { if (stillUrl) URL.revokeObjectURL(stillUrl); stillUrl = null; stillKey = key; }   // a new seed or image needs a new still
    if (stillUrl) preview.src = stillUrl;
    else makeFile('png').then((file) => { if (stillKey !== key) return; stillUrl = URL.createObjectURL(file.blob); preview.src = stillUrl; }).catch(() => {});
    const title = titleFrom(f.wish, f.blockTitle);
    const body = descriptionFor(f);
    const size = S.format === 'gif' ? 'An animated GIF, about 13 MB.' : 'A still PNG, 1200 × 1200 px. Its source link opens the moving version.';

    const out = [
      h('h2', null, 'Review'),
      h('p', { className: 'muted' }, 'Nothing is posted until you press Post.'),
      preview,
      h('p', null, [h('strong', null, title)]),
      h('p', { className: 'wish-body' }, body),
      h('p', { className: 'muted' }, size),
      channelLine,
      h('p', { className: 'muted' }, COPY.publicNote),
    ];
    if (S.postError) {
      out.push(ATK.StatusMessage({ tone: 'error', label: 'Couldn’t post', children: ` ${S.postError}` }));
      out.push(h('div', { className: 'glimmers-tools' }, [
        ATK.Button({ variant: 'secondary', children: `Download ${S.format.toUpperCase()}`, onClick: downloadInstead }),
        ATK.Button({ variant: 'secondary', children: 'Copy wish', onClick: copyWish }),
      ]));
    }
    const user = auth.getUser();
    const back = ATK.Button({ variant: 'ghost', children: '← Edit', onClick: () => { S.wishStage = 'form'; render(); } });
    const row = h('div', { className: 'step-nav' });
    if (!user) {
      out.push(ATK.StatusMessage({ tone: 'info', children: isRegisteredPage(location) ? 'Sign in with are.na to post. Your wish stays here while you do.' : 'Connect a token with write access to post. “Sign in with are.na” works on the published page.' }));
      row.append(back, ATK.Button({ variant: 'primary', children: isRegisteredPage(location) ? 'Sign in with are.na' : 'Connect a token', onClick: () => (isRegisteredPage(location) ? signIn() : openConnect()) }));
    } else {
      const post = ATK.Button({ variant: 'primary', children: 'Post', onClick: doPost });
      row.append(back, post);
      // Checked once per token; a read-only token is caught here, before anything is uploaded.
      auth.ensureWrite().then((ok) => {
        if (ok === false) {
          post.disabled = true;
          row.before(ATK.StatusMessage({ tone: 'error', label: 'Read-only token', children: ' This token can’t write. Sign in with are.na, or connect one with the write scope ticked.' }));
        }
      }).catch(() => {});
    }
    out.push(row);
    return out;
  }

  function wishPosting() {
    return [
      h('h2', null, 'Posting'),
      postProgress,
      postCancel ? ATK.Button({ variant: 'secondary', children: 'Cancel', onClick: () => postCancel() }) : null,
    ].filter(Boolean);
  }

  function wishDone() {
    const p = S.posted;
    return [
      h('h2', null, 'Posted'),
      ATK.StatusMessage({ tone: 'success', children: ` Your glimmers are on are.na${p.channelTitle ? `, in ${p.channelTitle}` : ''}. Thank you for adding them.` }),
      h('p', null, [extLink(p.url, 'See your block on are.na', 'Your block on are.na')]),
      nav({ back: true }),
    ];
  }

  async function downloadInstead() {
    try {
      const file = await makeFile(S.format, {});
      if (file) saveBlob(file.blob, file.filename);
    } catch (err) {
      ATK.Toast.show({ message: 'Couldn’t make the file. Try again.', variant: 'warning', duration: 6000 });
    }
  }

  async function copyWish() {
    try {
      await navigator.clipboard.writeText(cleanText(S.wish, LIMITS.wish));
      ATK.Toast.show({ message: 'Wish copied.', variant: 'success', duration: 3000 });
    } catch (err) {
      ATK.Toast.show({ message: 'Couldn’t copy it. Select the text and copy it by hand.', variant: 'warning', duration: 6000 });
    }
  }

  async function doPost() {
    let cancelled = false;
    S.postError = null;
    S.wishStage = 'posting';
    postProgress = ATK.Progress({ label: 'Getting ready…' });
    postCancel = S.format === 'gif' ? () => { cancelled = true; } : null;
    render();
    try {
      const file = await makeFile(S.format, { onProgress: (p) => postProgress.update(p), isCancelled: () => cancelled });
      if (!file) { S.wishStage = 'review'; return; }   // cancelled
      postCancel = null;
      render();
      postProgress.update({ label: 'Uploading…', value: null, detail: S.format === 'gif' ? 'This can take a while for a GIF.' : '' });
      const channel = postChannel || await resolveChannel(client, POST_CHANNEL);
      postChannel = channel;
      const block = await postGlimmers({
        client, fetchImpl: (...a) => fetch(...a), blob: file.blob, filename: file.filename, contentType: file.contentType,
        channel: channel.id, fields: postFields(),
        onStage: (stage) => postProgress.update({ label: stage === 'create' ? 'Making the block…' : 'Uploading…', value: null }),
      });
      S.posted = { url: blockLinkFor(block), channelTitle: channel.title };
      S.wish = ''; S.name = '';   // the wish lives in memory only until it is posted
      S.wishStage = 'done';
    } catch (err) {
      console.error('arena-midwintering: post failed', err);
      S.postError = err instanceof PostError ? err.message : 'Something went wrong. Nothing was posted.';
      S.wishStage = 'review';
    } finally {
      postCancel = null;
      render();
    }
  }

  /* ── Signing in with are.na ───────────────────────────────── */
  // The redirect leaves the page, so the glimmers link, the wish and name wait in sessionStorage for the length of the trip.
  async function signIn() {
    try {
      const saved = {
        search: serialiseState({ block: S.image.block.id, seed: S.seed, colours: S.colours, theme: currentTheme() }),
        wish: S.wish, name: S.name, format: S.format, stage: S.wishStage,
      };
      location.assign(await beginSignIn({ loc: location, cryptoImpl: crypto, session: sessionStorage, saved }));
    } catch (err) {
      console.error('arena-midwintering: sign-in failed to start', err);
      ATK.Toast.show({ message: 'Couldn’t start signing in. Try again, or connect a token instead.', variant: 'warning', duration: 6000 });
    }
  }

  // Comes back from are.na: restore what was on screen, then finish the exchange. Any failure still returns to Wish and post.
  async function finishSignIn(callback) {
    const pending = takePending(sessionStorage);
    try { history.replaceState(null, '', location.pathname); } catch (err) { /* a sandboxed frame may refuse */ }
    const saved = pending?.saved || {};
    if (typeof saved.wish === 'string') S.wish = saved.wish;
    if (typeof saved.name === 'string') S.name = saved.name;
    if (saved.format === 'gif') S.format = 'gif';
    const state = typeof saved.search === 'string' ? parseState(saved.search) : null;
    const restored = state?.kind === 'bookmark';
    if (restored) { state.full = false; startFromBookmark(state); } else render();

    let failure = null;
    if (callback.kind === 'error') failure = { kind: 'denied' };
    else if (!pending || callback.state !== pending.state) failure = { kind: 'state' };
    else {
      try {
        const token = await exchangeCode({ fetchImpl: (...a) => fetch(...a), code: callback.code, verifier: pending.verifier, redirectUri: redirectUriFor(location) });
        if (!(await auth.connect(token))) failure = { message: 'are.na gave a token that didn’t work.' };
      } catch (err) { failure = err; }
    }
    if (failure) ATK.Toast.show({ message: describeSignInError(failure), variant: 'warning', duration: 8000 });
    if (restored) {
      S.furthest = Math.max(S.furthest, 3);
      S.wishStage = saved.stage === 'review' ? 'review' : 'form';
      go(3);
    }
  }

  function render() {
    stopGlimmers();
    renderRail();
    els.pane.replaceChildren(...(
      S.step === 0 ? stepSource()
      : S.step === 1 ? stepPick()
      : S.step === 2 ? stepGlimmers()
      : stepWish()));
    syncUrl();
  }

  /* ── Header and Connect ───────────────────────────────────── */
  // Connecting is optional here: it is only needed for private channels (and, later, for posting).
  let connectModal = null;
  const account = ATK.AccountMenu({ onConnect: () => openConnect(), onDisconnect: () => auth.disconnect() });
  const auth = createAuthStep({
    client,
    storageKey: TOKEN_KEY,   // midwintering's own key; the toolkit's arena_toolkit_pat is left alone
    onChange: (user) => { account.setUser(user); postChannel = null; if (user) closeConnect(); if (S.step === 3 && S.wishStage === 'review') render(); },
  });

  function openConnect() {
    if (connectModal) return;
    connectModal = ATK.Modal({
      title: 'Connect to are.na',
      children: [
        isRegisteredPage(location)
          ? h('div', { className: 'signin-row' }, [ATK.Button({ variant: 'primary', children: 'Sign in with are.na', onClick: signIn }), h('p', { className: 'muted' }, 'Or paste a token below.')])
          : null,
        auth.element,
      ].filter(Boolean),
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
  // A bookmark carries its colours, so the canvas starts at once. The block is fetched only for its title and link,
  // and the view still works if that fails.
  async function startFromBookmark(state) {
    S.input = state.block;
    if (state.seed != null) S.seed = state.seed;
    fullView = state.full;
    document.body.classList.toggle('is-full-view', fullView);
    S.colours = state.colours;
    const placeholder = { id: state.block, title: '', blockUrl: `https://www.are.na/block/${state.block}`, url: '', original: '' };
    S.image = { index: 0, block: placeholder, img: null };
    S.furthest = 2;
    S.step = 2;
    render();
    try {
      const meta = await fetchBlock(client, state.block);
      if (S.image?.block !== placeholder) return;   // the person has moved on
      const block = imageFromBlock(meta, '');
      S.source = { kind: 'block', id: state.block, meta };
      S.image.block = block;
      S.grid = [{ block, busy: false }];
      refreshGlimmersLabels();
      if (S.step <= 1 || (S.step === 3 && S.wishStage !== 'posting')) render();
    } catch (err) {
      console.warn('arena-midwintering: couldn’t read the block for its title', err);
    }
  }

  const callback = parseCallback(location.search);   // are.na sending someone back after sign-in
  const initial = callback.kind === 'none' ? parseState(location.search) : { kind: 'empty' };   // read before the first render rewrites the address
  mountHeader();
  render();
  auth.restore();

  if (callback.kind !== 'none') {
    finishSignIn(callback);
  } else if (initial.kind === 'invalid') {
    S.sourceError = 'That link couldn’t be read, so here is the start. Add an image block or a channel to begin.';
    render();
  } else if (initial.kind === 'block') {
    // ?block=<id> fetches that block and goes straight on.
    if (initial.seed != null) S.seed = initial.seed;
    S.input = initial.block;
    fetchSource().then(() => { if (S.source) continueFromSource(); });
  } else if (initial.kind === 'bookmark') {
    startFromBookmark(initial);
  }
})();
