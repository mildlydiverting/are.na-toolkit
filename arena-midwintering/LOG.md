# arena-midwintering: build log

Newest last. Branch `arena-midwintering`, off `arena-palette-v2`. Plan: `arena-midwintering-build-plan.md`. Sessions so far: 28 November 2026 (Sonnet 5.5).

## 28 November 2026

### Phase 0: promote shared code (committed)

Moved without changing logic; each module's tests went with it.

| From `arena-palette/src/` | To |
|---|---|
| `arena-fetch.js`, `parse-input.js`, `escape.js` | `shared/api/` |
| `extract.js` | `shared/colour/extract.js` |
| `third_party/color-thief.js` + licence | `shared/third_party/` |
| `LOGO_PATH_D`, `drawLogoOnCanvas`, `drawChrome`, `ASTERISK_PATH_D`, `pngRandom`, `pngHashString` (cut from `exports/png.js`) | `shared/colour/stars.js` |

- `extract.js` no longer imports palette's `storage.js`; it has its own exported `EXTRACT_DEFAULTS`.
- `drawChrome` already took separate logo and text colours (default black), so no "ink" parameter was needed.
- Checked by diffing palette's built page before and after: only the moved blocks and the `extractPalette` default differ. `npm test` passed (37 files, 472 tests).
- **Mistake, fixed:** I told Kim to run `build.js --docs`, which replaced `docs/arena-palette.html` (the live, older build) with the unreleased v2 build, a ~6,000-line change. She restored it and amended the commit. `docs/` for palette changes only when palette v2 ships.

### Promotions that followed (second commit)

- `colour.js` (+ test) to `shared/colour/`. Kim asked me to check the palette plans first. The v2 plan (§9) said "nothing from `colour.js` goes shared", but that predates midwintering, `colour.js` no longer uses culori, and it is four small pure functions. `ramps.js` and culori stay in palette.
- `image-cache.js` (+ test) to `shared/api/`, because midwintering needs `loadImageElement`.
- `extract.js` now imports `rgbToHex` from `./colour.js` instead of relying on a global.

### Phase 1: skeleton, Source, Pick image (committed)

- `arena-midwintering/`: `build.js`, `src/index.html`, `app.js`, `styles.css`, `colours.js` (+ test), `README.md`, `NOTES.md`.
- Source: one input (block link or number, channel slug or link), `?block=<id>` starts from a block. Optional token via the shared `auth-step` in a Connect modal (header `AccountMenu`).
- Pick image: 12 random images from a channel with Refresh per slot and Refresh all (no Lock). A lone block skips Pick.
- Extraction runs when an image is chosen: 10 base colours at `quality: 'hi'` plus 6 semantic swatches, kept in `S.colours`. A cross-origin failure shows one message and lets the person choose another.
- Layout change at Kim's request: one button on its own line below the input, right aligned, normal size. It reads Fetch, then becomes Continue → once something has been fetched. Editing the input resets it.
- Kim checked it in a browser: it works.

### Phase 2: drift engine (built; commit and maths review pending)

- `src/drift.js`: `driftField`, `starAt`, `copiesFor`, the `DRIFT` constants. `src/drift.test.js`: 22 tests (determinism, loop closure, whole-number laps and cycles, depth ordering, star counts, sizes and coverage, odd input).
- Speeds with the plan's values: 12 s, 8 s and 6 s to cross the canvas (`LAPS` 2, 3, 4 over `T` = 24 s).
- Not yet included in `index.html`; Phase 3 adds it after `shared/colour/stars.js`.
- The plan has Opus reviewing the maths. That has not happened.

### Decisions taken in passing

- Depth from size rank, share normalisation across all 16 colours, symmetric star count on tall and wide canvases, depth 0.5 for a lone colour (all recorded in `NOTES.md`).
- Tests that Vitest can't run here were run under plain Node with a tiny stand-in for `describe`/`it`/`expect`, kept outside the repo.
- Temporary files I left in `src/` were removed once Kim approved deletion for the session.

### Open from this session

