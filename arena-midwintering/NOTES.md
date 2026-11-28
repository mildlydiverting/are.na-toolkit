# arena-midwintering: notes for the next session

Plan: `arena-midwintering-build-plan.md` (this folder). Rules: ask before changing code; British English; Kim commits; `shared/ui/` only with her go-ahead.

## State

| Phase | State |
|---|---|
| 0 Promote shared code | Done (commit on branch `arena-midwintering`). Also promoted `colour.js` and `image-cache.js` (below). |
| 1 Skeleton and Source | Built and committed. Source and Pick image work in a browser; Glimmers and Wish are placeholders. |
| 2 Drift engine | Built (`src/drift.js`, `drift.test.js`), tests pass. **Waiting for the Opus review of the maths** (plan §12). Not included in `index.html` yet; Phase 3 adds it after `shared/colour/stars.js`. |

## Shared code this tool uses (all in `shared/`)

`api/`: `arena-client`, `throttle`, `arena-fetch`, `parse-input`, `escape`, `image-cache` · `colour/`: `colour`, `extract` · `third_party/`: Color Thief · `widgets/auth-step` · `ui/`.
`colour/stars.js` (logo, asterisk, `pngRandom`, `drawChrome`) is promoted but not included yet; Phase 3 needs it.
`extract.js` now imports `rgbToHex` from `./colour.js` and has its own `EXTRACT_DEFAULTS`, so `shared/` depends on no tool.

## State object `S` (`src/app.js`)

`input`, `source` ({ kind, id, slug?, meta }), `sourceError`, `grid` ([{ block, busy }] ≤ 12), `image` ({ index, block, img }), `colours` ([{ hex, proportion, role? }] ≤ 16), `seed`, `step`, `furthest`.
Module-level flags: `fetching`, `gridLoading`, `gridError`, `gridGen` (drops stale results), `imageStatus`, `imageError`, `refreshingAll`, `autoForward` (a lone block skips Pick).

## Phase 2 notes (for the maths review)

- `driftField` returns stars already in draw order (by depth, far first). Each star keeps `d`, `laps`, cycles and phases, so `starAt` needs nothing else.
- Sizes: weights are normalised across all colours (so base and semantic shares are combined, then summed to 1); height ∝ √weight × a seeded ±15% jitter, scaled to 30% coverage of side² using bounding area = 7/8·h² (as palette's `starsLayout`), then clamped to [0.025, 0.35] × side. Clamping means coverage is only exact when nothing hits a limit.
- Depth = size rank (0 to 1) ± 0.08 seeded jitter, clamped. `laps` = `LAPS[floor(d × 3)]`, so 2 / 3 / 4 laps per 24 s: 12 s, 8 s and 6 s to cross.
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
- To revisit: with a single block, Pick briefly flashes before moving on (Kim, 28 Nov).
- `?block=<id>` is read in `app.js` for now; Phase 4's `url-state.js` replaces it.
- Theme: shared `ThemeChooser` defaults (Light, Dusk, Dark, Dawn, System); no Neutral.
- Top-level names share one global scope in the built page; keep them unique across files.

## Checking

- `npm test` from the repo root (`colours.test.js` is the only test here so far).
- The agent's Linux shell can't run Vitest; it checks pure functions with `node --input-type=module -e …`, and the built page's scripts for syntax and duplicate names.
