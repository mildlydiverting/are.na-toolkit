# arena-midwintering: handoff (updated 9 December 2026)

Read after `arena-midwintering-build-plan.md`. `NOTES.md` is the technical state; `LOG.md` is the history. Todos live in Kim's Workflowy now, not TaskPaper.

## State

Branch **`midwintering-flow`** (off `main`; the old `arena-midwintering`, `arena-palette-v2` and `reflective-word-provider-fallback` branches were merged and deleted on 8 Dec).

Phases 0 to 6 of the original plan are built and live on `main` (<https://mildlydiverting.github.io/are.na-toolkit/arena-midwintering.html>): sign-in, Source and Pick, glimmers canvas, bookmarkable view, PNG/GIF export, wish and post (tested posts: blocks 53442877 PNG, 53653806 GIF, both to the private `zz-test-channel`).

**The flow has been redesigned (8 to 9 Dec): plan §13.** Ten screens, full-screen experience, light header, stepper kept. Clickable mockup: `mockups/flow-mockup.html` (open it locally; the dashed "build notes" boxes say what's built and what's new per screen). The mockup is a sketch, not code to copy: build in the toolkit's components and tokens.

## Done 9 December: phase 1 of §13.4, the full-screen shell (not committed, not published)

- `src/flow.js` (+ test): the ten screens and the rules for moving between them.
- `app.js`: ten screens. Your image = old Source and Pick on one screen; Stars = glimmers; Your wish; Ready to send (PNG/GIF choice now here); Sent. Welcome, Arriving, Looking back, Your words and Coming year are placeholders with the mockup's text. Welcome leaves out the AI privacy line and the how it works / privacy / terms links until they are real.
- Layout: header, screen, bottom bar (`100dvh`). Stepper is dots plus the current name (Kim, 9 Dec), laid out in `styles.css`; `shared/ui/` untouched. Footer only on Sent.
- Screens fade in (not a true cross-fade); none with reduced motion.
- Checked in the browser at desktop and 375 px: walk-through to Ready to send, `?block=`, `?view=full`.
- **Not checked:** sending, the Sent screen itself, and the sign-in round trip (live page only; test after publishing).

## Next

**Kim looks at phase 1 and commits.** Then phase 2 of §13.4 (Welcome and Arriving), after asking Kim. One phase at a time. The older items still stand: alt text double space after "snow," (fix its test too), Opus review of `drift.js`, 16:9 video loop download, ship list (§10), and **swapping `POST_CHANNEL` for `midwintering` last**.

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
