# arena-midwintering: notes for the next session

Plan: `arena-midwintering-build-plan.md` (this folder). Rules: ask before changing code; British English; Kim commits; `shared/ui/` only with her go-ahead.

## State

| Phase | State |
|---|---|
| 0 Promote shared code | Done (commit on branch `arena-midwintering`). Also promoted `colour.js` and `image-cache.js` (below). |
| 1 Skeleton and Source | Built and committed. Source and Pick image work in a browser; Glimmers and Wish are placeholders. |
| 2 Drift engine | Committed (`src/drift.js`, `drift.test.js`). **Waiting for the Opus review of the maths** (plan §12). |
| 3 Canvas | Built (`src/glimmers.js`, Glimmers step in `app.js`); Kim has seen it run. `T` is now 30 s. |
| 4 Bookmarkable view | Built, not yet previewed or committed (`src/url-state.js` + test, wiring in `app.js`). See below. |

## Shared code this tool uses (all in `shared/`)

`api/`: `arena-client`, `throttle`, `arena-fetch`, `parse-input`, `escape`, `image-cache` · `colour/`: `colour`, `extract` · `third_party/`: Color Thief · `widgets/auth-step` · `ui/`.
`colour/stars.js` (logo, asterisk, `pngRandom`, `drawChrome`) is now included, ahead of `drift.js` and `glimmers.js`.
`extract.js` now imports `rgbToHex` from `./colour.js` and has its own `EXTRACT_DEFAULTS`, so `shared/` depends on no tool.

## State object `S` (`src/app.js`)

`input`, `source` ({ kind, id, slug?, meta }), `sourceError`, `grid` ([{ block, busy }] ≤ 12), `image` ({ index, block, img }), `colours` ([{ hex, proportion, role? }] ≤ 16), `seed`, `step`, `furthest`.
Module-level flags: `fetching`, `gridLoading`, `gridError`, `gridGen` (drops stale results), `imageStatus`, `imageError`, `refreshingAll`, `autoForward` (a lone block skips Pick).

## Phase 2 notes (for the maths review)

