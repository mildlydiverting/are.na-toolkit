# arena-midwintering: handoff (28 November 2026)

Read after `arena-midwintering-build-plan.md`. `NOTES.md` is the current technical state; `LOG.md` is what has been done and why.

## Where we are

Branch `arena-midwintering` (off `arena-palette-v2`). Phases 0 and 1 are committed and Kim has checked Phase 1 in a browser. Phase 2 (`src/drift.js`, `drift.test.js`) is built and passes under plain Node; Kim commits it, so run `git log --oneline -5` to see whether that has happened.

| Phase | State |
|---|---|
| 0 Promote shared code | Done, committed |
| 1 Skeleton and Source | Done, committed, checked in a browser |
| 2 Drift engine | Committed; Opus maths review pending |
| 3 Canvas | Built; Kim has previewed it |
| 4 Bookmarkable view | Built (not committed); Kim to preview and test |
| 4 Bookmarkable view, 5 Export, 6 Wish and post, 7 Ship | Not started |

## Phase 3, the canvas (plan §6): built 28 Nov, awaiting Kim's check

The steps below were followed; see `NOTES.md` for what was built and one deviation (no `aria-pressed`). Phase 4 (bookmarkable view) is built too; next is Phase 5, export (start with the §8.0 GIF spike, which needs Kim's go-ahead for a live write).


1. Include `shared/colour/stars.js` then `./drift.js` in `src/index.html` (stars first: `drift.js` uses `pngRandom`). `drift.js` imports from `../../shared/colour/stars.js`; the include resolver strips it.
2. Replace the Glimmers placeholder in `app.js` with a square `<canvas>` frame, scaled for `devicePixelRatio`, driven by `requestAnimationFrame` using `starAt(star, now mod T)`. Draw each star with the asterisk path as palette does (`ctx.scale(h/8, h/8)`, `translate(-3.5, -4)`, rotate by `rotation`).
3. Theme: read the page-background and ink tokens with `getComputedStyle` (names are in `shared/ui/tokens.css`), re-read on `ThemeChooser` `onChange` and on the system colour-scheme change. Canvas background = page background token; block link and logo in the ink token.
4. Footer chrome: logo and block URL via `drawChrome` (it takes `logoColour` and `textColour`), scaled from palette's 1200 px layout. Also a real link to the block under the canvas.
5. Controls: Pause/Play (`aria-pressed`), Shuffle (new seed only; same image and colours), Full screen (rebuild the field for the screen's aspect and again on debounced resize; Escape and the button exit), Next ("Make a wish"), and a small "Choose another image" link. Offer nothing else.
6. Quiet-forever: pause when `document.hidden`, resume by the clock with no jump, no timers that build up. With `prefers-reduced-motion`, start paused on a still frame.
7. Accessibility: `role="img"` with an `aria-label` such as "Glimmers: falling stars in 16 colours from [block title]".

Also queued: stop Pick flashing for a single block (see below).

## Needs Kim

- Go-ahead before changing code (her standing rule), and before any live write to are.na. The GIF spike (§8.0) and posting both need that.
- Wish copy (§9.1), to be supplied. Placeholder is in the plan.
- She must register the are.na OAuth app (§9.4) before the sign-in work in Phase 6.
- Someone (Opus) to review `drift.js`'s maths. The notes in `NOTES.md` list what to look at.

## Open items

- Pick flash for a single block: fixed (Source shows the status), awaiting Kim's check.
- Extraction at `quality: 'hi'` reads every pixel; time it on a big original and drop to `'med'` or downscale if the page stalls.
- Palette's `CONTEXT.md` and `README.md` still mention `third_party/`, `colour.js` and `image-cache.js` in their old places.
- Decide whether an OAuth token shares the `arena_toolkit_pat` key (plan §9.4).
- GIF: size and frame rate are starting points; the §8.0 spike comes first.

## Rules and gotchas

- **Ask before changing code.** Concise answers, British English, no exclamation marks in the tool's copy. Kim commits (the shell has no git identity). `shared/ui/` changes only with her go-ahead.
- **Do not run `--docs` for palette.** `docs/` is the live site. Midwintering's own `--docs` build is for Phase 7.
- Run commands from the repo root. Preview: `python3 -m http.server 8000 --directory arena-midwintering/dist`, then <http://localhost:8000/arena-midwintering.html> (add `?theme=dusk`, `?block=<id>`). The agent's shell can't reach it; Kim previews.
- `npm test` doesn't run in the agent's Linux shell. Check pure functions with `node --input-type=module -e …`, or write a temporary copy of a test that swaps `from 'vitest'` for a tiny stand-in module; then ask Kim to run the suite.
- Deleting in the repo needs `device_request_delete_permission` (once per session). Keep scratch files outside the repo.
- Top-level names share one global scope in the built page; keep them unique across included files. `app.js` is an IIFE, so its names are local.
- The shared `ThemeChooser` gives Light, Dusk, Dark, Dawn and System; midwintering has no Neutral.
- Don't print minified files (Color Thief): they swamp the context.

## Files

`arena-midwintering/`: `arena-midwintering-build-plan.md`, `HANDOFF.md`, `LOG.md`, `NOTES.md`, `README.md`, `build.js`, `dist/`, `src/` (`index.html`, `app.js`, `colours.js`, `colours.test.js`, `drift.js`, `drift.test.js`, `styles.css`).
Shared code used: `shared/api/` (arena-client, throttle, arena-fetch, parse-input, escape, image-cache), `shared/colour/` (colour, extract, stars), `shared/third_party/` (Color Thief), `shared/widgets/auth-step.js`, `shared/ui/`.

## Phase 5 direction (29 Nov)

Kim chose: still PNG as the default export/post, with an optional GIF. Settings fixed at 600 px, 25 fps. gifenc is vendored and the GIF export is built (see the end of `NOTES.md`); waiting for Kim to try it in a browser. Next: Phase 6 (wish and post).

## Phase 6 state (29 Nov)

Built, untested in a browser: sign-in (OAuth PKCE, live page only), wish and name, review (the dry run), post to `zz-test-channel` as a PNG or GIF. Needs: `--docs` for midwintering and a push so Kim can try sign-in live (the only registered redirect), then a first test post to the test channel with her go-ahead. Then Phase 7 (swap `POST_CHANNEL`, open `midwintering`, copy, breakpoints, themes). See the end of `NOTES.md`.
