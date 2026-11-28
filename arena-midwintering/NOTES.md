# arena-midwintering: notes for the next session

Plan: `arena-midwintering-build-plan.md` (this folder). Rules: ask before changing code; British English; Kim commits; `shared/ui/` only with her go-ahead.

## State

| Phase | State |
|---|---|
| 0 Promote shared code | Done (commit on branch `arena-midwintering`). Also promoted `colour.js` and `image-cache.js` (below). |
| 1 Skeleton and Source | Built, not yet checked in a browser. Source, Pick image and extraction work on paper; Glimmers and Wish are placeholders. |
| 2 Drift engine | Not started. |

## Shared code this tool uses (all in `shared/`)

`api/`: `arena-client`, `throttle`, `arena-fetch`, `parse-input`, `escape`, `image-cache` · `colour/`: `colour`, `extract` · `third_party/`: Color Thief · `widgets/auth-step` · `ui/`.
`colour/stars.js` (logo, asterisk, `pngRandom`, `drawChrome`) is promoted but not included yet; Phase 3 needs it.
`extract.js` now imports `rgbToHex` from `./colour.js` and has its own `EXTRACT_DEFAULTS`, so `shared/` depends on no tool.

## State object `S` (`src/app.js`)

`input`, `source` ({ kind, id, slug?, meta }), `sourceError`, `grid` ([{ block, busy }] ≤ 12), `image` ({ index, block, img }), `colours` ([{ hex, proportion, role? }] ≤ 16), `seed`, `step`, `furthest`.
Module-level flags: `fetching`, `gridLoading`, `gridError`, `gridGen` (drops stale results), `imageStatus`, `imageError`, `refreshingAll`, `autoForward` (a lone block skips Pick).

## Decisions and things to know

- Extraction runs when an image is chosen (in `selectImage`), not on entering step 3, so a CORS failure shows on Pick and the person can choose another. Failure shows one message (`IMAGE_ERROR`).
- Settings: 10 base colours at `quality: 'hi'` (every pixel, `qualityValue` = 1), plus the 6 semantic swatches. **Not yet measured on large originals:** if it freezes the page for long, drop to `'med'` or downscale first.
- Proportions: base colours sum to 1 and semantic colours sum to 1 separately (as `swatchProportions` returns them). Phase 2 must normalise across all 16 before sizing stars.
- No lock on Pick (the plan asks only for Refresh per slot and Refresh all). Palette's multi-source grid logic was not copied.
- Token: optional, via the shared `auth-step` in a Connect modal (header `AccountMenu`), as in palimpsest. The OAuth "Sign in with are.na" flow (plan §9.4) comes in Phase 6.
- `?block=<id>` is read in `app.js` for now; Phase 4's `url-state.js` replaces it.
- Theme: shared `ThemeChooser` defaults (Light, Dusk, Dark, Dawn, System); no Neutral.
- Top-level names share one global scope in the built page; keep them unique across files.

## Checking

- `npm test` from the repo root (`colours.test.js` is the only test here so far).
- The agent's Linux shell can't run Vitest; it checks pure functions with `node --input-type=module -e …`, and the built page's scripts for syntax and duplicate names.