- `driftField` returns stars already in draw order (by depth, far first). Each star keeps `d`, `laps`, cycles and phases, so `starAt` needs nothing else.
- Sizes: weights are normalised across all colours (so base and semantic shares are combined, then summed to 1); height ∝ √weight × a seeded ±15% jitter, scaled to 30% coverage of side² using bounding area = 7/8·h² (as palette's `starsLayout`), then clamped to [0.025, 0.35] × side. Clamping means coverage is only exact when nothing hits a limit.
- Depth = size rank (0 to 1) ± 0.08 seeded jitter, clamped. `laps` = `LAPS[floor(d × 3)]`, so 2 / 3 / 4 laps per 30 s: 15 s, 10 s and 7.5 s to cross (T was 24 s until 28 Nov).
- `starAt` wraps with a true modulo (`frac`), so negative times work. A star landing exactly on the wrap point at one instant can sit at either edge (off-canvas both ways, so nothing visible); the loop test avoids those instants.
- `width` is accepted by `starAt` but not used (the spec's signature); only `height` and `T` matter.
- Colour roles and hex are copied onto each star for alt text and the GIF palette.
- Tuning knobs are all in `DRIFT`. The rate steps (`LAPS`) must stay whole numbers or the loop breaks.

## Decisions and things to know

- Extraction runs when an image is chosen (in `selectImage`), not on entering step 3, so a CORS failure shows on Pick and the person can choose another. Failure shows one message (`IMAGE_ERROR`).
- Settings: 10 base colours at `quality: 'hi'` (every pixel, `qualityValue` = 1), plus the 6 semantic swatches. **Not yet measured on large originals:** if it freezes the page for long, drop to `'med'` or downscale first.
- Proportions: base colours sum to 1 and semantic colours sum to 1 separately (as `swatchProportions` returns them). Phase 2 must normalise across all 16 before sizing stars.
- No lock on Pick (the plan asks only for Refresh per slot and Refresh all). Palette's multi-source grid logic was not copied.
- Token: optional, via the shared `auth-step` in a Connect modal (header `AccountMenu`), as in palimpsest. The OAuth "Sign in with are.na" flow (plan §9.4) comes in Phase 6.
- Single block: Pick no longer flashes. `continueFromSource` stays on Source while `autoForward` is set (input and button disabled, status shown there) and goes straight to Glimmers. Any failure calls `fallBackToPick()`, which shows Pick with the message.
- URL state is handled by `url-state.js` (Phase 4); `?block=<id>` alone still works as before.
- Theme: shared `ThemeChooser` defaults (Light, Dusk, Dark, Dawn, System); no Neutral.
- Top-level names share one global scope in the built page; keep them unique across files.

## Checking

- `npm test` from the repo root (`colours.test.js` is the only test here so far).
- The agent's Linux shell can't run Vitest; it checks pure functions with `node --input-type=module -e …`, and the built page's scripts for syntax and duplicate names.

## Phase 3 notes (canvas)

- `glimmers.js`: `createGlimmers({ colours, seed, blockUrl, label, paused, onFullscreen })` returns `{ element, setPlaying, setSeed, toggleFullscreen, destroy, ... }`. `app.js` builds the controls and owns `S.seed` and `S.paused`; `render()` destroys the player first, so nothing lingers when the step changes.
- Drift time `t` is accumulated per frame (each step capped at 0.1 s), so Pause/Play and tab-hidden resume carry on without a jump. The loop stops when paused or `document.hidden`; the only timer is one debounced rebuild (150 ms), replaced rather than stacked.
- Theme tokens: background `--surface-page`, ink `--text-primary`. A `MutationObserver` on `<html data-theme>` re-reads them, because `ThemeChooser`'s `onChange` doesn't fire when System follows the OS. A `prefers-color-scheme` listener is a backstop.
- Chrome (logo and URL) is drawn by `drawChrome` on palette's 1200 px layout, scaled to the short side and kept bottom left, so it also works on a wide full-screen canvas.
- Full screen uses the frame; an "Exit full screen" button inside the frame appears only in full screen (hover or focus; always faint on touch). The Full screen button is hidden if `document.fullscreenEnabled` is false.
- Reduced motion: `S.paused` starts true, so the first frame is still and the button reads Play.
- Pause/Play is one button whose label changes; no `aria-pressed` (a changing label plus a state would be announced twice). The plan said `aria-pressed`; say if you prefer that.
- Not yet checked in a browser: sizing on resize, full screen, theme switching, `prefers-reduced-motion`.

## Phase 4 notes (bookmarkable view)

- `url-state.js` (pure, 20 tests): `parseState(search)` returns `empty`, `invalid`, `block` (a lone `?block=`, extract as before) or `bookmark` (block, seed, colours, `full`). `serialiseState` writes `?block=…&seed=…&c=hex.percent,…&view=full&theme=…` with commas left readable. Limits: block 1 to 12 digits, seed up to 2147483647, 1 to 20 colours, percent 0 to 100. Anything present but wrong is `invalid`; `c` or `seed` without `block` is invalid. The wish has no place in the URL.
- **Colours are quantised when taken** (`quantiseColours`, in `selectImage`): each proportion becomes its share of the combined total in whole percent. So a bookmark draws exactly what the person saw, not a rounded cousin. Roles stay on live colours but aren't in the URL, so a bookmark's colours have none (nothing uses them yet).
- `app.js`: `initial = parseState(location.search)` is read before the first render. `render()` calls `syncUrl()` (`history.replaceState`): the full state on Glimmers, only `theme` on other steps; Shuffle also syncs. `?theme=` is passed through untouched (the shared `ThemeChooser` reads it).
- A bookmark starts on Glimmers at once with a placeholder block (title empty, link from the id), then fetches the block for its title and link and relabels (`refreshGlimmersLabels`). If the fetch fails the view carries on. Back to Pick on a bookmark: Continue is enabled by `S.colours`; clicking the tile re-extracts. Pick no longer calls `loadGrid` without a source.
- An invalid link shows a gentle message on Source and starts afresh.
- `view=full`: `body.is-full-view` hides everything but the canvas (fixed, filling the window). Hint "Press F or click for full screen. Space plays or pauses." fades after 7 s and is hidden in full screen. F, click and Space are handled in `addFullViewControls`; there are no buttons. Space matters because reduced-motion starts paused. There is no way back to the full page from this view except removing `view=full`; say if you want one.
- Copy link: builds the link without `view=full` (keeps `theme` if present), copies with the Clipboard API, and a toast says if it can't.
- Not yet checked in a browser: bookmark load, invalid links, `view=full` including F and click, Copy link, reload on Glimmers.

## Phase 5 spike: result (28 Nov, Kim uploaded by hand)

- Block 53426946 in `zz-test-channel` (<https://www.are.na/block/53426946>): the 5.9 MB, 600 px GIF was accepted as an **Image** block (`content_type` image/gif, `file_size` 6189671, unchanged). It **animates**.
- `small`, `medium`, `large` and `square` all point at the same original GIF (no resized stills), so the animation survives at every size. Checked in the API response, not by eye.
- Size: are.na's help page says images up to 25 MB and video up to 250 MB (<https://help.are.na/docs/getting-started/blocks/adding-blocks>), so the planned 10 MB test is low priority.
- **Quality: Kim found it juddery, with chunky stars.** The test GIF was a crude stand-in (straight lines, 48 colours, not the real asterisk path), so the star shapes say little about the real encoder. The judder is real: at 12.5 fps a near star moves about 8 px a frame at 600 px. Smooth motion needs about 25 fps or more, which roughly doubles the file (rough guess: 12 MB, not measured).
- Not tested: the browser PUT to the presigned URL (CORS), and how are.na shows an uploaded video (its docs don't say).
- Idea raised by Kim: export video as well (see the reply in the session; add to IDEAS if agreed).

## Phase 5 spike: format tests (28 Nov, Kim uploaded by hand)

Test files made from the real `drift.js` positions (T = 30) and the real asterisk and logo paths.

| Format | Size | On are.na |
|---|---|---|
| GIF, 720 px, 25 fps (block 53428060) | 19.5 MB | Image block; original served at every size; **animates in the grid**. Motion much better than 12.5 fps. Slow, fragile to upload on Kim's connection. |
| MP4, 1080 px, 30 fps (block 53427926) | 3.5 MB | **Attachment** block (`video/mp4`) with an auto-made still PNG. Grid shows the still; click through, then click to play. |
| WebM, 1080 px, 30 fps (block 53427920) | 2.4 MB | Same as MP4 (`video/webm`). |
| Animated WebP, 720 px, 25 fps, q70 (block 53428799) | 7.7 MB | Image block; the original (8,019,510 bytes, the same file) is stored intact, but `small`/`medium`/`large`/`square` are resized re-encodes, so the grid and block page show a **still, and fuzzy** (q70, then q75 again). Not usable for display. |
| Animated AVIF, 720 px, 25 fps (block 53428642) | 0.9 MB | **Refused.** Block state `failed`, are.na error: "Image content type is invalid, Image is invalid". Out. (Can't tell whether the cause was the type the browser sent or the file; either way it doesn't work.) |

- For images other than GIF, are.na's `small`/`medium`/`large` URLs are made by an image-resizing step (the settings are in the URL: resize, WebP and JPEG at quality 75). GIF variants are the untouched original. So an animated WebP or AVIF may well be flattened to a still in the grid; only a test shows it.
- Uploads: GIF 19.5 MB was slow on Kim's connection. Video and AVIF are far smaller.
- Ideas for posting: a still PNG block with `original_source_url` set to the bookmark link, so the live view (smooth, any speed) is one click away; or a video block alongside it.
- **Summary:** only GIF animates in place on are.na. Video is a click-to-play Attachment; WebP animates only if the original file is opened directly; AVIF is refused. The failed AVIF left a failed Text block (53428642) in `zz-test-channel`.
- **Caveat on GIF size:** the 19.5 MB came from ffmpeg, which stores only the changed area of each frame. The in-browser encoder (gifenc) would need that done by hand or it will be larger (my understanding of gifenc, to check when vendoring).
- Direction to decide with Kim: smaller GIF (lower size or fps), or a small still PNG block whose source URL is the bookmark link, or both.

## Phase 5 decision (Kim, 29 Nov)

Both: a still PNG is the default export and post (small, quick, its source URL is the bookmark link to the live view); an animated GIF is an optional extra with a size warning. Video, WebP and AVIF are out for posting (see the results above); video stays on the IDEA list as a download.

- Test GIF for the judder-versus-size call: `node_modules/.spike/midwintering-test-600px-20fps.gif`, 600 px, 20 fps (5 cs, exact), 600 frames, **12.8 MB** (ffmpeg; same caveat as above).

## Phase 5 notes: PNG export (built 29 Nov, not yet tried in a browser)

- `glimmers.js`: the drawing is now one `paint(g, w, h, stars, t)` used by both the live canvas and `snapshot(size = 1200)`, so the PNG can't drift from what's on screen. `snapshot` builds a square field for `size` (same seed), draws the current moment, and returns a canvas.
- `app.js`: **Download PNG** beside Copy link. Waits for `document.fonts.ready`, `toBlob`, saves through a temporary link, then revokes the URL. Filename `block-<id>-midwintering-glimmers.png` (palette's `exportSlug` lives in its own `text.js` and wasn't promoted for this; add the channel later if wanted). A toast says if it fails.
- Uses the current theme's background and ink, so a Dusk view exports as Dusk.
- Checked: syntax, build, no duplicate names, and a smoke test with stubbed browser objects (one background fill, 16 star fills and the logo, URL text drawn once). Not checked: a real browser, the font in the exported URL, the file on disk.
- Next: vendor `gifenc` (tarball is in `node_modules/.spike/gifenc-1.0.3.tgz`) and build the optional GIF, once Kim has judged `midwintering-test-600px-20fps.gif`.

- GIF judder check (29 Nov): 600 px at 20 fps (12.8 MB) was juddery (Kim). Made 600 px at 25 fps (15.9 MB, 750 frames, 4 cs) and 600 px at 33⅓ fps (20.6 MB, 1000 frames, 3 cs; exactly T = 30 s). Both in `node_modules/.spike/`. Outcome to record once Kim has looked.
