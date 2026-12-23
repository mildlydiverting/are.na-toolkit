// app.js: the arena-midwintering experience: one full-window stage, ten screens (flow.js, plan §13).
// Plain DOM, built from ArenaToolkit components. No framework.
(function () {
  const ATK = window.ArenaToolkit;
  const h = (tag, attrs, kids) => ATK._el(tag, attrs, kids);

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
    prompts:     { back: 1, ahead: 1 },   // how many follow-up prompts each writing screen has shown
    back:        '',      // Looking back: private; kept in sessionStorage (first 4,000 characters sent once to the word service)
    ahead:       '',      // Coming year: private, never leaves the browser; kept in sessionStorage
    saved:       false,   // the writing has been downloaded since it last changed
    words:       ['', '', ''],   // three words, from the writing or typed
    offered:     [],             // every word the service suggested; the ones not in a box are on offer
    wordsFrom:   '',      // the writing the words were made from, so it is only sent once
    search:      { status: 'idle', key: '', images: [], message: '' },   // images for the words
    fallback:    { status: 'idle', images: [] },   // random images for people who aren't signed in
    route:       null,    // 'anon' once someone has chosen to continue without signing in
    signInError: '',      // why signing in failed, shown beside the sign-in buttons
    ownOpen:     false,   // Your image: the "block or channel of your own" section is open
    starsSeen:   false,   // the breaths on Stars have been sat through
    visiting:    false,   // arrived by a bookmark link: just the glimmers, no ritual
    wish:        '',      // Wish and post: kept in sessionStorage until it is posted; never in the URL or localStorage
    format:      'gif',   // 'gif' or 'png'
    posting:     false,   // an upload is in progress
    postError:   null,
    finished:    false,   // chose to finish without sending
    sentWish:    '',      // the wish as posted, kept for the writing download
    posted:      null,    // { url, channelTitle } once posted
    screen:      'welcome',
    furthest:    0,       // index of the furthest screen reached
    year:        { status: 'idle', images: [], blocks: [], count: 0, capped: false },   // this year's images, for Arriving
    paused:      !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches),   // reduced motion: start still
  };

  // What they've written survives a reload, and goes when the tab closes.
  const kept = loadNotes(sessionStorage);
  S.back = kept.back; S.ahead = kept.ahead; S.wish = kept.wish;
  const persist = () => saveNotes(sessionStorage, { back: S.back, ahead: S.ahead, wish: S.wish });

  const els = {
    header: document.getElementById('header'),
    main:   document.getElementById('main'),
    pane:   document.getElementById('screen'),
    bar:    document.getElementById('bar'),
  };

  // One throttled are.na client for every read (150 ms apart; backs off on 429).
  const throttle = createThrottle({
    onWait: (seconds) => ATK.Toast.show({ message: `are.na asked us to slow down. Waiting ${seconds}s, then carrying on.`, variant: 'notification', duration: seconds * 1000 }),
  });
  const client = createArenaClient({ throttle });
  const imageCache = createImageCache(loadImageElement);

  let fetching = false;                          // Your image: a fetch is in flight
  let gridLoading = false, gridError = null, gridGen = 0;   // Your image: loading the grid (gen drops stale results)
  let imageStatus = null, imageError = null;     // Your image: 'Loading image…' / 'Taking colours…', or why that failed
  let refreshingAll = false;
  let autoForward = false;                       // a ?block link goes straight on to Stars
  let glimmers = null;                           // the live canvas player on Stars
  let glimmersLink = null;                       // its link to the block, relabelled if the title arrives late
  let fullViewCleanup = null;                    // removes the full-view key handler
  let fullView = false;                          // opened from a ?view=full link: the canvas alone, filling the window
  // The Stars background (D14): 'glow'. 'blur' and 'plain' are still built (backdrop.js), so to change, edit this word.
  const backdrop = 'glow';

  /* ── Navigation (the rules are in flow.js) ────────────────── */
  const flowState = () => ({
    furthest: S.furthest, hasGlimmers: !!(S.image && S.colours.length), posting: S.posting, posted: !!S.posted, finished: S.finished, signedOut: !auth.getUser(),
  });
  const onScreen = (id) => S.screen === id;

  // Shows a screen, and remembers it as reached.
  function show(id) {
    S.screen = id;
    S.furthest = Math.max(S.furthest, screenIndex(id));
    render();
  }

  function go(id) {
    if (!canReach(id, flowState())) return;
    if (screenIndex(id) < screenIndex(S.screen)) autoForward = false;   // going back cancels a pending skip to Stars
    show(id);
  }

  function goBack() {
    const id = previousScreen(S.screen, flowState());
    if (!id) return;
    autoForward = false;
    show(id);
  }

  function advance() {
    const id = nextScreen(S.screen, flowState());
    if (id) show(id);
  }

  /* ── Bottom bar ───────────────────────────────────────────── */
  // Back and the main button are made once and only relabelled, so keyboard focus stays put between screens.
  let primaryAction = null;
  const backButton = ATK.Button({ variant: 'ghost', children: '← Back', onClick: goBack });
  backButton.classList.add('flow-link');
  const primaryButton = ATK.Button({ variant: 'primary', children: 'Continue', onClick: () => primaryAction?.() });
  const dots = h('nav', { className: 'flow-dots', 'aria-label': 'Steps' });
  const barTools = h('div', { className: 'flow-bar__tools' });   // a screen's own controls, if it has any
  const screenName = h('p', { className: 'flow-dots__name' });

  // The way on is also offered in the page, near where the person is working. It holds its place from the start,
  // unseen until they're ready for it, so nothing moves when it shows.
  let onwardAction = null;
  const onwardButton = ATK.Button({ variant: 'primary', children: 'Next →', onClick: () => onwardAction?.onClick?.() });
  const onward = h('div', { className: 'flow-onward' }, onwardButton);
  const READY_WHEN = {
    'looking-back': () => S.back.trim(),
    words:          () => S.words.every(w => w.trim()),
    image:          () => S.image?.img,
    'coming-year':  () => S.ahead.trim(),
    wish:           () => S.wish.trim(),
  };
  function syncOnward() {
    const check = READY_WHEN[S.screen];
    const ready = onwardAction && !onwardAction.disabled && S.screen !== 'welcome' && (!check || !!check());
    if (!onwardAction || S.screen === 'welcome') { onward.remove(); return; }
    onward.classList.toggle('is-waiting', !ready);
    onwardButton.textContent = onwardAction.label;
    const host = els.pane.querySelector('.panel, .arrive__words, .image-actions') || els.pane;
    if (onward.parentNode !== host) host.insertBefore(onward, host.querySelector('.image-view'));   // last, or before the link on Your image
  }

  function mountBar() {
    // After the screen's own handlers have run.
    els.pane.addEventListener('input', syncOnward);
    els.pane.addEventListener('click', syncOnward);
    els.bar.append(
      h('div', { className: 'flow-bar__back' }, backButton),
      h('div', { className: 'flow-bar__steps' }, [dots, screenName]),
      h('div', { className: 'flow-bar__next' }, primaryButton),
      barTools,
    );
  }

  // The main button for this screen: { label, disabled, onClick, plain }, or null for none. plain: a text link.
  function setPrimary(action) {
    primaryAction = action?.onClick || null;
    primaryButton.hidden = !action;
    primaryButton.textContent = action?.label || '';
    primaryButton.disabled = !!action?.disabled;
    primaryButton.classList.toggle('flow-link', !!action?.plain);
    onwardAction = action;
    syncOnward();
  }

  const continueAction = () => ({ label: 'Next →', plain: true, disabled: !nextScreen(S.screen, flowState()), onClick: advance });

  /* ── Messages ─────────────────────────────────────────────── */
  // Progress is a toast that stays until the step finishes. Worked out from the state, so call it after any change.
  const progressToasts = new Map();   // key → { message, handle }
  function syncToasts() {
    const want = new Map();
    if (onScreen('arriving') && S.year.status === 'loading') want.set('year', 'Gathering your year…');
    if (onScreen('words') && wordsStatus.busy) want.set('words', 'Finding your words…');
    if (onScreen('image')) {
      if (S.search.status === 'loading' || S.fallback.status === 'loading') want.set('search', 'Looking for images…');
      if (imageStatus && imageStatus !== 'Taking colours…') want.set('image', imageStatus);   // the colours are a surprise
      if (gridLoading) want.set('grid', 'Fetching images…');
    }
    if (postStage) want.set('post', postStage);
    for (const [key, shown] of progressToasts) {
      if (want.get(key) !== shown.message) { shown.handle.dismiss(); progressToasts.delete(key); }
    }
    for (const [key, message] of want) {
      if (!progressToasts.has(key)) progressToasts.set(key, { message, handle: ATK.Toast.show({ message, variant: 'info', duration: 0 }) });
    }
  }

  // An error the person has to act on sits in the page, by the buttons it is about, until they try again or move on.
  function inlineError(message) {
    els.pane.querySelector('.flow-error')?.remove();
    const node = ATK.StatusMessage({ tone: 'error', children: ` ${message}` });
    node.classList.add('flow-error');
    const tools = [...els.pane.querySelectorAll('.glimmers-tools')].pop();
    if (tools) tools.after(node); else els.pane.append(node);
  }

  const errorWithRetry = (label, message, button, onClick) => h('div', { className: 'flow-error' }, [
    ATK.StatusMessage({ tone: 'error', label, children: ` ${message}` }),
    ATK.Button({ variant: 'secondary', children: button, onClick }),
  ]);

  const screenLabel = (id) => (id === 'sent' && !S.posted ? 'Yours to keep' : SCREENS[screenIndex(id)].label);

  function renderBar(action) {
    const state = flowState();
    // Signed out there is no Ready to send, and the last screen is named for what it holds.
    const screens = state.signedOut ? SCREENS.filter(s => s.id !== 'ready' || S.screen === 'ready') : SCREENS;
    const current = screens.findIndex(s => s.id === S.screen);
    const stepper = ATK.Stepper({
      items: screens.map((s, i) => ({ label: screenLabel(s.id), state: i === current ? 'current' : i < current ? 'done' : 'upcoming' })),
    });
    const hadFocus = dots.contains(document.activeElement);
    stepper.querySelectorAll('.atk-stepper__item').forEach((item, i) => {
      const { id } = screens[i];
      const label = screenLabel(id);
      const open = canReach(id, state);
      item.title = label;
      item.setAttribute('role', 'button');
      item.setAttribute('aria-label', label);
      if (i === current) item.setAttribute('aria-current', 'step');
      if (!open) { item.classList.add('is-locked'); item.setAttribute('aria-disabled', 'true'); return; }
      item.tabIndex = 0;
      item.addEventListener('click', () => go(id));
      item.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(id); } });
    });
    dots.replaceChildren(stepper);
    if (hadFocus) dots.querySelector('[aria-current]')?.focus();
    screenName.textContent = screenLabel(S.screen);
    backButton.disabled = !previousScreen(S.screen, state);
    setPrimary(action);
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

  /* ── Welcome ──────────────────────────────────────────────── */

  // Signing in comes first. Someone who'd rather not can still carry on, and use a pasted block later.
  function screenWelcome() {
    const user = auth.getUser();
    const live = isRegisteredPage(location);
    const content = [
      h('h1', null, 'Midwintering'),
      h('p', { className: 'lede' }, 'A gentle ritual for the turning year.'),
      h('p', null, 'Find somewhere quiet, and around ten minutes when you won’t be interrupted.'),
      h('p', { className: 'muted' }, ['Some of what you write is sent to an AI service to find a few words for you. It isn’t linked to your name or Are.na account. Your notes stay in this tab. More in ', h('a', { href: 'arena-midwintering-about.html', target: '_blank', rel: 'noopener' }, 'About and privacy'), '.']),
    ];
    // The way on sits where the person is working: sign-in choices first, then Begin in their place.
    const ready = user || S.route;
    const onwards = ATK.Link({ variant: 'muted', href: '#', children: 'Continue without Are.na' });
    onwards.classList.add('welcome-anon');
    // Show Arriving as open, then go: advance() needs the choice made first.
    onwards.addEventListener('click', (e) => { e.preventDefault(); S.route = 'anon'; render(); els.pane.querySelector('.welcome-begin button')?.focus(); });
    const choices = [h('div', { className: 'welcome-actions' }, [
      live ? ATK.Button({ variant: 'primary', children: 'Sign in with Are.na', onClick: signIn }) : null,
      ATK.Button({ variant: live ? 'secondary' : 'primary', children: 'Use an access token', onClick: openConnect }),
    ].filter(Boolean))];
    if (!live) choices.push(h('p', { className: 'muted' }, '“Sign in with Are.na” works on the published page.'));
    if (S.signInError) choices.push(ATK.StatusMessage({ tone: 'error', label: 'Couldn’t sign in', children: ` ${S.signInError}` }));
    choices.push(h('p', null, onwards));
    // Once chosen, the choices stay in the layout, hidden, so the page doesn't move when Begin replaces them.
    content.push(h('div', { className: 'welcome-choice' }, [
      h('div', { className: ready ? 'is-waiting' : '' }, choices),
      ready ? h('div', { className: 'welcome-begin' }, [
        user ? ATK.StatusMessage({ tone: 'success', children: ` Signed in as ${user.name || user.slug}` }) : null,
        ATK.Button({ variant: 'primary', children: 'Begin', onClick: advance }),
      ].filter(Boolean)) : null,
    ].filter(Boolean)));
    return { content, action: null };
  }

  /* ── Arriving: the year gathers behind three lines ────────── */
  let arriving = null;     // the view, while Arriving is on screen
  let yearGen = 0;         // drops results that belong to someone who has since signed out

  const yearDone = () => S.year.status !== 'loading';

  function showYear() {
    backScatter?.setImages(S.year.images);
    if (!arriving) return;
    const status = auth.getUser() ? S.year.status : 'signed-out';
    if (status === 'signed-out') {
      arriving.setImages(backImages());   // the public channels stand in for their own year
      if (S.fallback.status === 'idle') startFallback();
    } else arriving.setImages(S.year.images);
    setPrimary({ ...continueAction(), disabled: !yearDone() });
    syncToasts();
    // The count, or why there isn't one, follows the progress toast. Once for each visit.
    if (status !== 'loading' && status !== 'idle' && !arriving.told) {
      arriving.told = true;
      ATK.Toast.show({ message: yearStatus({ ...S.year, status }), variant: 'info', duration: 8000 });
    }
  }

  // Updates the screen in place, so the lines and images aren't restarted by a redraw.
  let yearLoad = Promise.resolve();   // settles when the gathering has finished, well or badly
  function loadYear() {
    if (auth.getUser() && S.year.status === 'idle') yearLoad = gatherTheYear(auth.getUser());
    return yearLoad;
  }

  async function gatherTheYear(user) {
    const gen = ++yearGen;
    S.year = { status: 'loading', images: [], blocks: [], count: 0, capped: false };
    try {
      const result = await gatherYear({
        since: yearAgo(),
        isCancelled: () => gen !== yearGen,
        onProgress: (images, blocks) => { S.year.images = images; S.year.blocks = blocks; showYear(); },
        fetchPage: async (page) => {
          const body = await client.request(`/users/${encodeURIComponent(user.id)}/contents`, { type: 'Image', sort: 'created_at_desc', per: YEAR_PAGES.per, page });
          return { items: body?.data || [], totalPages: body?.meta?.total_pages };
        },
      });
      if (gen !== yearGen) return;
      S.year = { status: 'done', ...result };
    } catch (err) {
      if (gen !== yearGen) return;
      console.warn('arena-midwintering: couldn’t gather this year’s images', err);
      S.year = { ...S.year, status: 'error' };
    }
    showYear();
  }

  function forgetYear() {
    yearGen++;
    S.year = { status: 'idle', images: [], blocks: [], count: 0, capped: false };
  }

  function screenArriving() {
    arriving = createArriving({ lines: [
      'The ground lies cold now, whilst the days are short and dark.',
      'This is a time to look back, and understand what the year has shown you.',
      'Remember, the light is slowly returning…',
    ] });
    loadYear();
    return { content: [arriving.element], action: continueAction() };
  }

  /* ── Writing: private, held in memory only ────────────────── */
  let cleanups = [];   // timers and players belonging to the screen on show; render() runs them
  const keep = (view) => { cleanups.push(() => view.destroy()); return view; };

  // Their own images scattered behind the writing; signed out, the random ones from the public channels.
  let backScatter = null;
  const backImages = () => auth.getUser() ? shuffled(S.year.images)
    : S.fallback.images.map(b => ({ src: b.medium || b.url, src2x: b.medium2x }));
  function addScatter() {
    const view = createScatter();
    view.element.classList.add('arrive__scatter--behind');
    view.setImages(backImages());
    els.main.prepend(view.element);
    backScatter = view;
    cleanups.push(() => { view.destroy(); backScatter = null; });
  }

  function screenLookingBack() {
    loadYear();
    addScatter();
    if (!auth.getUser() && S.fallback.status === 'idle') queueMicrotask(startFallback);
    const box = keep(createFreewrite({
      value: S.back, label: 'What has brought you connection or joy this year?', placeholder: 'Write freely, whatever comes to mind. There’s no getting this wrong.',
      prompts: NUDGES.back, shown: S.prompts.back, onShown: (n) => { S.prompts.back = n; }, onInput: (v) => { S.back = v; S.saved = false; persist(); },
    }));
    return { content: [
      h('div', { className: 'panel' }, [
        h('h2', null, 'Let’s look back at the year that’s closing'),
        h('p', { className: 'lede' }, 'What has brought you connection or joy this year?'),
        box.element,
        h('p', { className: 'muted' }, 'When you carry on, this writing is sent to a robot oracle to find a few meaningful words in it.'),
      ]),
    ], action: continueAction() };
  }

  const shuffled = (list) => list.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);

  /* ── Your words, and the search that starts behind them ───── */
  let wordsView = null;                    // updates the screen in place while it is showing
  let wordsStatus = { busy: false, message: '' };
  let wordsGen = 0, searchGen = 0;

  async function requestWords() {
    const text = cleanReflection(S.back);
    if (text === S.wordsFrom && !wordsStatus.message) return;
    const gen = ++wordsGen;
    if (reflectionProblem(text)) {
      wordsStatus = { busy: false, message: S.words.some(Boolean) ? '' : 'Type three words of your own.' };
      return;
    }
    wordsStatus = { busy: true, message: 'Finding your words…' };
    try {
      const words = await requestSteeringWords(text);
      if (gen !== wordsGen) return;
      S.offered = words;
      S.words = words.slice(0, 3);
      S.wordsFrom = text;
      wordsStatus = { busy: false, message: '' };
      startSearch();
    } catch (err) {
      if (gen !== wordsGen) return;
      console.warn('arena-midwintering: words failed', err.kind || err);
      wordsStatus = { busy: false, failed: true, message: `${err.message} You can type three words of your own.` };
    }
    wordsView?.();
  }

  // Signed out: a handful from the public channels in channels.js, read-only. Asking again gives others.
  const fallbackMetas = new Map();   // channels already looked up, so 'Show me others' costs fewer requests
  let fallbackGen = 0;

  function forgetFallback() {
    fallbackGen++;
    S.fallback = { status: 'idle', images: [] };
  }

  async function startFallback() {
    if (auth.getUser() || S.fallback.status === 'loading') return;
    const gen = ++fallbackGen;
    const seen = new Set(S.fallback.images.map(b => b.id));   // not the same ones again
    S.fallback = { status: 'loading', images: [] };
    syncToasts();
    const { slugs } = channelSlugs(FALLBACK_CHANNELS);
    try {
      const images = await fetchFallbackImages(client, slugs, FALLBACK_COUNT, {
        metas: fallbackMetas,
        exclude: seen,
        isCancelled: () => gen !== fallbackGen,
        onProgress: (list) => { if (gen === fallbackGen) { S.fallback.images = list; backScatter?.setImages(backImages()); arriving?.setImages(backImages()); } },
      });
      if (gen !== fallbackGen) return;
      S.fallback = { status: 'done', images };
    } catch (err) {
      if (gen !== fallbackGen) return;
      console.warn('arena-midwintering: couldn’t get images from the public channels', err);
      S.fallback = { status: 'error', images: S.fallback.images };
    }
    if (onScreen('image')) render();
  }

  function forgetSearch() {
    searchGen++;
    S.search = { status: 'idle', key: '', images: [], message: '' };
  }

  // Their own images first, then everyone's. Free accounts can't search, so they get their own year: images that
  // mention the words, then a wide sample. With nothing of their own, the public channels stand in.
  async function findImages(words, isCancelled) {
    let mine = [], everyone = [], failure = null;
    try {
      everyone = (await searchWordImages(client, words)).lists;
      if (isCancelled()) return [];
      mine = (await searchWordImages(client, words, { scope: 'my', checkAccess: false })).lists;
    } catch (err) {
      failure = err;
      if (err.kind !== 'needsTier') console.warn('arena-midwintering: search failed; using their own year', err.kind || err);
    }
    await loadYear();
    if (isCancelled()) return [];
    const images = chooseImages({ year: S.year.blocks, words, mine, everyone });
    if (images.length || !failure) return images;
    if (failure.kind !== 'needsTier') throw failure;
    return fetchFallbackImages(client, channelSlugs(FALLBACK_CHANNELS).slugs, FALLBACK_COUNT, { metas: fallbackMetas, isCancelled });
  }

  // Runs as soon as the words are known, and again if one changes.
  async function startSearch() {
    if (!auth.getUser()) return;
    let words;
    try { words = cleanSearchWords(S.words); } catch (err) {
      forgetSearch();
      if (err.kind !== 'noWords') S.search = { status: 'error', key: '', images: [], message: err.message };
      return;
    }
    const key = words.join(' ');
    if (key === S.search.key && S.search.status !== 'error') return;
    const gen = ++searchGen;
    S.search = { status: 'loading', key, images: [], message: '' };
    syncToasts();
    try {
      const images = await findImages(words, () => gen !== searchGen);
      if (gen !== searchGen) return;
      S.search = { status: 'done', key, images, message: images.length ? '' : 'Nothing came back for those words. Try changing one.' };
    } catch (err) {
      if (gen !== searchGen) return;
      S.search = { status: 'error', key, images: [], message: err.message };
    }
    if (onScreen('image')) render();
  }

  function screenWords() {
    requestWords();
    // The other suggestions appear while one of the boxes is in use; picking one puts it in that box.
    let active = null;
    const offers = h('div', { className: 'word-offers', role: 'group', 'aria-label': 'Other words' });
    offers.addEventListener('focusout', (e) => { if (!inputs.includes(e.relatedTarget) && !offers.contains(e.relatedTarget)) { active = null; offer(); } });
    const suggestions = h('datalist', { id: 'word-list' });
    function offer() {
      const spare = unusedWords(S.offered, S.words);
      suggestions.replaceChildren(...spare.map(w => h('option', { value: w })));
      offers.hidden = active === null || !spare.length;
      offers.replaceChildren(...spare.map((word) => {
        const button = ATK.Button({ variant: 'secondary', size: 'sm', children: word, onClick: () => {
          if (active === null) return;
          S.words[active] = word;
          inputs[active].value = word;
          inputs[active].focus();
          startSearch();
          offer();
        } });
        button.addEventListener('mousedown', (e) => e.preventDefault());   // keep the box focused while clicking
        return button;
      }));
    }
    const inputs = S.words.map((word, i) => {
      const input = ATK.Input({ value: word, onInput: (e) => { S.words[i] = e.target.value; } });
      input.classList.add('word');
      input.style.setProperty('--word', i);
      input.setAttribute('aria-label', `Word ${i + 1}`);
      input.setAttribute('autocomplete', 'off');
      input.setAttribute('list', 'word-list');   // typing completes from the words on offer
      input.addEventListener('change', () => { startSearch(); offer(); });
      input.addEventListener('input', () => offer());   // a word deleted goes straight back on offer
      input.addEventListener('focus', () => { active = i; offer(); });
      // Put the offers away once focus has left the boxes and the offers themselves.
      input.addEventListener('focusout', (e) => { if (!inputs.includes(e.relatedTarget) && !offers.contains(e.relatedTarget)) { active = null; offer(); } });
      return input;
    });
    const status = h('p', { className: 'muted words__status', role: 'status' });
    const failure = h('div', null);
    wordsView = () => {
      inputs.forEach((input, i) => { input.value = S.words[i]; input.disabled = wordsStatus.busy; });
      status.textContent = wordsStatus.busy || wordsStatus.failed ? '' : wordsStatus.message;
      failure.replaceChildren(...(wordsStatus.failed && !wordsStatus.busy
        ? [errorWithRetry('No words yet', wordsStatus.message, 'Try again', () => { S.wordsFrom = ''; requestWords(); wordsView?.(); })] : []));
      offer();
      syncToasts();
      syncOnward();
    };
    wordsView();
    cleanups.push(() => { wordsView = null; });
    startSearch();
    return { content: [
      h('p', { className: 'lede' }, 'Three words for your year.'),
      h('div', { className: 'words' }, inputs),
      offers,
      suggestions,
      status,
      failure,
      h('p', { className: 'muted' }, 'Keep the ones that feel right to you. You can change them, if you want. Carry them forward as a reminder of what matters to you.'),
    ], action: continueAction() };
  }

  // Faint glimmers behind the writing, to carry the feeling through.
  function addAmbient(extra = '') {
    const player = createGlimmers({ colours: S.colours, seed: S.seed, blockUrl: '', label: '', paused: S.paused, chrome: false });
    const layer = h('div', { className: `ambient ${extra}`.trim(), 'aria-hidden': 'true' }, player.element);
    els.main.prepend(layer);
    cleanups.push(() => { player.destroy(); layer.remove(); });
  }

  function screenComingYear() {
    addAmbient();
    const box = keep(createFreewrite({
      value: S.ahead, label: 'What will good change look like?', placeholder: 'This is just for you. It won’t be posted.',
      prompts: NUDGES.ahead, shown: S.prompts.ahead, onShown: (n) => { S.prompts.ahead = n; }, onInput: (v) => { S.ahead = v; S.saved = false; persist(); },
    }));
    return { content: [
      h('div', { className: 'panel' }, [
        h('h2', null, 'Think about the coming year'),
        h('p', { className: 'lede' }, 'What will good change look like? What hopes do you hold?'),
        box.element,
        h('p', { className: 'muted' }, 'This never leaves your browser. You can save it at the end.'),
      ]),
    ], action: continueAction() };
  }

  /* ── Your image: paste a block or channel, then choose ────── */
  function describeSource(src) {
    if (src.kind === 'block') return `Block ${src.id}: ${src.meta.title || 'Untitled'}`;
    const n = src.meta.counts?.contents;
    return `${src.meta.title || src.slug}${n != null ? `: ${n} block${n === 1 ? '' : 's'}` : ''}`;
  }

  // New source means a new grid, and anything built from the old one is stale.
  function clearFromSource() {
    gridGen++;
    Object.assign(S, { source: null, sourceError: null, grid: [] });
    if (S.image?.own !== false) Object.assign(S, { image: null, colours: [] });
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

  // The box and its button, at the top of Your image.
  function sourceBox() {
    const input = ATK.Input({
      value: S.input,
      placeholder: 'Block link or number, channel slug or channel link',
      onInput: (e) => {
        S.input = e.target.value;
        // Editing the box means what was fetched no longer matches it. Clear what's below, leaving the box (and the cursor) alone.
        if (S.source || S.sourceError) {
          clearFromSource();
          const row = input.parentElement;
          while (row.nextSibling) row.nextSibling.remove();
          renderBar(continueAction());
        }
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
    const act = () => { if (fetching) return; S.input = input.value; fetchSource(); };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') act(); });
    return h('div', { className: 'source-row' }, [
      input,
      ATK.Button({ variant: 'secondary', children: fetching ? 'Fetching…' : 'Fetch', disabled: fetching, onClick: act }),
    ]);
  }

  /* ── Your image: the grid ─────────────────────────────────── */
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
    if (gridError) autoForward = false;
    if (onScreen('image')) render();
    if (S.grid.length === 1 && src.kind === 'block') selectImage(S.grid[0].block);
  }

  const nextFrame = () => new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));

  const isChosen = (block) => S.image?.block.id === block.id;

  // The link to the chosen image. Its words hold the place until there is one.
  const viewChosen = () => (S.image?.img
    ? extLink(S.image.block.blockUrl, 'View on Are.na ↗', `View ${S.image.block.title || 'this image'} on are.na (opens in new tab)`)
    : 'View on Are.na ↗');
  const choiceError = () => {
    const node = ATK.StatusMessage({ tone: 'error', label: 'Image', children: imageError });
    node.classList.add('image-error');
    return node;
  };

  // Shows which image is chosen without redrawing the screen: a redraw reloads every picture, and they flash.
  function syncChoice() {
    if (!onScreen('image')) return;
    els.pane.querySelectorAll('[data-block]').forEach((button) => {
      const on = String(S.image?.block.id) === button.dataset.block;
      button.setAttribute('aria-pressed', String(on));
      if (button.matches('.image-tile')) button.classList.toggle('is-picked', on);
      else button.closest('.atk-block')?.classList.toggle('is-selected', on);
    });
    const grid = els.pane.querySelector('.image-grid');
    grid?.classList.toggle('has-pick', !!grid.querySelector('.is-picked'));
    const refresh = els.pane.querySelector('.pick-refresh-all');
    if (refresh) refresh.disabled = refreshingAll || !!imageStatus;
    els.pane.querySelector('.image-error')?.remove();
    if (imageError) els.pane.querySelector('.image-actions')?.before(choiceError());
    const view = els.pane.querySelector('.image-view');
    view?.classList.toggle('is-waiting', !S.image?.img);
    view?.replaceChildren(viewChosen());
    renderBar(continueAction());
    syncToasts();
    syncUrl();
  }

  // own: from the pasted block or channel, not the word search.
  async function selectImage(block, own = true) {
    const chosen = { block, img: null, own };
    S.visiting = false;
    S.starsSeen = false;   // a new image is a new sky
    S.image = chosen;
    S.colours = [];
    imageStatus = 'Loading image…'; imageError = null;
    syncChoice();
    try {
      const img = await imageCache.get(block.original);
      if (S.image !== chosen) return;   // another image was chosen meanwhile
      imageStatus = 'Taking colours…';
      syncChoice();
      await nextFrame();                // let the message show before the (synchronous) extraction
      if (S.image !== chosen) return;
      const colours = extractColours(img);
      if (!colours.length) throw new Error('no colours found');
      chosen.img = img;
      S.colours = quantiseColours(colours);
      imageStatus = null;
      if (autoForward) {
        autoForward = false;
        return show('stars');
      }
    } catch (err) {
      console.error('arena-midwintering: image failed', err);
      if (S.image !== chosen) return;
      S.image = null;
      imageStatus = null;
      imageError = IMAGE_ERROR;
      autoForward = false;
    }
    syncChoice();
  }

  // Swapping the chosen image's slot means nothing is chosen any more.
  function dropSelectionIf(entry) {
    if (!S.image?.own || !isChosen(entry.block)) return;
    S.image = null; S.colours = []; imageStatus = null; imageError = null;
  }

  async function refreshSlot(i) {
    const entry = S.grid[i];
    if (!entry || entry.busy || refreshingAll || S.source?.kind !== 'channel') return;
    const gen = gridGen;
    entry.busy = true;
    if (onScreen('image')) render();
    try {
      const exclude = new Set(S.grid.map(e => e.block.id));
      const [block] = await fetchChannelImages(client, S.source.slug, 1, { meta: S.source.meta, exclude });
      if (gen !== gridGen) return;
      dropSelectionIf(entry);
      entry.block = block;
    } catch (err) {
      if (gen !== gridGen) return;
      imageError = `Couldn’t refresh that image: ${err.message}`;
    } finally {
      if (gen === gridGen) { entry.busy = false; if (onScreen('image')) render(); }
    }
  }

  async function refreshAll() {
    if (refreshingAll || S.source?.kind !== 'channel' || !S.grid.length) return;
    const gen = gridGen;
    refreshingAll = true;
    S.grid.forEach(e => { e.busy = true; });
    if (onScreen('image')) render();
    try {
      const exclude = new Set(S.grid.map(e => e.block.id));
      const blocks = await fetchChannelImages(client, S.source.slug, S.grid.length, { meta: S.source.meta, exclude });
      if (gen !== gridGen) return;
      blocks.forEach((block, n) => { dropSelectionIf(S.grid[n]); S.grid[n].block = block; });
    } catch (err) {
      if (gen !== gridGen) return;
      imageError = `Couldn’t refresh the images: ${err.message}`;
    } finally {
      if (gen === gridGen) { refreshingAll = false; S.grid.forEach(e => { e.busy = false; }); if (onScreen('image')) render(); }
    }
  }

  let shownSearch = '';

  function screenImage() {
    // Start the load after this render finishes, so loadGrid's own renders don't nest inside it.
    if (S.source && !S.grid.length && !gridLoading && !gridError) { gridLoading = true; queueMicrotask(loadGrid); }

    const tiles = S.grid.map((entry, i) => {
      const b = entry.block;
      const selected = isChosen(b);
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
        'data-block': String(b.id),
        disabled: entry.busy,
        onclick: () => selectImage(b),
      });
      cell.querySelector('img').after(select);
      if (selected) cell.classList.add('is-selected');
      if (entry.busy) cell.classList.add('is-busy');
      return cell;
    });

    const refreshAllButton = ATK.Button({ variant: 'secondary', children: refreshingAll ? 'Refreshing…' : 'Refresh all', disabled: refreshingAll || !!imageStatus, onClick: refreshAll });
    refreshAllButton.classList.add('pick-refresh-all');
    const refreshRow = S.source?.kind === 'channel' && S.grid.length && !gridLoading
      ? h('div', { className: 'pick-tools' }, [
        refreshAllButton,
        h('span', { className: 'muted' }, 'Hover an image to refresh just that one.'),
      ])
      : null;

    // The words float up, and the images fade in, the first time each set of results is seen.
    const set = auth.getUser() ? (S.search.status === 'done' ? S.search.key : '') : (S.fallback.status === 'done' ? S.fallback.images.map(b => b.id).join() : '');
    const fresh = !!set && shownSearch !== set;
    if (fresh) shownSearch = set;

    const words = S.words.map(w => w.trim()).filter(Boolean);
    const signedIn = !!auth.getUser();
    if (!signedIn && S.fallback.status === 'idle') queueMicrotask(startFallback);
    const pool = signedIn ? S.search.images : S.fallback.status === 'loading' ? [] : S.fallback.images;
    const found = pool.map((b, i) => {
      const picked = isChosen(b);
      const tile = h('button', {
        'data-block': String(b.id),
        type: 'button', className: `image-tile${picked ? ' is-picked' : ''}`, 'aria-pressed': String(picked),
        'aria-label': b.title || `Image ${i + 1}`, onclick: () => selectImage(b, false),
      }, h('img', { src: safeUrl(b.url), alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }));
      if (safeUrl(b.medium) && safeUrl(b.medium2x)) tile.firstChild.srcset = `${safeUrl(b.medium)} 1x, ${safeUrl(b.medium2x)} 2x`;
      tile.style.setProperty('--tile', i);
      return tile;
    });
    const anyPicked = pool.some(isChosen);

    const searchNote = !signedIn ? (S.fallback.status === 'done' ? 'People saved and shared these images on Are.na.' : '')
      : S.search.status === 'idle' ? 'Add three words on the last screen to see images here.'
      : '';
    let searchError = null;
    if (!signedIn && S.fallback.status === 'error') {
      searchError = errorWithRetry('No images', 'Couldn’t reach the public channels just now. You can paste a block or channel of your own below.', 'Try again', () => { S.fallback.status = 'idle'; startFallback(); });
    } else if (signedIn && S.search.status === 'error') {
      searchError = errorWithRetry('No images', S.search.message, 'Try again', () => { startSearch(); });
    } else if (signedIn && S.search.status === 'done' && !S.search.images.length) {
      searchError = errorWithRetry('No images', S.search.message, 'Change your words', () => go('words'));
    }
    if (auth.getUser() && S.search.status === 'idle') startSearch();

    const own = h('details', { className: 'own-image' }, [
      h('summary', null, 'Use a block or channel of your own'),
      h('div', { className: 'own-image__body' }, [
        h('p', { className: 'muted' }, 'Paste a link to an Are.na image block or channel to use.'),
        sourceBox(),
        S.sourceError ? ATK.StatusMessage({ tone: 'error', label: 'Couldn’t read that', children: S.sourceError }) : null,
        S.source ? ATK.StatusMessage({ tone: 'success', children: describeSource(S.source) }) : null,
        gridError ? ATK.StatusMessage({ tone: 'error', label: 'No images', children: gridError }) : null,
        gridError ? ATK.Button({ variant: 'secondary', children: 'Try again', onClick: () => { gridError = null; render(); } }) : null,
        refreshRow,
        tiles.length ? h('div', { className: 'pick-grid', role: 'group', 'aria-label': 'Images to choose from' }, tiles) : null,
      ].filter(Boolean)),
    ]);
    // Open it when it is the only way to choose, or is in use.
    own.open = S.ownOpen || !!S.source || !!S.sourceError || S.search.status === 'error' || (!signedIn && S.fallback.status === 'error');
    own.addEventListener('toggle', () => { S.ownOpen = own.open; });

    const prompt = h('p', { className: `lede image-prompt${fresh ? ' is-arriving' : ''}` }, 'Which image chimes with how you feel in this moment?');
    const withTiles = (el, n) => { el.style.setProperty('--tiles', n); return el; };
    withTiles(prompt, found.length);

    const content = [
      words.length ? h('p', { className: `chosen-words${fresh ? ' is-arriving' : ''}` }, words.map(w => h('span', null, w))) : null,
      prompt,
      searchNote ? withTiles(h('p', { className: `muted${fresh ? ' image-prompt is-arriving' : ''}`, role: 'status' }, searchNote), found.length) : null,
      searchError,
      found.length ? h('div', { className: `image-grid${anyPicked ? ' has-pick' : ''}${fresh ? ' is-arriving' : ''}`, role: 'group', 'aria-label': 'Images to choose from' }, found) : null,
      imageError ? choiceError() : null,
      // Next joins this row (syncOnward). The link holds its place until an image is chosen.
      h('div', { className: 'image-actions' }, [
        !signedIn && S.fallback.status !== 'idle' ? ATK.Button({ variant: 'secondary', children: 'Show me others', disabled: S.fallback.status === 'loading', onClick: () => { S.fallback.status = 'idle'; startFallback(); } }) : null,
        h('p', { className: `muted image-view${S.image?.img ? '' : ' is-waiting'}` }, viewChosen()),
      ].filter(Boolean)),
      own,
    ].filter(Boolean);
    return { content, action: continueAction() };
  }

  /* ── Stars ─────────────────────────────────────── */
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

  // Keep the address bar in step with what is on screen: the whole state on Stars, only the theme elsewhere.
  function syncUrl() {
    const showing = onScreen('stars') && S.image && S.colours.length;   // Copy your link on Sent builds its own
    const search = serialiseState(showing
      ? { block: S.image.block.id, seed: S.seed, colours: S.colours, full: fullView, theme: currentTheme() }
      : { theme: currentTheme() });
    try { history.replaceState(null, '', location.pathname + search + location.hash); } catch (err) { /* a sandboxed frame may refuse */ }
  }

  // The link that brings these glimmers back.
  const keepsakeLink = () => location.href.split(/[?#]/)[0] + serialiseState({ block: S.image.block.id, seed: S.seed, colours: S.colours, full: true, theme: currentTheme() });   // full: the stars on their own

  async function copyLink() {
    const link = keepsakeLink();
    try {
      await navigator.clipboard.writeText(link);
      ATK.Toast.show({ message: 'Link copied.', variant: 'success', duration: 3000 });
    } catch (err) {
      inlineError('Couldn’t copy it. The link is in your address bar.');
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
      inlineError('Couldn’t make the image. Try again.');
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
        h('p', { className: 'muted' }, 'It takes under a minute here, and the page may feel slow meanwhile.'),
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
        inlineError('Couldn’t make the GIF. The PNG still works.');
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

  // The glimmers fill the screen. Downloads live on Sent.
  // The are.na mark and the block's address, as on the saved picture, but a link.
  function creditLink(block) {
    const url = safeUrl(block.blockUrl);
    if (!url) return null;
    const ns = 'http://www.w3.org/2000/svg';
    const mark = document.createElementNS(ns, 'svg');
    mark.setAttribute('viewBox', '0 0 13 8');
    mark.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', LOGO_PATH_D);
    mark.append(path);
    const a = h('a', { className: 'stars-credit', href: url, target: '_blank', rel: 'noopener', 'aria-label': viewLabel(block) });
    a.append(mark, url.replace(/^https?:\/\/(www\.)?/, ''));
    return a;
  }

  function screenStars() {
    const block = S.image.block;
    let fsButton = null;
    const player = glimmers = createGlimmers({
      colours: S.colours,
      seed: S.seed,
      blockUrl: block.blockUrl,
      label: glimmersLabel(block),
      paused: S.paused,
      staged: !S.starsSeen && !fullView && !S.visiting,   // the first time: blank, then the sky arrives with the breaths
      entrance: { spread: tokenMs('--mw-star-spread', 8000) / 1000, fade: tokenMs('--mw-star-fade', 4000) / 1000 },
      credit: fullView ? 'always' : 'fullscreen',
      backdrop,
      onFullscreen: (on) => { if (fsButton) fsButton.textContent = on ? 'Exit full screen' : 'Full screen'; },
    });
    player.element.classList.add('stars-sky');

    const shuffleButton = ATK.Button({
      variant: 'ghost', size: 'sm', children: 'Shuffle',
      onClick: () => { S.seed = Math.floor(Math.random() * 1e9); player.setSeed(S.seed); syncUrl(); },
    });
    if (document.fullscreenEnabled) {
      fsButton = ATK.Button({ variant: 'ghost', size: 'sm', children: 'Full screen', onClick: () => player.toggleFullscreen() });
    }
    glimmersLink = creditLink(block);
    if (fullView) {
      addFullViewControls(player, () => {
        S.paused = !S.paused;
        player.setPlaying(!S.paused);
      });
    }

    const content = [
      h('h2', { className: 'visually-hidden' }, 'Your glimmers'),
      player.element,
      h('div', { className: 'stars-foot' }, [glimmersLink].filter(Boolean)),
    ];
    // Only blur draws the picture. A bookmark has to fetch it first.
    if (backdrop === 'blur') {
      if (S.image.img) player.setImage(S.image.img);
      else if (block.original) imageCache.get(block.original).then(img => player.setImage(img)).catch(() => {});
    }
    const tools = [shuffleButton, fsButton].filter(Boolean);
    if (S.visiting) return { content, tools, action: continueAction() };

    const ritual = keep(createStarsRitual({
      words: S.words.map(w => w.trim()).filter(Boolean),
      phrases: phrasesFrom(S.back, 3),
      done: S.starsSeen,
      onStage: (what) => { if (what === 'background') player.revealBackdrop(tokenMs('--mw-breath-beat', 4000) / 1000); else player.startStars(); },
      onDone: () => { S.starsSeen = true; if (onScreen('stars')) setPrimary(continueAction()); },
    }));
    content.push(ritual.element);
    return { content, tools, action: S.starsSeen ? continueAction() : null };
  }

  /* ── Your wish, Ready to send, Sent ───────────────────────── */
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
  const bookmarkLink = () => OAUTH.liveOrigin + OAUTH.livePath + serialiseState({ block: S.image.block.id, seed: S.seed, colours: S.colours, full: true });
  const postFields = () => ({
    blockId: S.image.block.id, blockTitle: S.image.block.title, blockUrl: S.image.block.blockUrl,
    bookmarkUrl: bookmarkLink(), seed: S.seed, colours: S.colours, wish: S.wish, words: S.words,
    toolUrl: OAUTH.liveOrigin + OAUTH.livePath, channelUrl: safeUrl(MIDWINTERING_CONFIG.wishesUrl),
  });

  let postChannel = null;       // { id, slug, title } once looked up
  let postProgress = null;      // the live Progress while posting
  let postCancel = null;
  let postStage = '';           // the progress toast while posting

  function screenWish() {
    const counter = h('p', { className: 'muted wish-counter', 'aria-live': 'polite' });
    const count = () => {
      const n = Array.from(S.wish).length;
      counter.textContent = n >= LIMITS.wish * 0.8 ? `${n} of ${LIMITS.wish}` : '';
    };
    const wish = ATK.Textarea({ rows: 6, value: S.wish, onInput: (e) => { S.wish = e.target.value; S.saved = false; persist(); count(); } });
    wish.maxLength = LIMITS.wish;
    wish.classList.add('freewrite__box');
    wish.placeholder = auth.getUser() ? COPY.wishPlaceholder : COPY.wishPlaceholderSignedOut;
    wish.setAttribute('aria-label', COPY.wishQuestion);
    count();
    // Set out like the other writing screens, so the question and the typing are the same size.
    return { content: [
      h('div', { className: 'panel' }, [
        h('h2', null, 'Hope for the turning year'),
        h('p', { className: 'lede' }, COPY.wishQuestion),
        wish,
        h('div', { className: 'wish-note' }, [
          h('p', { className: auth.getUser() ? 'reassure' : 'muted' }, auth.getUser() ? COPY.wishHint : COPY.wishHintSignedOut),
          counter,
        ]),
      ]),
    ], action: continueAction() };
  }

  // A moving (GIF) or still (PNG) square of the finished piece.
  function finishedPreview() {
    const block = S.image.block;
    const player = glimmers = createGlimmers({ colours: S.colours, seed: S.seed, blockUrl: block.blockUrl, label: glimmersLabel(block), paused: S.format === 'png' || S.paused });
    player.element.classList.add('post-card__picture');
    return player;
  }

  const formatChoice = (value, label) => ATK.Radio({ label, value, name: 'format', checked: S.format === value,
    onChange: (v) => { S.format = v; render(); els.pane.querySelector(`input[value="${v}"]`)?.focus(); } });

  // Read-only visitors have nothing to post, so they get the piece to keep.
  function screenKeep() {
    const block = S.image.block;
    const player = finishedPreview();
    const out = [
      h('h2', null, 'Yours to keep'),
      player.element,
      h('div', { className: 'glimmers-tools' }, [
        ATK.Button({ variant: 'primary', children: 'Download GIF', onClick: () => downloadGif(player, block) }),
        ATK.Button({ variant: 'secondary', children: 'Download PNG', onClick: () => downloadPng(player, block) }),
      ]),
      h('p', { className: 'muted' }, 'The GIF moves and is about 13 MB. The PNG is a still.'),
    ];
    if (S.signInError) out.push(ATK.StatusMessage({ tone: 'error', label: 'Couldn’t sign in', children: ` ${S.signInError}` }));
    return { content: out, action: { label: 'Finish →', plain: true, onClick: () => { S.finished = true; show('sent'); } } };
  }

  function screenReady() {
    if (S.posting) return screenPosting();
    if (!auth.getUser()) return screenKeep();
    const channelName = h('strong', null, postChannel?.title || POST_CHANNEL);
    if (!postChannel) {
      resolveChannel(client, POST_CHANNEL).then((c) => { postChannel = c; channelName.textContent = c.title; }).catch(() => {});
    }
    const f = postFields();
    const player = finishedPreview();
    // Laid out like a block on are.na: the picture, then its title and description as they'll read there.
    const description = descriptionParts(f).map(parts => h('p', null, parts.map(x => (typeof x === 'string' ? x : extLink(x.url, x.text)))));

    const out = [
      h('h2', null, 'Ready to send'),
      h('article', { className: 'post-card' }, [
        player.element,
        h('div', { className: 'post-card__text' }, [h('h3', null, postTitle(f)), ...description]),
      ]),
      h('div', { className: 'post-row' }, [
        h('fieldset', { className: 'wish-format' }, [
          h('legend', { className: 'visually-hidden' }, 'Post as'),
          formatChoice('gif', 'GIF, moving'),
          formatChoice('png', 'PNG, still'),
        ]),
        h('p', null, ['to ', channelName]),
      ]),
      h('p', { className: 'muted' }, S.format === 'gif'
        ? 'The GIF is about 13 MB, so it takes a little while to make and send.'
        : 'The PNG is much quicker to send. Its source link opens the moving version.'),
    ];
    if (S.postError) {
      out.push(ATK.StatusMessage({ tone: 'error', label: 'Couldn’t post', children: ` ${S.postError}` }));
      out.push(h('div', { className: 'glimmers-tools' }, [
        ATK.Button({ variant: 'secondary', children: `Download ${S.format.toUpperCase()}`, onClick: downloadInstead }),
        ATK.Button({ variant: 'secondary', children: 'Copy wish', onClick: copyWish }),
      ]));
    }
    out.push(
      h('div', { className: 'text-links' }, [
        textButton('Change my wish', () => go('wish')),
        textButton('Finish without sending', () => { S.finished = true; show('sent'); }),
      ]),
      h('p', { className: 'reassure' }, 'Send it out posts this, in public on are.na. Nothing else you’ve written goes with it.'),
    );

    // Checked once per token; a read-only token is caught here, before anything is uploaded.
    const shown = renderCount;
    auth.ensureWrite().then((ok) => {
      if (ok !== false || shown !== renderCount) return;
      primaryButton.disabled = true;
      onward.remove();
      els.pane.append(ATK.StatusMessage({ tone: 'error', label: 'Read-only token', children: ' This token can’t write. Sign in with are.na, or connect one with the write scope ticked.' }));
    }).catch(() => {});
    return { content: out, action: { label: 'Send it out', onClick: doPost } };
  }

  function screenPosting() {
    return { content: [
      h('h2', null, 'Sending'),
      postProgress,
      postCancel ? ATK.Button({ variant: 'secondary', children: 'Cancel', onClick: () => postCancel() }) : null,
    ].filter(Boolean), action: { label: 'Sending…', disabled: true } };
  }

  function saveWriting() {
    const text = writingDocument({ back: S.back, words: S.words, ahead: S.ahead, wish: S.wish || S.sentWish });
    saveBlob(new Blob([text], { type: 'text/markdown' }), `midwintering-${new Date().getFullYear()}.md`);
    S.saved = true;
  }

  // All their notes, with the stars they made. The words go under the title, so they aren't a section too.
  async function savePdf(player) {
    const words = S.words.map(w => w.trim()).filter(Boolean).join(', ');
    try {
      await document.fonts?.ready;
      const blob = await keepsakePdf({
        date: longDate(new Date()), words,
        sections: writingSections({ back: S.back, ahead: S.ahead, wish: S.wish || S.sentWish }),
        picture: player.snapshot(1200),
        fontFamily: getComputedStyle(document.documentElement).getPropertyValue('--font-sans').trim() || undefined,
      });
      saveBlob(blob, `midwintering-${new Date().getFullYear()}.pdf`);
      S.saved = true;
    } catch (err) {
      console.warn('arena-midwintering: couldn’t make the PDF', err);
      inlineError('Couldn’t make the PDF. Try saving it as text instead.');
    }
  }

  // The sky behind fades back to the page colour; a small one stays, to keep.
  function screenSent() {
    const p = S.posted;
    const block = S.image.block;
    const signedIn = !!auth.getUser();
    addAmbient('is-leaving');
    const player = glimmers = createGlimmers({ colours: S.colours, seed: S.seed, blockUrl: block.blockUrl, label: glimmersLabel(block), paused: S.paused });
    const wrote = hasWriting({ back: S.back, ahead: S.ahead, wish: S.wish || S.sentWish });
    const wishes = safeUrl(MIDWINTERING_CONFIG.wishesUrl);

    const linkButton = (href, label, variant) => {
      const a = h('a', { className: `atk-btn atk-btn--${variant}`, href, target: '_blank', rel: 'noopener' }, label);
      return a;
    };
    const main = [
      p && safeUrl(p.url) ? linkButton(safeUrl(p.url), 'See your block on are.na', 'primary') : null,
      wishes && (p || signedIn) ? linkButton(wishes, 'See everyone’s wishes', 'secondary') : null,
    ].filter(Boolean);
    const more = [
      document.fullscreenEnabled ? textButton('Watch full screen', () => player.toggleFullscreen()) : null,
      textButton('Download PNG', () => downloadPng(player, block)),
      textButton('Download GIF', () => downloadGif(player, block)),
      wrote ? textButton('Save your notes (PDF)', () => savePdf(player)) : null,
      wrote ? textButton('Save your notes (text)', saveWriting) : null,
    ].filter(Boolean);

    const copy = h('button', { type: 'button', className: 'copy-link__button', 'aria-label': 'Copy your link' });
    copy.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 5.5h8v8h-8zM3 10.5h-.5v-8h8V3" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';
    copy.addEventListener('click', copyLink);
    const url = keepsakeLink();

    // Midwintering's own footer: the toolkit's standard paragraphs say data only goes to are.na, which isn't true here.
    const about = h('footer', { className: 'atk-footer' }, [
      h('h2', { className: 'atk-footer__title' }, 'About'),
      h('p', null, 'Midwintering reads from are.na and sends your “looking back” writing to an AI service to find three words. Only the wish you choose to share is posted. We use no analytics.'),
      h('p', null, [
        '‘Glimmers’ were first proposed by ', extLink('https://www.rhythmofregulation.com/glimmers', 'Deb Dana'),
        '. Some of the questions in Midwintering are adapted from ', extLink('https://yearcompass.com/', 'YearCompass'),
        '. More in ', h('a', { href: 'arena-midwintering-about.html', target: '_blank', rel: 'noopener' }, 'About and privacy'), '.',
      ]),
      h('p', null, [
        'Midwintering is built on the ', extLink('https://www.are.na/developers', 'Are.na API'),
        ' by ', extLink('https://www.mildlydiverting.com/', 'Kim Plowright'), '. ',
        h('em', null, 'It is not affiliated with or endorsed by Are.na.'),
      ]),
    ]);
    return { content: [
      h('div', { className: 'panel panel--together' }, [
        h('h2', null, p ? 'You sent your hope out into the dark' : 'Yours to keep'),
        p ? ATK.StatusMessage({ tone: 'success', children: ` Your glimmers and your wish are on are.na${p.channelTitle ? `, in ${p.channelTitle}` : ''}, among everyone else’s.` }) : null,
        main.length ? h('div', { className: 'glimmers-tools' }, main) : null,
        h('p', null, 'Your glimmers are yours. Come back any time with your link to watch them fall, or leave them running full screen.'),
        player.element,
        h('div', { className: 'copy-link' }, [h('a', { href: url, className: 'copy-link__url', target: '_blank', rel: 'noopener' }, url), copy]),
        h('div', { className: 'text-links' }, more),
      ].filter(Boolean)),
      // The footer, with the credits, appears only here.
      about,
    ], action: null };
  }

  async function downloadInstead() {
    try {
      const file = await makeFile(S.format, {});
      if (file) saveBlob(file.blob, file.filename);
    } catch (err) {
      inlineError('Couldn’t make the file. Try again.');
    }
  }

  async function copyWish() {
    try {
      await navigator.clipboard.writeText(cleanText(S.wish, LIMITS.wish));
      ATK.Toast.show({ message: 'Wish copied.', variant: 'success', duration: 3000 });
    } catch (err) {
      inlineError('Couldn’t copy it. Select the text and copy it by hand.');
    }
  }

  // A button that reads as a link, for the quieter choices.
  const textButton = (label, onClick) => {
    const b = h('button', { type: 'button', className: 'flow-link text-link' }, label);
    b.addEventListener('click', onClick);
    return b;
  };

  // fetch can't report an upload's progress, so the PUT goes through XMLHttpRequest.
  const putWithProgress = (onProgress) => (url, { method, headers, body }) => new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded, e.total); };
    xhr.onload = () => resolve({ ok: xhr.status >= 200 && xhr.status < 300, status: xhr.status });
    xhr.onerror = () => reject(new Error('network error'));
    xhr.send(body);
  });

  async function doPost() {
    let cancelled = false;
    S.postError = null;
    S.posting = true;
    postProgress = ATK.Progress({ label: 'Getting ready…' });
    postCancel = S.format === 'gif' ? () => { cancelled = true; } : null;
    render();
    try {
      const file = await makeFile(S.format, { onProgress: (p) => postProgress.update(p), isCancelled: () => cancelled });
      if (!file) return;   // cancelled
      postCancel = null;
      render();
      postStage = 'Uploading…';
      syncToasts();
      postProgress.update({ label: 'Uploading…', value: null, detail: '' });
      const channel = postChannel || await resolveChannel(client, POST_CHANNEL);
      postChannel = channel;
      const block = await postGlimmers({
        client, blob: file.blob,
        fetchImpl: putWithProgress((sent, total) => postProgress.update({ label: 'Uploading…', value: sent, max: total, detail: `${(sent / 1048576).toFixed(1)} of ${(total / 1048576).toFixed(1)} MB` })), filename: file.filename, contentType: file.contentType,
        channel: channel.id, fields: postFields(),
        onStage: (stage) => {
          postStage = stage === 'create' ? 'Making the block…' : 'Uploading…';
          syncToasts();
          postProgress.update({ label: postStage, value: null, detail: '' });
        },
      });
      S.posted = { url: blockLinkFor(block), channelTitle: channel.title };
      S.sentWish = S.wish;
      S.saved = false;
      S.wish = '';   // the wish is kept only until it is posted
      persist();
    } catch (err) {
      console.error('arena-midwintering: post failed', err);
      S.postError = err instanceof PostError ? err.message : 'Something went wrong. Nothing was posted.';
    } finally {
      postCancel = null;
      postStage = '';
      S.posting = false;
      if (S.posted) show('sent'); else render();
    }
  }

  /* ── Signing in with are.na ───────────────────────────────── */
  // The redirect leaves the page, so the glimmers link and the wish wait in sessionStorage for the length of the trip.
  async function signIn() {
    S.signInError = '';
    try {
      const glimmersMade = S.image && S.colours.length;   // signing in from the header can happen before there are any
      const saved = {
        search: serialiseState(glimmersMade ? { block: S.image.block.id, seed: S.seed, colours: S.colours, theme: currentTheme() } : { theme: currentTheme() }),
        wish: S.wish, format: S.format,
      };
      location.assign(await beginSignIn({ loc: location, cryptoImpl: crypto, session: sessionStorage, saved }));
    } catch (err) {
      console.error('arena-midwintering: sign-in failed to start', err);
      S.signInError = 'Couldn’t start signing in. Try again, or connect a token instead.';
      closeConnect();
      if (onScreen('welcome') || onScreen('ready')) render(); else inlineError(S.signInError);
    }
  }

  // Comes back from are.na: restore any glimmers, then finish the exchange. With glimmers, even a failure returns to Ready to send.
  async function finishSignIn(callback) {
    const pending = takePending(sessionStorage);
    try { history.replaceState(null, '', location.pathname); } catch (err) { /* a sandboxed frame may refuse */ }
    const saved = pending?.saved || {};
    if (typeof saved.wish === 'string') S.wish = saved.wish;
    if (saved.format === 'png') S.format = 'png';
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
    if (failure) S.signInError = describeSignInError(failure);
    const next = screenAfterSignIn(restored, !failure);
    if (next !== S.screen || failure) show(next);
  }

  /* ── Render ───────────────────────────────────────────────── */
  const SCREEN_VIEWS = {
    welcome: screenWelcome, arriving: screenArriving, 'looking-back': screenLookingBack, words: screenWords,
    image: screenImage, stars: screenStars, 'coming-year': screenComingYear, wish: screenWish, ready: screenReady, sent: screenSent,
  };
  let renderCount = 0;
  let shownScreen = null;
  const crumbHere = h('li', { 'aria-current': 'page' });

  function render() {
    renderCount++;
    stopGlimmers();
    cleanups.forEach(done => done());
    cleanups = [];
    arriving?.destroy();
    arriving = null;
    const { content, action, tools = [] } = SCREEN_VIEWS[S.screen]();
    els.pane.replaceChildren(...content);
    barTools.replaceChildren(...tools);
    renderBar(action);
    syncToasts();
    showYear();
    crumbHere.textContent = screenLabel(S.screen);
    // Fade in only when the screen changes, not when it redraws. CSS turns the fade off for reduced motion.
    if (S.screen !== shownScreen) {
      shownScreen = S.screen;
      els.main.scrollTop = 0;
      els.pane.classList.remove('is-entering');
      void els.pane.offsetWidth;   // restart the animation
      els.pane.classList.add('is-entering');
    }
    syncUrl();
  }

  /* ── Header and Connect ───────────────────────────────────── */
  // Connecting is optional here: it is only needed for private channels (and, later, for posting).
  let connectModal = null;
  const account = ATK.AccountMenu({ onConnect: () => openConnect(), onDisconnect: () => auth.disconnect() });
  const auth = createAuthStep({
    client,
    storageKey: TOKEN_KEY,   // midwintering's own key; the toolkit's arena_toolkit_pat is left alone
    onChange: (user) => {
      account.setUser(user);
      postChannel = null;
      forgetYear();
      forgetSearch();
      forgetFallback();
      if (user) { S.signInError = ''; closeConnect(); }
      if (onScreen('welcome') || onScreen('arriving') || onScreen('image') || onScreen('wish') || (onScreen('ready') && !S.posting)) render();
    },
  });

  // ?check=channels: is every channel in channels.js still public, and does it give back an image? Reads only.
  if (new URLSearchParams(location.search).get('check') === 'channels') {
    const { slugs, invalid } = channelSlugs(FALLBACK_CHANNELS);
    if (invalid.length) console.warn('channels.js: not channel links:', invalid);
    console.log(`channels.js: checking ${slugs.length} channels. This takes a minute or so, because are.na limits reads when you aren't signed in.`);
    checkChannels(client, slugs, { onResult: (r) => console.log(`channels.js: ${r.ok ? 'OK' : 'PROBLEM'} ${r.slug}${r.ok ? ` (${r.images} blocks)` : `: ${r.problem}`}`) }).then((rows) => {
      const bad = rows.filter(r => !r.ok);
      console.log(bad.length ? `channels.js: ${bad.length} of ${rows.length} need attention` : `channels.js: all ${rows.length} are public and have images`);
    });
  }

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
        h('li', null, 'Midwintering'),
        crumbHere,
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
    S.image = { block: placeholder, img: null, own: true };
    S.visiting = true;
    show('stars');
    try {
      const meta = await fetchBlock(client, state.block);
      if (S.image?.block !== placeholder) return;   // the person has moved on
      const block = imageFromBlock(meta, '');
      S.source = { kind: 'block', id: state.block, meta };
      S.image.block = block;
      S.grid = [{ block, busy: false }];
      refreshGlimmersLabels();
      if (onScreen('image') || (onScreen('ready') && !S.posting) || (backdrop === 'blur' && onScreen('stars'))) render();
    } catch (err) {
      console.warn('arena-midwintering: couldn’t read the block for its title', err);
    }
  }

  // Writing lives only in this page, so check before it is closed or left (signing in leaves it too).
  window.addEventListener('beforeunload', (e) => {
    if (!S.saved && hasWriting({ back: S.back, ahead: S.ahead })) { e.preventDefault(); e.returnValue = ''; }
  });

  const callback = parseCallback(location.search);   // are.na sending someone back after sign-in
  const initial = callback.kind === 'none' ? parseState(location.search) : { kind: 'empty' };   // read before the first render rewrites the address
  mountHeader();
  mountBar();
  // Toasts sit just above the bottom bar, whatever its height (it wraps on a phone).
  if (window.ResizeObserver) new ResizeObserver(() => document.documentElement.style.setProperty('--mw-bar-height', `${els.bar.offsetHeight + (document.querySelector('.mw-foot')?.offsetHeight || 0)}px`)).observe(els.bar);
  render();
  auth.restore();

  if (callback.kind !== 'none') {
    finishSignIn(callback);
  } else if (initial.kind === 'invalid') {
    S.sourceError = 'That link couldn’t be read. Add an image block or a channel to begin.';
    show('image');
  } else if (initial.kind === 'block') {
    // ?block=<id> fetches that block and goes straight on to Stars; if that fails, Your image says why.
    if (initial.seed != null) S.seed = initial.seed;
    S.input = initial.block;
    show('image');
    fetchSource();
    autoForward = true;   // after fetchSource, whose first step clears it
  } else if (initial.kind === 'bookmark') {
    startFromBookmark(initial);
  }
})();
