# arena-midwintering: handoff (updated 9 December 2026)

Read after `arena-midwintering-build-plan.md`. `NOTES.md` is the technical state; `LOG.md` is the history. Todos live in Kim's Workflowy now, not TaskPaper.

## State

Branch **`midwintering-flow`** (off `main`; the old `arena-midwintering`, `arena-palette-v2` and `reflective-word-provider-fallback` branches were merged and deleted on 8 Dec).

Phases 0 to 6 of the original plan are built and live on `main` (<https://mildlydiverting.github.io/are.na-toolkit/arena-midwintering.html>): sign-in, Source and Pick, glimmers canvas, bookmarkable view, PNG/GIF export, wish and post (tested posts: blocks 53442877 PNG, 53653806 GIF, both to the private `zz-test-channel`).

**The flow has been redesigned (8 to 9 Dec): plan §13.** Ten screens, full-screen experience, light header, stepper kept. Clickable mockup: `mockups/flow-mockup.html` (open it locally; the dashed "build notes" boxes say what's built and what's new per screen). The mockup is a sketch, not code to copy: build in the toolkit's components and tokens.

## Done 9 December

**Phase 1, full-screen shell** (committed, `b3b6098`): `src/flow.js`, ten screens in `app.js`, header and bottom bar, dot stepper. Kim had a brief look on phone: ok.

**Phase 2, Welcome and Arriving** (not committed, not published):
- Welcome: sign in or paste a token first, with a quiet "Carry on without signing in". Sign-in return goes to Arriving (or Ready to send if there were glimmers).
- Arriving: `src/year.js` (+ test) gathers the person's own images from the last 12 months; `src/arriving.js` draws the lines and fading images. Result is kept in `S.year` for Looking back's strip.
- **Styles rule (Kim, 9 Dec): keep styles and tokens separate.** Sizes and timings are in `src/tokens.css`, looks in `src/styles.css`; JS only passes CSS random numbers.
- Choices made without asking, for Kim to check: "this year" = last 12 months; images the person *added* (v3 can't list what they connected); count and sample, not load everything (about 12 requests).
- **Limit:** are.na lists at most 10,000 results, so a very heavy user (Kim: 10,000 images since mid-October) sees "More than 10,000" and images from recent weeks only.
- Checked with a stubbed sign-in against real public data. **Not checked:** real sign-in round trip (live page only), sending, the Sent screen.

## Next

**Kim looks at phase 2.** Then phase 3 of §13.4 (Looking back and Coming year), after asking Kim. The older items still stand: alt text double space after "snow," (fix its test too), Opus review of `drift.js`, 16:9 video loop download, ship list (§10), and **swapping `POST_CHANNEL` for `midwintering` last**.

## Rules and gotchas

- **Ask before changing code.** Concise, British English, no exclamation marks in the tool's copy. `shared/ui/` only with Kim's go-ahead. **Any write to are.na needs her go-ahead each time**; she presses Post herself and the agent reads blocks back with the are.na tools.
- **Other sessions share this repo** (palette, `shared/api` throttle and rate limits). Run `git status` first and leave files you didn't change alone.
- **Git:** Kim commits and pushes. If she asks the agent to commit, use one-off `-c user.name/-c user.email` (never change config); deleting needs `device_request_delete_permission` or git leaves `.lock` files. The agent can't push or fetch. Pages serves `main`/`docs`, so work reaches the live site only after a merge.
- **`--docs`:** `node scripts/build-all.js --docs` is refused without tool names. Use `node scripts/build-all.js --docs arena-midwintering`, or `node build.js --docs` from `arena-midwintering/`. **Never publish palette**: `docs/` is live and `main` has palette v1.32.
- Preview: `python3 -m http.server 8000 --directory arena-midwintering/dist`, then <http://localhost:8000/arena-midwintering.html> (add `?theme=dusk`, `?block=<id>`). Sign-in works only on the live page.
- In Claude Code on the Mac (9 Dec), `npx vitest run` works and the preview browser can read public are.na channels. Cowork's shell can do neither. are.na is read through the connector tools (`getBlock`, `getChannel`).
- Top-level names share one global scope in the built page; keep them unique across included files. `app.js` is an IIFE.
- Don't print minified files (Color Thief, gifenc).
- Never ask Kim to paste an API key or token into chat.

## Files

`arena-midwintering/`: plan, `HANDOFF.md`, `mockups/flow-mockup.html`, `LOG.md`, `NOTES.md`, `README.md`, `build.js`, `dist/`, `src/` (`app.js`, `drift.js`, `glimmers.js`, `url-state.js`, `gif-encode.js`, `oauth.js`, `post.js`, `colours.js`, `styles.css`, `index.html`, each with a `.test.js` where it has pure logic).
Shared: `shared/api/`, `shared/colour/`, `shared/third_party/`, `shared/widgets/auth-step.js`, `shared/ui/`.
