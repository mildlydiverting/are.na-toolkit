# arena-midwintering — build plan

*Written 28 November 2026 for handoff (Sonnet for most phases). Tool name: **arena-midwintering**.*

---

## 0. Read first

1. `CLAUDE.md` (hard rules), then `AGENTS.md`.
2. `claude/toolkit-architecture-plan.md` (build pipeline, `shared/`, promotion rule).
3. `arena-palette/CONTEXT.md`, which describes the code this tool reuses.
4. Kim's rules: **ask before changing code**, be concise, British English, Kim commits (the agent's shell has no git identity), and `shared/ui/` changes only with her go-ahead.
5. `npm test` won't run in the agent's Linux shell (macOS bindings). Check pure functions with `node --input-type=module -e …` and ask Kim to run the suite.

---

## 1. What it is

**It's about hope.** A gentle toy for the turn of the year.

You pick one are.na image. The tool quietly takes 16 colours from it and shows a square canvas of are.na asterisks in those colours. The asterisks **drift down like falling snow**, forever. You can go full screen and bookmark the view. You can also post your glimmers back to are.na as a PNG or a looping GIF, along with **something you're wishing or hoping for as the year turns**.

**Steps (Stepper rail):** 1 Source → 2 Pick image (skipped for a single block) → 3 Glimmers → 4 Wish and post (optional).

**Tone:** quiet, warm and unhurried throughout. Keep the UI copy short, kind and plain, and avoid exclamation marks. The canvas should feel like something you can leave running in the corner of a room.

---

## 2. Decisions already made

