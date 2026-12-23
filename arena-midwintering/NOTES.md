# arena-midwintering: notes for the next session

Plan: `arena-midwintering-build-plan.md` (this folder). Rules: ask before changing code; British English; Kim commits; `shared/ui/` only with her go-ahead.

## State (23 December 2026)

Live, with every phase and review batch built. `HANDOFF.md` has the current state and what's open. The Opus review of the `drift.js` maths (plan §12) isn't recorded as done.

`src/flow.js` holds the screen list and navigation rules. `app.js` has one `screenX()` per screen returning `{ content, action }`, and `render()` puts the action on the bottom bar.

**The phase notes below are a record of how it was built.** Where they differ from this list, this list is right:

| Older note | Now |
|---|---|
| Four steps, the rail, `S.step`, `S.wishStage` | Ten screens: `S.screen`, `S.posting`, `S.posted`, `S.finished` |
| `POST_CHANNEL = 'zz-test-channel'` | `'midwintering'`, the public channel |
| Still PNG by default, GIF optional | GIF by default, PNG optional |
| Title and description from Phase 6 | Title: the wish, cut at 60 characters. Description: wish, three words, source block, channel link (`descriptionParts` in `post.js`) |
| Writing is held in memory only | `sessionStorage`, key `arena_midwintering_notes` (`notes-store.js`); the wish is cleared once posted |
| Metadata `midwintering_*` | `mdtk_midwintering_source`, `_seed`, `_colours`, `_wish` |
| Pause/Play button on the stars | Removed (D12). Reduced motion still starts paused; Space works in the `view=full` link |
| Copy link leaves out `view=full` | The shared link includes it, and opens the stars alone |

## Choosing the images (`own-images.js`, `word-search.js`, `year.js`)

- `chooseImages` fills 25 places: the person's own images that match a word, then everyone's from search, then a spread of their own year. Their own take up to 12 places (`OWN_SHARE`), or more if search comes up short.
- Search needs a Premium or Supporter account. `guest` and `free` are refused without asking; any other tier tries, and a 403 decides. A refusal isn't an error: the person gets their own year.
- Only public images are offered, because the post names and links to the one they choose.
- Signed out: `fallback.js` picks from `channels.js`.

## The word service

- Code: `arena-reflective-search-spikes/worker/`. Address: `src/config.js`. Mistral first, Cloudflare Workers AI as the fallback. Deploys are by hand.
- Takes 30 to 4,000 characters and a `count` from 3 to 10 (3 if left out). The tool cuts longer writing to 4,000 and asks for ten.
- Limits: 10 requests a minute per connection, 60 a minute for everyone together. Counts are approximate; the spending cap in Mistral is the hard stop.
- Logs record an error number, never what was sent or what came back. Keep it that way: the About page promises privacy.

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

- `npm test` from the repo root runs everything, including the word service's tests.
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

- GIF judder check (29 Nov): 600 px at 20 fps (12.8 MB) was juddery (Kim). Made 600 px at 25 fps (15.9 MB, 750 frames, 4 cs) and 600 px at 33⅓ fps (20.6 MB, 1000 frames, 3 cs; exactly T = 30 s). Both in `node_modules/.spike/`. Kim chose 25 fps at 600 px.

## Phase 5 notes: optional GIF export (built 29 Nov, not yet tried in a browser)

