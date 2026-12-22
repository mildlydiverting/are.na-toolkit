# arena-palette: context note for new chat

*Rewritten 26 November 2026, updated 27 November (twice), mid-way through the v2.0 migration (branch `arena-palette-v2`). Plan: `_notes/arena-palette-notes/arena-palette-v2-build-plan.md`. This file becomes `NOTES.md` when v2.0 ships.*

## What this is

`arena-palette` is a browser tool that draws images from up to four are.na channels (or single blocks), lets you pick one, extracts a colour palette from it, and exports the result. It is part of `are.na-toolkit` (`~/Development/are.na-toolkit/`, public at <https://github.com/mildlydiverting/are.na-toolkit>).

v2.0 is a **six-step wizard** in the same shape as arena-merge and arena-duplicate-finder: **Source, Pick image, Base palette, Edit, Ramps, Export**. The layout follows the Arena Toolkit design system; none of v1's page layout survives. v2.0 went live on 13 December 2026.

## State of the build

| Step | Status |
|---|---|
| 1 Source | Built. Up to four inputs (channel slug, channel link or block link), optional token with "Remember token". Fetch resolves each one. |
| 2 Pick image | Built. Grid of 12 (a pasted block takes one slot, channels share the rest), per-slot Refresh and Lock, Refresh all (keeps locked), credit panel. A lone pasted block skips straight past this step. |
| 3 Base palette | Built. Extraction settings, proportion bars for both the base and the semantic palette, base swatches with colour names, read-only semantic palette. Click a swatch to copy its hex. |
| 4 Edit | Built. The chosen image with a draggable circle per colour (mouse, touch or arrow keys; rules in `edit.js`, pixel reading in `sample.js`), beside (two thirds to one third) a list to lock, reorder (drag the six-dot handle, or arrow keys on it), remove, add or reset. Locking freezes a colour (no dragging or removing; reordering still works). Locked, changed and added colours survive re-extraction. The row you are on gets a stronger ring round its circle. No typed colour fields. |
| 5 Ramps | Built. Always on. Settings (closed by default): tones per colour (3–11, default 7), lightest (0.95) and darkest (0.20) lightness, hue rotation (±30°). One ramp per base colour, the extracted colour marked "tone N of M". Click a tone to copy its hex. Hue drift is not in the UI yet. |
| 6 Export | Built. A PNG preview beside the PNG style list (Bars, Dots, Dots on the image, Stars) and four ticks: Base colours, Semantic palette and Ramps (these apply to every download, all ticked by default) and Background (PNG only, the theme's page colour). A Download PNG button sits under the ticks. Then the source block with a copy-link icon, colour searches, and three download columns at the foot (PNG, SVG, hex, RGB, HSL, CSS, ASE, GPL, Procreate, Simple Colour Palette JSON, Copy all hex). ASE's base group is named "arena block {id}". |

**Signing in and adding to are.na.** Palette has its own are.na app (client ID in `app.js`; redirect address is the live page, so sign-in only works there; elsewhere, connect a token). `shared/api/oauth.js` is the sign-in (copied from Midwintering, settings passed in) and `shared/widgets/auth-step.js` keeps the token under `arena_palette_token`. Export has "Add to are.na": pick one of your channels or paste one (shared channel finder; Source boxes use it too once connected), review, press Add (`post.js`: presign, upload the PNG, create the block). Work in progress is held in sessionStorage during the sign-in redirect.

Saved in localStorage: sources, token (only while "Remember token" is ticked), extraction settings, and the theme (Neutral by default). v1's saved values are migrated once.

A `?source=` link takes anything a Source box does (block or channel, slug or URL), fetches it at once, and leaves the saved sources alone until one is edited. Nothing about the palette itself is saved.

## Files (`arena-palette/src/`, ES modules inlined by `@include` markers in `index.html`)

- `app.js`: the wizard. State lives in one object `S` (sources, token, grid, image, extract, palette, semantic, ramps, export, step, furthest); each step has a `step…()` function that returns its DOM, and `render()` rebuilds the rail and pane. Step 3 redraws only its results panel so the settings controls keep focus.
- `parse-input.js`: `parseSourceInput` (channel / block / invalid) and v1's `parseArenaSlug`
- `arena-fetch.js`: are.na v3 reads: `fetchChannelMeta`, `fetchBlock`, `fetchBlockAtPage`, `fetchChannelImages`, `imageFromBlock`
- `grid.js`: `planGridSlots`, how the 12 slots are shared between sources
- `image-cache.js`: each image loads once
- `extract.js`: Color Thief wrapper (`extractPalette(img, settings)`, `extractSwatches`, `swatchProportions`, `applyFloor`)
- `colour.js`: hex / RGB / HSL conversion and text colour (v1's HSL tints and shades are gone; ramps are OKLCH in `ramps.js`)
- `ramps.js`: pure OKLCH ramps: `toneLadder`, `rampFor(hex, opts)` → `{ steps, markerIndex }`, `rampsFor(palette, opts)`. Uses the global `culori`; the extracted colour is kept verbatim at its marker. Hue drift is implemented (degrees per 1.0 of lightness, `hueDrift: { tint, shade }`) but has no control yet.
- `names.js`: color.pizza lookup (`fetchColorNames`, `nameFor`, `nameKey`)
- `storage.js`: keys, `loadPaletteStorage` (with the v1 migration), `savePaletteStorage`
- `escape.js`: `escapeHtml`, `safeUrl`
- `exports/`: `text.js` (hex, RGB, HSL, CSS, SCP, GPL, and `buildExportContext`), `ase.js`, `procreate.js`, `png.js` (bars, dots, stars), `svg.js` (a canvas stand-in so the same renderers write SVG), `search-links.js` (colour searches on TinEye, Designspiration, Behance); `export-fixture.js` is the shared test context
- `styles.css`: layout only. `third_party/`: Color Thief 3.5.0 (MIT) and culori 4.0.2 (MIT, `culori.min.js`, exposes the global `culori`), each with its licence
- Tests sit beside the code (`*.test.js`; `npm test` from the repo root)

Top-level names must be unique across all files, because the include resolver inlines them into one script. Build with `node arena-palette/build.js` (`--watch` rebuilds on save, `--docs` also copies to `docs/`). Preview with `python3 -m http.server 8000 --directory arena-palette/dist`.

## What's left (see the plan, section 10)

- **Hue drift:** try it on three real images from Kim's channels; keep the control or cut it and note why in NOTES.md.
- **Colour names for ramp tones:** not looked up (ramp tones show hex only).
- **Ramp settings are not saved** between sessions (the plan has them in `arena-palette-settings-v2`).
- **Phase 5:** breakpoint pass, v2.0 version string and screenshot, `--docs` build, README, NOTES.md (replaces this file), update the `AGENTS.md` tool table, push.
- `Slider` and `OptionList` were added to `shared/ui` for this tool; check they are also in the artifact before shipping.
- The layout of the extraction settings panel is a "revisit later".
- Kim's todo list for this tool is `TODO-arena-palette.md` in the project's Dropbox folder (`are.na-toolkit-dbx`): a review of naming across palettes, blocks and downloads, among other items.

## Handoff: picking this up in a new chat

1. Read this file, then the plan (`claude/arena-palette-v2-build-plan.md` in Project knowledge), then `claude/arena-palette-v2-handoff.md`.
2. Kim's rules: ask before changing code; be concise; British English; she commits (the shell has no git identity); `shared/ui/` is changed only with her go-ahead.
3. `npm test` can't run in the agent's Linux shell (the Mac `node_modules` has a macOS binding), so verify pure functions with `node --input-type=module -e …` and ask Kim to run the suite.
4. Preview: `python3 -m http.server 8000 --directory arena-palette/dist` must keep running. In a cloud session the built-in browser pane could not reach it the last time; if so, ask Kim to open it and report.
5. Top-level names share one global scope in the built page, so keep them unique across files.

## Architecture facts worth keeping

- Are.na API v3 only (`https://api.are.na/v3`). Never v2.
- Every read goes through the shared throttle (paced to the account's tier, 150 ms at the least, learned from `X-RateLimit-Tier`; 429 backoff of 2, 4 and 8 s) via `createArenaClient({ throttle })`; stop on a persistent 429.
- Image URLs: `image.src` (original), `image.small.src` (thumbnail). Colour extraction loads the original with `crossOrigin = 'anonymous'`.
- Random fetch: channel meta for the total count, then `per=1&page={random}` with up to 12 retries to land on an Image block.
- Color Thief v3: use `c.array()` for `[r,g,b]`, not `.rgb` or `._r._g._b`.
- `applyFloor(items, minProp)` normalises proportions (1% floor for the bar, 5% for the semantic roles).
- A palette entry is `{ hex, name, proportion, locked, source }`. `name` is `undefined` until looked up and `''` when color.pizza has no name.
- **Colour names:** `https://api.color.pizza/v1/`, batched as comma-separated hex values without `#`. Maps are keyed lower-case without the `#`; always use `nameFor(nameMap, hex)` and `nameKey(hex)`.
- Exporters take a context from `buildExportContext({ image, palette, semantic, ramps })`; `ramps` is `rampsFor(...)` output (or `null` for base colours only). `rampLayout(ramp)` in `exports/text.js` turns a ramp into labelled steps (`tint N` counting away from the base, the base, `shade N`), so ramps can be any length; builders (`buildHex`, `buildAse`, …) are pure and snapshot-tested. PNG renderers take `buildRendererData({ image, imageEl, palette, semantic, ramps })`: ramps are drawn darkest first on an even grid (bars), as a flowing grid that shrinks past 100 dots (dots), or as seeded, area-weighted asterisks (stars, seeded from the block id so the preview matches the download).
- `exportSlug(image)` strips the are.na hash from the channel slug and adds the block id, e.g. `chromatic-block-44858120`; a pasted block is `block-<id>`.

### Are.na v3 API, confirmed image fields

`image.blurhash` is present in v3. `dominant_color` is not (earlier sources claiming it were wrong). Variants: `small`, `medium`, `large`, `square`, `src` (original), all served from the `images.are.na` CDN. Thumbnail URLs are base64-encoded resize parameter objects, not signed paths.

### BlurHash — average colour extraction

https://github.com/woltapp/blurhash

The DC component (digits 2–5 of the blurhash string, 0-indexed) encodes the average colour of the image as a 24-bit sRGB value in base 83. Decodable without the full algorithm — just 4 characters, a base-83 lookup, and a bit-shift.

```js
function blurhashDominantColor(blurhash) {
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#$%*+,-.:;=?@[]^_{|}~';
  const decode83 = str => [...str].reduce((v, c) => v * 83 + chars.indexOf(c), 0);
  const val = decode83(blurhash.slice(2, 6));
  return [(val >> 16) & 0xff, (val >> 8) & 0xff, val & 0xff]; // [r, g, b]
}
```

---

## Session history

### 2026-04-16 — PNG export + renderers (v1.x)

Two renderer test harnesses (`bars2-renderer.html`, `dots1-renderer.html`) integrated into `main.js`. Blurred background implemented via multi-pass downscale + ping-pong (40px floor). Export filenames via `exportSlug()`.

### 2026-05-25 — v1.24–v1.29

**v1.24** — ASE, GPL, Procreate exports (`exportAse`, `exportGpl`, `exportProcreatePalette`, `downloadBinary`)

**v1.25** — Credit block reorder, palette column reorder, tokenHint link colour fix

**v1.26** — `swatchLabel` + `cssSlug` helpers; unified label format across all exports; CSS vars name-slugged; SCP JSON restructured (`palette/semantic/tintsShades`); export order standardised (base → semantic → tints/shades); credit block final order (title → desc → source → via → view on are.na)

**v1.27** — Extracted colours section added (proportion bar + legend with names) between existing bar and semantic section

**v1.28** — `exportRgb` and `exportHsl` split from old `exportRgbHsl` (two separate files: `-rgb.txt`, `-hsl.txt`)

**v1.29** — Duplicate proportion bar removed (single "extracted colours" section remains); colour name lookup key fix (`hex.slice(1)` not `hex` — fixes names not appearing); `patchColorLabels` extended to update extracted colours legend; channel slug overlays removed from thumbnail grid; `parseArenaSlug` added for URL → slug parsing on channel inputs

---

---

## Deferred / known issues

- **Colour sort:** hue-order sort before export, not implemented.
- **PNG metadata:** tEXt/iTXt chunk embedding not implemented.
- **Bars renderer background:** transparent, on purpose for now.
- **ASE / GPL / Procreate labelling:** swatch names could be refined; semantic role names in labels TBD.
- **CORS for PNG export:** some image hosts block cross-origin canvas reads. The Pick step and the PNG export report this; check from a real public origin as well as localhost.
- **`shared/` extraction:** `arena-fetch.js` and `parse-input.js` are ready to move to `shared/api/` the day another tool (picks) needs them.

---

## Working approach

- Iterative, targeted changes, not large rewrites unless necessary.
- Ask before making changes to code. Commit in small steps; never commit `_claude/` or `.claude/`.
- British English in UI copy. CSS CUBE methodology: <https://cube.fyi>.
- No npm runtime dependencies; third-party libraries are copied into `src/third_party/` and inlined. Dev tooling (Vitest) is fine.