| Topic | Decision |
|---|---|
| Name | `arena-midwintering`. Page title "Midwintering"; the files are `docs/arena-midwintering.html` and so on. |
| Look | Arena Toolkit design system (`shared/ui/`). **No Neutral theme**, so only Light, Dusk, Dark, Dawn and System. |
| Theme | are.na's API doesn't expose the user's theme (checked: `/v3/me` has no such field). Use the toolkit's shared choice instead: `?theme=` in the URL first, then the saved `arena_toolkit_theme` key (shared across the Pages origin), then the system setting. This is the standard `ThemeChooser` behaviour. |
| Colours | 10 base colours plus 6 semantic swatches, so 16 in all, using palette's `extractPalette` + `extractSwatches` + `swatchProportions`. Hold `{ hex, proportion, role?, name? }` for each. **Not shown to the user.** Names (color.pizza) are optional and used only for alt text. |
| Canvas background | The current theme's page background token. |
| Block link (ink) | The block URL and are.na logo, drawn in the theme's ink token (as `drawChrome` does in palette's PNGs, with the colour as a parameter). |
| Stars | The are.na asterisk (`ASTERISK_PATH_D`). Size follows colour share (palette's area-weighting). **Overlap allowed**, so there's no clearance search. |
| Depth | **Small stars behind, large in front** (Kim, 28 Nov). Size stands for distance: smaller is further away, falls more slowly and sways less (§5). |
| Motion | Gentle top-to-bottom drift with a slight sway and wobble. **Mathematically periodic**, so the live view and the GIF loop seamlessly (§5). |
| API | v3 only, all reads through the shared throttle (`createArenaClient({ throttle })`). |
| The wish | Posting asks for something you're wishing or hoping for as the year turns. It becomes the heart of the posted block (§9). |
| Post target | **While building:** one hard-coded channel, Kim's private `zz-test-channel` (<https://www.are.na/kim-plowright/zz-test-channel>), for development only. **At release:** always the public `https://www.are.na/kim-plowright/midwintering` channel (open, no moderation), and optionally one or more of the user's own channels as well (§9). |

### Assumptions (Kim didn't answer; easy to flip)

- **Shared code:** branch `arena-midwintering` off `arena-palette-v2`, not `main`, because the modules it needs exist only on that branch. Phase 0 promotes them to `shared/` in one separate commit, and palette's includes point at the new paths. If Kim would rather wait for palette v2 to ship, rebase onto `main` afterwards; nothing else changes.

---

## 3. Phase 0 — promote shared code (Sonnet)

The promotion rule ("move to `shared/` once a second tool needs it") now applies. Move the following without changing any logic:

| From `arena-palette/src/` | To |
|---|---|
| `arena-fetch.js`, `parse-input.js` | `shared/api/` |
| `extract.js` (+ `third_party/color-thief.js` and its licence) | `shared/colour/extract.js`, `shared/third_party/` |
| From `exports/png.js`: `ASTERISK_PATH_D`, `pngRandom`, `pngHashString`, `drawChrome` (plus the logo it uses) | `shared/colour/stars.js` (keep palette's `starItems`/`starsLayout`/`renderStars` in palette, importing from here) |
| `escape.js` | `shared/api/` or `shared/ui-helpers/` (pick one and note it) |

- Move each module's tests with it.
- `extract.js` imports `STORE_DEFAULT_EXTRACT` from palette's `storage.js`. Make the settings a parameter with its own default in the shared module, so `shared/` doesn't depend on a tool.
- `drawChrome` gets an `ink` colour parameter, defaulting to today's colour.
- **Check:** `node arena-palette/build.js` before and after, then `diff` the two `dist` files. Differences should only be ordering or whitespace. Palette's tests must still pass (Kim runs them).
- Top-level names must stay unique across all included files.

---

## 4. Phase 1 — skeleton and Source (Sonnet)

`arena-midwintering/` on the new pipeline: `src/index.html` with `@include` markers, `app.js`, `styles.css`, `build.js` (three lines, like palette's), plus `README.md` and `NOTES.md`.

**Step 1, Source.** One input that accepts:
- a block URL or ID (`parseSourceInput`), or
- a channel slug or URL → step 2.

Also read `?block=<id>` from the query string (see §7 for the full URL state).

A token is optional for reads, using the shared `auth-step` (it is needed later for posting anyway). Guest reads are limited to 30 a minute, which is fine here.

**Step 2, Pick image.** Reuse palette's random picker: a grid of 12 from the channel via `fetchChannelImages`, with Refresh per slot and Refresh all. A click picks the image. Only Image blocks are eligible. Grid sizing can be simpler than palette's (one source, not four).

**Extraction** (no UI). Load the original image with `crossOrigin='anonymous'`, then:

```
base     = extractPalette(img, { ...defaults, count: 10, quality: 'hi' })
semantic = swatchProportions(extractSwatches(img), base)
colours  = [...base, ...semantic]   // ≤16; semantic can be fewer than 6
```

On a CORS failure, show palette's existing message and let the user pick another image.

---

## 5. Phase 2 — the drift engine, pure functions plus Vitest (Sonnet, with Opus reviewing the maths)

`src/drift.js`, with no DOM, fully testable.

```
driftField({ colours, seed, width, height }) → stars[]
starAt(star, t, { width, height, T }) → { x, y, rotation }
```

All tuning numbers live in one exported `DRIFT` constants object, like palette's `STARS`, so they can be adjusted by eye in one place.

### 5.1 Sizing

Adapted from palette's `starsLayout`:
- `side = min(width, height)`. Star height `h ∝ sqrt(weight)`, scaled so that the stars' bounding boxes cover about 30% of `side²`. Clamp to `[0.025, 0.35] × side`.
- **Star count adjusts to the canvas:** `copies = max(1, round(width·height / side²))`. Each colour appears `copies` times, with size jittered by ±15% (seeded). A square gives exactly one star per colour; a 16:9 screen gives about two of each.

### 5.2 Depth and fall rates

Small stars are further away, so they sit behind and move less. This parallax is what gives the snow its depth.

- **Depth** `d` ∈ [0, 1] for each star: its size rank across the field (`0` = smallest/furthest, `1` = largest/nearest), plus a small seeded jitter (±0.08, clamped). The jitter means two stars of nearly equal size don't move identically.
- **Fall rate must be a whole number of laps per period**, or the loop breaks (a seam in the GIF, a jump at the wrap). So rates come in steps, not a smooth range:

  ```
  LAPS = [2, 3, 4]                         // far → near
  laps = LAPS[min(LAPS.length − 1, floor(d · LAPS.length))]
  ```

  With `T = 24 s`, far stars cross the canvas in about 12 s, middle ones in 8 s and near ones in 6 s. That's a gentle 1 : 1.5 : 2 spread: the near stars are noticeably quicker but never hurried.
- **Why not `[1, 2, 3]`?** A 1 : 3 spread makes the nearest stars race past the furthest ones and reads as busy, not snowfall. Starting at 2 keeps the slowest and fastest closer together. More levels (e.g. `[3, 4, 5, 6]`) would need a longer `T`, which means a longer, larger GIF (§8).
- **Within one level, rates still vary a little:** travel is `span = height + h`, so a bigger star covers slightly more ground per lap and moves slightly faster. Together with the spread of starting heights (`phase0`), this stops a level from moving like a single sheet.
- **Sway and wobble follow depth too:** near stars sway wider and turn more, far stars barely move sideways.

  ```
  swayAmp   = h · lerp(0.12, 0.35, d)       // already scales with h; depth adds to it
  wobbleAmp = lerp(0.10, 0.35, d)  radians
  ```

  Sway and wobble cycle counts stay whole numbers (`swayCycles`, `wobbleCycles` ∈ {1, 2}, seeded).
- **No fading with distance.** Far stars keep their full colour, because the colours are the image's palette and should stay true. Size and speed alone carry the depth.

### 5.3 Per star (seeded, mulberry32 `pngRandom(seed)`)

- `x0` uniform across the width; `phase0` uniform in [0, 1).
- `d`, `laps`, `swayAmp`, `wobbleAmp` as in §5.2.
- `swayCycles`, `wobbleCycles` ∈ {1, 2}; `swayPhase` and `rot0` uniform.

### 5.4 Motion

Period `T` (default 24 s), `u = t / T`:

```
span = height + h                      // travel includes entering/leaving off-canvas
y = ((phase0 + laps·u) mod 1) · span − h/2
x = x0 + swayAmp · sin(2π(swayCycles·u + swayPhase))
r = rot0 + wobbleAmp · sin(2π(wobbleCycles·u) + rot0)
```

Every term repeats exactly when `u` increases by 1, because all cycle counts are whole numbers. **That is what makes the loop seamless.** It also means the GIF needs exactly one period of frames.

### 5.5 Draw order

Sort by `d`, lowest first: far stars are drawn first, near stars on top. (Sort by `d`, not raw size, so the jitter in §5.2 is respected.) This is the reverse of palette's PNG, where smaller stars sit on top.

### 5.6 Tests

- determinism (same seed, same field)
- `starAt(t) ≈ starAt(t + T)` for every star (the loop closes)
- every star's `laps` is a whole number from `LAPS`, and `swayCycles`/`wobbleCycles` are whole numbers
- depth ordering: the draw order is non-decreasing in `d`, and average `laps` rises with `d`
- star count for a square versus 16:9
- sizes ordered by weight
- no NaN when a weight is 0

---

## 6. Phase 3 — the canvas (Sonnet)

- `<canvas>` in a square frame on step 3, scaled for `devicePixelRatio`, driven by `requestAnimationFrame` using `starAt(star, now mod T)`.
- **Theme:** read the background and ink tokens with `getComputedStyle(document.documentElement)` (find the exact token names in `shared/ui/tokens.css`). Re-read and redraw on `ThemeChooser` `onChange` and on the system `prefers-color-scheme` change.
- **Footer chrome:** the are.na logo plus the block URL in ink at the bottom, scaled from palette's 1200-pixel layout. In the live view, the canvas URL text isn't clickable, so also put a real link to the block under the canvas (the Toolkit `Link` component).
- **Controls:** Pause/Play, Shuffle, Full screen, Next ("Make a wish", to step 4). That's all.
- **Shuffle re-rolls the layout only** (a new seed; same image, same colours). Decided 28 Nov: the colours belong to the image the person chose, so Shuffle shouldn't take that away. To change the image, go back to step 2 via the Stepper (add a small "Choose another image" link beside the controls).
- **Full screen:** the Fullscreen API on the frame. The field is rebuilt for the screen's aspect ratio (`driftField` with the new width and height, same seed) and rebuilt again on `resize` (debounced). `Escape` and the button both exit.
- **Quiet-forever behaviour:** pause when `document.hidden` (saves battery), and resume using the clock, so there is no jump. No timers that build up.
- **Reduced motion:** with `prefers-reduced-motion: reduce`, start paused on a still frame and offer Play. Never autoplay.
- **Accessibility:** canvas `role="img"` with an `aria-label` such as "Glimmers: falling stars in 16 colours from [block title]". The controls are real buttons with `aria-pressed` on Pause.

---

## 7. Phase 4 — bookmarkable view (Sonnet)

URL state, updated with `history.replaceState` whenever it changes:

```
?block=44858120&seed=3141&c=e4572e.21,29335c.14,…&view=full&theme=dusk
```

- `c` = the 16 colours as `hex.percent`, about 160 characters. Carrying the palette means a bookmark doesn't depend on re-extracting the image (CORS, a changed block, rate limits). It only fetches the block for its title and link, and copes if that fails.
- `view=full` opens with no page furniture: canvas only, filling the window. **Browsers won't enter true fullscreen without a click or key press**, so show a small "Press F or click for full screen" hint that fades after a few seconds.
- `theme` is optional. Without it, the shared theme applies as normal.
- Add a "Copy link" button beside Full screen.
- **The wish is never put in the URL.** A bookmark or shared link carries only colours, seed and block.
- Validate every parameter (hex pattern, numbers, at most 20 colours). If something's invalid, fall back to step 1 with a gentle message.

---

## 8. Phase 5 — export (Sonnet; Opus to review GIF quality and size)

### 8.0 Spike first: will a GIF work on are.na?

**Not yet known.** Nothing found in are.na's docs on animated GIF handling or upload size limits. So before building the encoder, prove the round trip with one hand-made GIF (any looping GIF of about 600 px and 3–5 MB):

1. Upload it to `zz-test-channel` through the API flow in §9 (presign → PUT → create block). This also tests that flow early.
2. Check it **animates** in three places: the block page, the channel grid, and the API's `image.src` and `image.large.src`. are.na serves resized variants (`small`, `medium`, `large`, `square`) from its CDN, and a resized variant may be a still frame even when the original animates. If only the original animates, that's acceptable, but note it.
3. Check for a size limit: if 5 MB works, try about 10 MB once.
4. Record the results in `NOTES.md` and in this plan. If GIFs don't animate on are.na at all, posting falls back to PNG and the GIF stays a download only.

Kim's go-ahead is needed for the test upload (CLAUDE.md rule 9).

### 8.1 Formats

**PNG:** render one frame at 1200 × 1200 (square, palette's chrome layout) and save it with `canvas.toBlob`. Filename `exportSlug(block)-midwintering-glimmers.png`.

**Looping GIF:** the recommended animated format.
- **Why GIF:** are.na shows animated GIFs. The palette is ≤16 colours plus background and ink, so it fits GIF's 256-colour limit with headroom for anti-aliased edges. And because the motion is periodic, exactly `T × fps` frames loop with no seam.
- **Encoder:** vendor **gifenc** (MIT, small, fast) into `shared/third_party/` with its licence, following the existing "no npm runtime deps" rule.
- **Frame rate must suit GIF timing.** GIF frame delays are whole hundredths of a second, so 15 fps (6.67 cs) can't be stored exactly and the GIF would play about 5% slow. Use **12.5 fps (8 cs)**, or 20 fps (5 cs) if smoother motion is worth the size. Avoid delays under 2 cs, which browsers slow down.
- **Settings to start with:** 600 × 600, 12.5 fps, one full period T = 24 s, so 300 frames. Build one global palette by quantising a handful of sampled frames, then `applyPalette` each frame (no dithering). Loop forever (`repeat: 0`).
- Encode in chunks with `await` between frames (or a Blob-URL Web Worker if the UI stutters), behind the shared `Progress` component. Allow cancel.
- **Size:** mostly flat colour compresses well, but 300 frames is a lot; measure the first real one. Target under 5 MB. If over, try in this order: 480 pixels; then 10 fps (10 cs); then a shorter `T` with `LAPS = [1, 2, 3]` for the GIF field only (a faster GIF than the live view). Note what was chosen and why in `NOTES.md`.
- **Not doing:** animated WebP or APNG. Browsers can't encode these natively, and are.na's handling of them is unverified. WebM via `MediaRecorder` would land as an Attachment, not an Image. Note this in `NOTES.md` as a possible later option.
- **Check by hand:** once the real encoder works, upload one of its GIFs to `zz-test-channel` and repeat the checks in §8.0.
- Export (download) needs no wish and no sign-in.

---

## 9. Phase 6 — wish and post to are.na (Sonnet; writes need Kim's go-ahead to test)

### 9.1 The wish

The centre of this step. One `Textarea`, asked plainly and kindly.

**Copy: Kim will supply it.** Build with this placeholder, kept in one place (`wish.js` or a `COPY` object) so it's a one-line swap:

> **What are you wishing or hoping for as the year turns?**
> It will be posted with your glimmers.

- Up to 500 characters, with a gentle counter near the limit. Plain text; trim whitespace.
- **Optional** (decided 28 Nov). People can post their glimmers without a wish.
- **Name: also optional.** A short single-line `Input` ("Your name, if you'd like"), up to 60 characters. Nothing pre-filled from the are.na account.
- **Be clear it's public.** `midwintering` is public, so say so beside the Post button ("Your wish will be public on are.na"). Never imply privacy.
- Don't store the wish or name in localStorage or the URL. It lives only in memory until posted.

**Where the wish goes on the block:**
- `description`, built from whichever parts are present:
  ```
  [wish]

  — [name]

  Glimmers from [block title](source block URL)
  ```
  With no wish and no name, it's just the credit line.
- `title` = **the start of the wish** (decided 28 Nov): the first ~60 characters, cut at a word boundary, with an ellipsis if cut. If the wish is a single long word, cut at 60 characters. **With no wish**, the title is "Glimmers from [block title]".
- `alt_text` = "Falling are.na asterisks in colours taken from [block title, id [id]]" plus colour names if available. The alt text describes the image, not the wish.
- `metadata: { midwintering_source: <block id>, midwintering_seed: <seed>, midwintering_colours: <list of colour hex codes>, midwintering_wish: <wish text>, midwintering_name: <name> }`, (Metadata isn't searchable, so it's for provenance only.)

### 9.2 Flow

1. **Wish and name** (both optional, §9.1) and format choice: PNG or GIF (GIF by default, so the glimmers keep moving).
2. **Sign in** (§9.4): "Sign in with are.na", or paste a key, then `createWriteGate` (write scope required). Ask for this after the wish, not before, so the step leads with the hope rather than the admin.
3. **Review** (the dry-run step, required by CLAUDE.md rule 9): a preview, the wish as it will appear, target channel, file size, and one **Post** button.
4. **Upload:** presign `POST /v3/uploads/presign` with `{ files: [{ filename, content_type }] }`, `PUT` the blob to the returned S3 URL, then `POST /v3/blocks` with `value` set to the uploaded file's URL, `channel_ids: [<target id>]`, `title`, `description`, `alt_text`, `original_source_url` = source block URL, and the metadata above.
   - **The presign path above is unverified.** Check the exact path and response shape against `https://api.are.na/v3/openapi.json` before coding; it couldn't be fetched from the planning session.
5. **Done:** a short, warm line and a link to the new block. On error, keep the file and the wish on screen, and offer Download plus "Copy wish".

### 9.3 Target channel

- **While building (dev only):** `POST_CHANNEL = 'zz-test-channel'` (<https://www.are.na/kim-plowright/zz-test-channel>), one named constant at the top of `post.js`. Resolve it to its numeric id with `GET /v3/channels/zz-test-channel` before posting; show its name in Review. Only Kim can post while this is set.
- **At release:**
  - **Always** to the public `midwintering` channel (<https://www.are.na/kim-plowright/midwintering>): a shared collection of everyone's glimmers and wishes. Decided 28 Nov: **public, open to anyone adding, no moderation.** It is private today and gets opened at release.
  - **Optionally also** to one or more of the user's own channels, found with the shared `channel-finder` search box. This needs the user signed in (their own token), because it reads their channels.
  - One block, connected to every chosen channel in a single `POST /v3/blocks` call (`channel_ids` takes up to 20).
- Build `post.js` so the target is a parameter from the start (`postGlimmers({ channelId, … })`). Then release only changes the UI, not the upload code.
- **Opening `midwintering` at release:** set its visibility so anyone can add (as far as known, are.na's "open" setting; a public-but-closed channel only takes posts from Kim and collaborators). Check the current options in the channel's settings. Also:
  - check that the tool handles a "you can't add to this channel" error kindly, in case the channel is closed again later;
  - add the channel's slug as a release constant (`PUBLIC_CHANNEL = 'midwintering'`) next to `POST_CHANNEL`.

### 9.4 Signing in: "Sign in with are.na", or paste a key (decided 28 Nov)

**Everyone who posts signs in.** Posting stays entirely on GitHub Pages, with no server and no secret to keep. People without an are.na account can still make, watch and download their glimmers; they just can't post.

are.na's v3 API supports OAuth2 **authorisation code with PKCE**, which is designed for pages with no server: no client secret is involved (<https://www.are.na/developers/explore/authentication/post-token>). Two ways in, side by side:

1. **"Sign in with are.na"** (the main button):
   - Kim registers an OAuth application at <https://www.are.na/oauth/applications>. Redirect URIs: the live page (`https://mildlydiverting.github.io/are.na-toolkit/arena-midwintering.html`) and the local preview (`http://localhost:8000/arena-midwintering.html`). Only the **client ID** goes in the code; it's public by design. If the form shows a client secret, it is **not used and never goes in the repo**.
   - Flow: make a random `code_verifier` and `state`, keep them in `sessionStorage`, then redirect to `https://www.are.na/oauth/authorize?client_id=…&redirect_uri=…&response_type=code&scope=write&state=…&code_challenge=…&code_challenge_method=S256`. On return, check `state`, then `POST https://api.are.na/v3/oauth/token` with `grant_type=authorization_code`, `client_id`, `code`, `redirect_uri` and `code_verifier`.
   - **Keep the glimmers state across the redirect.** The redirect leaves the page, so save the URL state (§7) and the wish and name in `sessionStorage` before leaving, restore them on return, then delete them. (This is the one exception to "the wish is never stored": it stays in this tab only, for the length of the sign-in.)
   - Clear `code` and `state` from the address bar with `history.replaceState` after the exchange.
2. **Paste a personal access token**: the existing shared `auth-step`, as in the other tools, for people who prefer it.

**Either way, the token is stored like the other tools' tokens:** in memory by default, in `localStorage` only when "Remember me" is ticked, with a Sign out button that forgets it. Use the shared key `arena_toolkit_pat` so one sign-in carries across the toolkit (check whether an OAuth token should share that key or have its own; note the choice).

**Still to check against the OpenAPI spec before coding:**
- whether a refresh token comes back, and how long the access token lasts;
- the exact error shape when the user cancels on are.na's page;
- CORS on the token endpoint from `github.io` (it should allow it, as PKCE is meant for browser apps; test early).

**Later, toolkit-wide:** "Sign in with are.na" would suit every tool that writes (merge, duplicate finder, palimpsest editing). Build it inside arena-midwintering first; once it works, propose adding it to `shared/widgets/auth-step.js`. That needs Kim's go-ahead, as `shared/` changes do.

**Not doing (recorded for later):** a relay holding a key for a "midwintering" account, which would let people post without an are.na account. It would need a server outside GitHub (Cloudflare Worker or Kim's Ionos server), spam protection and an encrypted secret. Revisit only if lots of people without are.na accounts ask.

**Unknowns to test early:**
- CORS on the S3 `PUT` from a browser on `github.io`.
- Whether a GIF block keeps its animation.
- The write rate budgets (one post per click is well inside any limit).

---

## 10. Phase 7 — ship (Sonnet)

- Swap `POST_CHANNEL` for the release choice (§9.3). Don't ship with the private test channel.
- Breakpoint pass (phone width, full screen on a phone).
- Check all four themes using `?theme=`.
- Write the tool's `README.md`, then add a card on `docs/index.html` with a preview image and SEO metadata like the other pages.
- `node arena-midwintering/build.js --docs`, then update the `AGENTS.md` tool table.
- Kim commits and pushes.

---

## 11. Files

```
arena-midwintering/
├── src/
│   ├── index.html      # @include shared/ui/*, shared/api/*, shared/colour/*, ./app.js
│   ├── app.js          # wizard state S, steps, render()
│   ├── drift.js        # pure motion engine and DRIFT constants (§5)
│   ├── drift.test.js
│   ├── url-state.js    # parse/serialise §7 (+ test)
│   ├── wish.js         # pure: wish → title, description, alt text (+ test)
│   ├── render.js       # canvas drawing, theme tokens, chrome
│   ├── gif.js          # frame loop + gifenc
│   ├── oauth.js        # PKCE sign-in: verifier, redirect, token exchange (+ test for the pure parts)
│   ├── post.js         # POST_CHANNEL (dev); postGlimmers({ channelId, … }): presign → PUT → create block
│   └── styles.css
├── dist/arena-midwintering.html
├── build.js
├── README.md
└── NOTES.md
```

---

## 12. Model split

| Phase | Who | Why |
|---|---|---|
| 0 Promote shared | Sonnet | Mechanical, but check with the `dist` diff |
| 1 Skeleton + Source | Sonnet | Reuse of existing patterns |
| 2 Drift engine | Sonnet builds, Opus reviews | The loop maths and depth rates are the bits that have to be exactly right |
| 3–4 Canvas, URL | Sonnet | |
| 5 GIF | Sonnet, Opus reviews | Size/quality trade-offs |
| 6 Wish and post | Sonnet; Kim on the copy | Kim's go-ahead before any live write; the wording matters |
| 6 Sign in (OAuth PKCE) | Sonnet builds, Opus reviews | Auth flows are easy to get subtly wrong; Kim registers the app |
| 7 Ship | Sonnet | |

---

## 13. Open questions for Kim

1. **GIF on are.na:** answered by the spike in §8.0. The defaults (600 px, 12.5 fps, 24 s) are a starting point to tune once that result is in.
2. **Wish copy:** Kim to supply (§9.1).

**Settled 28 Nov:** small stars behind, with depth-based fall rates (§5.2); Shuffle re-rolls the layout only (§6); block title is the start of the wish (§9.1); wish and name both optional (§9.1); `midwintering` is public with no moderation, and own channels are an optional extra (§9.3); everyone signs in to post, via "Sign in with are.na" (OAuth PKCE) or a pasted key, with no server (§9.4).

---

## 14. Related experiment: reflective search spikes (1 December 2026)

A separate spike now exists in `arena-reflective-search-spikes/`. It is **not integrated into this Midwintering build** and does not alter the decisions or phase sequence above. Its purpose is to test two possible future steps independently before deciding how to incorporate them:

1. **Text to words:** a written reflection is sent to an AI endpoint; the response is exactly three evocative individual words.
2. **Words to images:** the three terms can be edited and searched separately through Are.na v3, returning up to 12 images per term in one continuous grid.

The spike has its own README, work log and model handover in that folder. It uses a Cloudflare Worker to keep provider credentials off the client. Mistral and Cloudflare Workers AI are both implemented behind a provider adapter; provider choice and fallback are configured in the Worker. Cloudflare's GLM-4.7-Flash adapter disables thinking for this short task, and a direct Cloudflare test has succeeded. Current configuration is Mistral primary with Cloudflare fallback.

**Integration is a later decision.** Keep the two spike pages and modules standalone for now. If they are adopted, treat them as separate Midwintering steps and reuse their exported client functions rather than copying their page-level UI. Review the spike handover before touching it. No changes to the existing Midwintering experience, shared UI or Are.na content writes are implied by this experiment.