- Settings (Kim): 600 × 600 px, 25 fps (40 ms), one drift period (T = 30 s) = 750 frames, loops forever. 20 fps was juddery.
- `shared/third_party/gifenc.js`: gifenc 1.0.3 (MIT, Matt DesLauriers), vendored unmodified inside an IIFE that defines a `gifenc` global; licence in `LICENSE-gifenc.txt`. Included in `index.html` before the app code.
- `src/gif-encode.js` (pure; gifenc passed in; `gif-encode.test.js`, 12 tests): `GIF_SPEC`, `gifFrameCount`, `gifDelayMs` (refuses rates that GIF's whole-centisecond delays can't store: 25, 12.5 and 100/3 fps are fine; 24, 30, 60 aren't), `encodeGif`.
- Method: one global palette (up to 256) quantised from 8 frames spread across the loop (`rgb565`), then every frame written in full. Node test on the real frames: **13.0 MB** (ffmpeg: 15.9 MB), about 3 s, mean colour error under 0.5, no pixel more than 48 off in the frames checked.
- Delta frames (transparent unchanged pixels, `dispose: 1`) were tried and saved nothing (13,655,317 vs 13,655,805 bytes), so they were left out. Don't reinvent them.
- `glimmers.js` `frameSource(size, fps)` draws frame i at t = i / fps with the shared `paint()`; the live canvas is untouched. Frame 0 is the start of the period, so the GIF loops without a seam.
- `app.js` `downloadGif`: "Download GIF…" opens a dialog with the size and time warning, then Progress and Cancel; the live canvas pauses while it runs and resumes afterwards. Filename `block-<id>-midwintering-glimmers.gif`.
- Still untested in a real browser: speed (Node did it in 3 s; canvas `getImageData` on 750 frames will be slower), memory, and how the page feels while encoding.
- Test runner note: the Node stand-in for Vitest now awaits async tests and has `toThrow` and `.rejects.toThrow`.

## Phase 6 notes: sign-in, wish and post (built 29 Nov, never run in a browser or against are.na)

- **Spec check** (docs pages; `openapi.json` couldn't be fetched): `POST /v3/blocks` takes `value`, `title`, `description`, `alt_text`, `original_source_url`, `metadata` (keys ≤ 40 chars; values string, number or boolean; 50 keys, 32 KB), and `channels` (preferred) or `channel_ids`, not both. The token endpoint answers `access_token`, `token_type`, `scope`, `created_at`; no refresh token or expiry is documented ("access tokens do not expire"), and the error shape isn't documented either, so `exchangeCode` reads `error_description` then `error` and falls back to the status. Presign (checked with one real call, nothing uploaded) answers `{ files: [{ upload_url, key, content_type }], expires_in: 3600 }`; the signature covers `content-type` and `host`, so the S3 `PUT` sends that type and no are.na token.
- **Redirect:** only the live page is registered (`https://mildlydiverting.github.io/are.na-toolkit/arena-midwintering.html`); are.na's form wouldn't take a localhost one. So "Sign in with are.na" shows only on that page (`isRegisteredPage`); elsewhere, paste a token. Client ID is in `oauth.js` (public; there is no secret).
- **Token key (Kim, 29 Nov):** midwintering's own `arena_midwintering_token`, passed to `createAuthStep` as `storageKey`. The toolkit's `arena_toolkit_pat` is untouched. Sign-in hands the token to `auth.connect()`, so it's checked against `/me` and stored (memory, session or local) like a pasted one.
- `src/oauth.js` (+ test, 17): PKCE (RFC 7636 example verified), authorise URL, `beginSignIn` (saves verifier, state, and the page's state in `sessionStorage` under `arena_midwintering_signin`), `parseCallback`, `takePending` (read once, then deleted), `exchangeCode` (form-encoded, so no CORS preflight), `describeSignInError`.
- `src/post.js` (+ test, 24): `POST_CHANNEL = 'zz-test-channel'` (**dev only; Phase 7 must swap it**), `COPY` (placeholder wish copy, one place to change), `LIMITS` (wish 500, name 60, title 60), `titleFrom`, `descriptionFor`, `altTextFor`, `metadataFor`, `blockBody`, `resolveChannel`, `postGlimmers` (presign → PUT → create; errors carry a `stage`).
- `app.js`: Wish and post is now four stages in `S.wishStage`: form (wish, name, PNG or GIF) → review (still preview, title, description as it will appear, channel, size, public note; Post, or Sign in / Connect when not signed in; a read-only token is caught here) → posting (Progress; Cancel only while a GIF is being drawn) → done (link to the new block). On failure the review stays, with Download and Copy wish. The wish and name are cleared once posted and are never in the URL or local storage; during sign-in they sit in `sessionStorage` for the trip only.
- Posted blocks use `original_source_url` = the live page's bookmark link (always the published address, even if posted from a local preview), and metadata `mdtk_midwintering_*` (renamed from `midwintering_*` on 4 Dec 2026; see AGENTS.md §7).
- The GIF encode was split into `renderGifBlob` (used by both the download dialog and posting); `makeFile` renders the PNG or GIF off-screen with a throwaway player.
- **Untested:** all of it in a browser; the S3 `PUT` from `github.io` (CORS); the token endpoint's CORS; how are.na shows the source URL and a posted GIF; the 403 path for a closed channel.
- **To do at ship (Phase 7):** swap `POST_CHANNEL` for the public `midwintering` channel (and open it), optional "also add to my channels" via `channel-finder`, copy from Kim, midwintering's own `--docs`, `AGENTS.md` table.

### Changes after the first live post (29 Nov; block 53442877 read back)

- The first real post worked: PNG 1200 × 1200, title, description, alt text, source URL and all `midwintering_*` metadata came back as sent, so the S3 `PUT` and the token exchange both work from `github.io`. Kim then saw no source in are.na's on-page data block; the API held the URL but `source.title` was null, so a title is now sent too (unconfirmed whether that makes it show).
- **No name field** (Kim): are.na already shows who posted. Removed from the form, the description, the saved sign-in state and the metadata (`midwintering_name` is gone).
- **Markdown (Kim): the wish is passed on as typed.** are.na reads descriptions as markdown, so `*like this*` becomes italics, and a link in a wish becomes a link on the block. Accepted knowingly. Revisit before the public channel opens if that changes.
- `SOURCE_TITLE = 'midwintering (animated view)'` is sent as `original_source_title` with `original_source_url` (the live bookmark link); tests assert both.
- Injection check: no `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `eval`, `new Function` or `srcdoc` in midwintering's source; the shared `_el` puts strings in as text nodes and sets event handlers only from functions; links go through `safeUrl`; the URL state is validated (`url-state.js`); the OAuth `state` is checked and the saved sign-in data is parsed defensively.
- Kim's text edits (Pick description, page description, lede, footer note, wish hint, alt text) are in. The new alt text has a double space after "snow," (test matches it exactly; fix both together if unintended).