- Pick flashes briefly for a single block before moving on (Kim's note; revisit).
- Extraction speed at `quality: 'hi'` on large originals is unmeasured.
- Palette docs (`CONTEXT.md`, `README.md`) still mention `third_party/` and files that have moved; not updated.
- `AGENTS.md` tool table not yet updated (Phase 7).

### Phase 3: canvas, and the Pick flash (built; Kim to preview and commit)

- Pick flash: a lone block now stays on Source while its image loads (input and button disabled, status shown), then goes straight to Glimmers. A failure drops to Pick with the message (`fallBackToPick`). Coming back to Source from Glimmers with colours already taken goes straight on.
- `src/glimmers.js` (new): canvas player. Square frame scaled for `devicePixelRatio`; `requestAnimationFrame` on `starAt`; asterisk drawn as palette does; chrome via `drawChrome`; theme read from `--surface-page` and `--text-primary`; pauses when the page is hidden; full screen with debounced rebuild.
- `app.js`: Glimmers step with Pause/Play, Shuffle (new seed only), Full screen, "Choose another image" and a real link to the block, then "Make a wish →". `S.paused` starts true under `prefers-reduced-motion`.
- `index.html` includes `shared/colour/stars.js`, `drift.js` and `glimmers.js` ahead of `app.js`; `styles.css` has the frame and tool-row styles.
- Checked: `node --check`, built page parses, no duplicate top-level names, no leftover import/export lines. Not run: `npm test` (no test changes), browser checks.
- Built into `dist/` only; `docs/` untouched, no git commands run.

### T = 30, and Phase 4: bookmarkable view (built; Kim to preview and commit)

- Kim asked for slower falling: `DRIFT.T` 24 to 30 s (far, middle, near stars cross in 15, 10, 7.5 s). Laps stay whole, so the loop is still seamless; the GIF will be 375 frames at 12.5 fps.
- `src/url-state.js` and `url-state.test.js` (20 tests): parse, serialise, quantise, validation. Drift tests (22) still pass.
- `app.js`: bookmark start (canvas first, block fetched for its title), `replaceState` on every render and Shuffle, `view=full` with hint and F/click/Space, Copy link, gentle message for an invalid link. Colours are quantised to whole percent when taken.
- `glimmers.js` gained `setLabel`; `styles.css` has the full-view and hint styles; `index.html` includes `url-state.js`.
- Checked: `node --check`, built page parses, no duplicate names. Both test files run under a stand-in for Vitest (outside the repo): 20/20 and 22/22. `npm test` not run (Kim runs it).
- `dist/` rebuilt; `docs/` untouched; no git commands run.

### Phase 5 spike result (28 Nov)

- Kim uploaded the test GIF by hand. Accepted as an Image block, animates, all size variants are the original. Judder and chunky stars: the stand-in's fault in part (shapes, palette), but 12.5 fps is also too low. Plan §8.1 (12.5 fps) needs revisiting; video export raised as an alternative.

### Phase 5 format tests and decision (28 to 29 Nov)

- Videos become click-to-play Attachment blocks; AVIF is refused; animated WebP is stored but shown as a flattened, fuzzy still; only GIF animates in place. 25 fps is much smoother than 12.5.
- Kim chose both: still PNG by default, optional GIF. Made a 600 px 20 fps test GIF (12.8 MB) for her to judge.

### Phase 5: PNG export (29 Nov, built; Kim to try)

- Drawing split into `paint()` in `glimmers.js`; new `snapshot(size)`; Download PNG button in `app.js`. Smoke-tested with stubbed canvas objects; `dist/` rebuilt; no git; `docs/` untouched.

### Phase 5: optional GIF export (29 Nov, built; Kim to try)

- Kim chose 600 px at 25 fps. Vendored gifenc; wrote `gif-encode.js` and tests; `frameSource()` in `glimmers.js`; "Download GIF…" dialog in `app.js`. Node prototype gave 13.0 MB (ffmpeg 15.9 MB); delta frames gave no saving. `dist/` rebuilt; no git; `docs/` untouched.

### Phase 6: sign-in, wish and post (29 Nov, built; Kim to try live)

- Registered the are.na OAuth app (live redirect only). Own token key. Wrote `oauth.js` and `post.js` (41 tests under the stand-in runner), the four-stage Wish and post step, the Connect dialog's sign-in button and the return handler. `dist/` rebuilt; no git; `docs/` untouched, so nothing here is live yet.

### Sign-in fix (29 Nov)

- The first live sign-in failed ("unable to authorise application"): the client ID in `oauth.js` was missing its last three characters (copied short). Corrected to the full ID from the app page; rebuilt with midwintering's own `--docs`.

### After the first post (29 Nov)

- Removed the name field; added the source title; kept the wish unescaped (markdown allowed); Kim's copy edits included. 27 post tests; `dist/` and `docs/arena-midwintering.html` rebuilt with midwintering's own `--docs`.

## 9 December 2026

### Flow phase 1: full-screen shell (Sonnet 5.5)

- Added `flow.js` and tests; moved `app.js` to ten screens; new header and bottom bar. Branch `midwintering-flow`. 686 tests pass repo-wide; `dist/` rebuilt; no commit; `docs/` untouched.

### Flow phase 2: Welcome and Arriving

- Committed phase 1. Added `year.js` and tests, `arriving.js`, `tokens.css`; sign-in moved to Welcome. 697 tests pass; `dist/` rebuilt; phase 2 not committed; `docs/` untouched.

### Flow phases 3 to 7

- Kim said keep going (remote, big issues only). Writing screens, words and image search, Stars ritual, wish reassurance and Sent, each committed. 704 tests pass; `dist/` rebuilt; `docs/` untouched; not pushed.

### Review batch 1 (12 Dec)

- `channels.js` (19 channels), `src/fallback.js` and tests; signed-out Your image shows six random images with Show me others; word-service offline message reworded; `wrangler.toml` allows port 8001 (not deployed). `?check=channels` found 17 of 19 fine; 2026-in-review (1 image in 104 blocks) and 2026-new-year-s-resolutions (3 in 307) are almost all non-image. Checker first treated "closed" channels as private: fixed. Tests pass; `dist/` rebuilt; `docs/` untouched.

### Review batch 2 (13 Dec)

- Welcome: sign-in buttons and Continue without are.na, replaced by Begin; no footer Next there. Back and Next are text links grouped with the dots. Progress toasts above the footer; action errors in the flow with retry. Channel test no longer counts entries. Checked in the browser (stubbed sign-in). `docs/` untouched.

### Review batch 3 (13 Dec)

- Back and Next now level with the foot of the dots. Scattered medium (2x) images behind Looking back; the thumbnail strip is gone (its likely blank slot: the same picture reloaded fired no load event, so it stayed faded). Prompts accumulate to five on 10s pause or Return. Worker takes a `count` (not deployed); tool asks for ten, shows three, offers the rest. Images drop in, then the question. No "one, two, three" placeholders exist in the current code. Checked signed out with a faked word service.

- 13 Dec, after batch 3: image fades now 4s in, 4s hold, 4s out at full strength (Arriving and Looking back; `--mw-tile-step`). Word offers update as a box is cleared; browser drop-down arrow hidden. Live Worker still returned three words on test, so it needs redeploying.

- 13 Dec: scattered images now placed round the edges (`scatterPosition`, some cut off) and start one step apart across the 12s cycle. Arriving and Looking back.

### Review batch 4 (13 Dec)

- Stars appear over about 12s; ritual is one block; credit is a link and the canvas draws its own only full screen and in files (UI font; Areal isn't loaded as a webfont, so Arial unless installed). Difficult-phrase word list. Checked signed out with a faked word service.

- 13 Dec: Stars text is backed line by line, not as one large block (Kim).

### Review batch 5 (13 Dec)

- New block title and description; block-style preview; GIF first; upload progress; signed-out download screen; Sent tidied. Checked with a stubbed sign-in and stubbed posting: nothing was written to are.na. The presign endpoint in the OpenAPI spec gives no file size limit.

- 13 Dec: Shuffle and Full screen moved from the sky into the footer bar (their own row under 760px).

- 13 Dec: trial Stars backgrounds (D14) in `backdrop.js`: blur and glow, screen only, shown via `?bg=` (footer button cycles). Awaiting Kim’s choice; then remove the losers and the switch.

- 13 Dec: Kim chose glow for Stars, fainter (0.4 → 0.22). `?bg=` switch and footer button removed; blur and plain stay in the code, unused.

- 13 Dec: Wish screen set out like the other writing screens (it looked small). "Connect" no longer wraps on phones. Alt text double space fixed. README rewritten. Signed-out walk-through checked at 375px.

- 13 Dec: signed out, the Wish screen now says the wish won’t be posted.

- 13 Dec: “Save your notes (PDF)” on Sent (`keepsake-pdf.js`, no library; pages are drawn as pictures, so text isn’t selectable). The Markdown save stays as “Save your notes (text)”.

## 16 to 23 December 2026: copy, launch and first wishes

Written up on 23 December from the git history. Commit numbers are in brackets.

### Copy, and notes that survive a reload (16 to 17 Dec)

- Kim's first full edit of `COPY.md` (`2b89882`), then applied to the tool (`426e368`).
- `notes-store.js`: writing is kept in `sessionStorage`, so a reload doesn't lose it. It goes when the tab closes. This replaces "memory only".
- Long writing is no longer refused: the first 4,000 characters are sent.
- Breathing became four equal beats: in, hold, out, hold.

### More copy, and the About page (20 Dec, `dfeca9d`)

- `src/about.html`: About and privacy, a page of its own. `build.js` now builds two pages. The long privacy text on Welcome is now a short line with a link.
- Stars starts from a blank screen. The background arrives on the first hold and the stars on the first breath out.

### Review fixes, then published (22 Dec, `450905c`, `194122a`)

- Next also appears in the page, once someone has written or chosen something.
- Signed out: no Ready to send, and the last screen is called "Yours to keep". The public channels' images also stand in on Arriving.
- The shared link opens the stars alone (`view=full`).
- Midwintering has its own footer, because the toolkit's says data only goes to are.na.
- Word service: words the AI has glued together are dropped. The PDF gained the address and a QR code.
- Merged `origin/main`, then built to `docs/`: **the ten-screen version went live**, replacing the old four-step page.
- Word service rate limits: 10 requests a minute per connection, 60 a minute for everyone together (`47c7605`).

### Layout, own pictures and the real channel (23 Dec, just after midnight)

- One left edge on every screen but Stars, one soft backing for words over pictures, and nothing shifts as things appear (`7784cc4`).
- **Wishes now post to `midwintering`, not `zz-test-channel`** (`1fb625b`).
- `own-images.js`: Your image favours the person's own pictures. Free accounts, which can't search, get a spread of their year.
- Breath lines last 4 seconds each, fades included.
- Midwintering card and picture added to the toolkit index page (`1fb625b`, `4a91096`).
- Picking an image no longer flashes: the choice is updated in place (`affd5a7`).
- Square share picture, sharing details, and starter text for search engines and anyone without JavaScript (`01bad3e`).
- The wish became the block's title, and the three words moved to the description. This changes D16 (`a68e461`).
- Word service: logs can no longer include anyone's writing. Deployed as `b332ae42`. Its tests now run with the rest (`c2d90cf`).

### First wishes (23 Dec)

- Five wishes in the channel by the morning, one from someone other than Kim, so posting works for other people's accounts. The GIFs are 7 to 9 MB, not the 13 MB the copy said then.

### Docs brought up to date (23 Dec)

- Rewrote `README.md` and `HANDOFF.md`; updated `NOTES.md`, the toolkit `README.md` and `AGENTS.md`. New README picture, `docs/arena-midwintering-wide.jpg` (1600 × 900), drawn with the tool's own `drift.js`, `backdrop.js` and asterisk. No code changed; tests not run.

### Small fixes (23 Dec)

- GIF size in the copy is now "about 8 MB" (was 13), in the tool and `COPY.md`. Out-of-date comments in `config.js` and `index.html` corrected, and the end of `COPY.md`. Built to `dist/` and `docs/`.

### One sharing picture (23 Dec)

- Two sharing pictures became one, 1200 × 630 (`arena-midwintering-share.jpg`). The tags and JSON-LD now come from `src/head.json`, through the toolkit's head template. The Twitter card is the large one.
- All pictures moved to `docs/images/`; older entries give their old places.
