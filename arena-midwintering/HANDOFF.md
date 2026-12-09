# arena-midwintering: handoff (updated 9 December 2026)

Read after `arena-midwintering-build-plan.md`. `NOTES.md` is the technical state; `LOG.md` is the history. Todos live in Kim's Workflowy now, not TaskPaper.

## State

Branch **`midwintering-flow`** (off `main`; the old `arena-midwintering`, `arena-palette-v2` and `reflective-word-provider-fallback` branches were merged and deleted on 8 Dec).

Phases 0 to 6 of the original plan are built and live on `main` (<https://mildlydiverting.github.io/are.na-toolkit/arena-midwintering.html>): sign-in, Source and Pick, glimmers canvas, bookmarkable view, PNG/GIF export, wish and post (tested posts: blocks 53442877 PNG, 53653806 GIF, both to the private `zz-test-channel`).

**The flow has been redesigned (8 to 9 Dec): plan §13.** Ten screens, full-screen experience, light header, stepper kept. Clickable mockup: `mockups/flow-mockup.html` (open it locally; the dashed "build notes" boxes say what's built and what's new per screen). The mockup is a sketch, not code to copy: build in the toolkit's components and tokens.

## Next: phase 1 of §13.4, the full-screen shell

**Ask Kim before changing code.** Proposed approach (agreed in outline, not yet started):

1. **New `src/flow.js`**: the 10 screens (id, label, breadcrumb name) and pure navigation rules (which screens can be reached, what Back and Continue do), with Vitest tests.
2. **Layout: one full-window stage** (`100dvh`):
   - Header: breadcrumb top left (Are.na Tools / Midwintering / *screen name*); theme chooser and account top right. Very light.
   - Middle: the current screen, centred.
   - Bottom bar: ← Back left, **Continue right, same place and style on every screen, never covered** (including by the stars), with the stepper between them.
3. **`app.js` moves from 4 steps to 10 screens, reusing what works:**
   - Your image (5): current Source and Pick, until search lands in phase 4.
   - Stars (6): current glimmers canvas.
   - Your wish (8) and Ready to send (9): current wish form, review and post.
   - Sent (10): current done state.
   - Arriving, Looking back, Your words, Coming year: placeholders with the mockup's text.
4. Screens cross-fade; no fade with reduced motion.
5. Keep working: bookmarks (`?block`, `?view=full`) and the OAuth return, which now lands on Ready to send.
6. Toolkit footer only on Sent (credits per §13.1).

**Open questions for Kim before building:**

1. Stepper style: small dots with only the current screen's name, or all 10 names in a row that scrolls?
2. The shared `ATK.Stepper` is a vertical rail. OK to lay it out horizontally in midwintering's own `styles.css`, without touching `shared/ui/` (rule 8)?

After phase 1, carry on through §13.4 one phase at a time, checking with Kim between each. The older "Next" items still stand: alt text double space after "snow," (fix its test too), Opus review of `drift.js`, 16:9 video loop download, ship list (§10), and **swapping `POST_CHANNEL` for `midwintering` last**.

## Rules and gotchas

- **Ask before changing code.** Concise, British English, no exclamation marks in the tool's copy. `shared/ui/` only with Kim's go-ahead. **Any write to are.na needs her go-ahead each time**; she presses Post herself and the agent reads blocks back with the are.na tools.
- **Other sessions share this repo** (palette, `shared/api` throttle and rate limits). Run `git status` first and leave files you didn't change alone.
- **Git:** Kim commits and pushes. If she asks the agent to commit, use one-off `-c user.name/-c user.email` (never change config); deleting needs `device_request_delete_permission` or git leaves `.lock` files. The agent can't push or fetch. Pages serves `main`/`docs`, so work reaches the live site only after a merge.
- **`--docs`:** `node scripts/build-all.js --docs` is refused without tool names. Use `node scripts/build-all.js --docs arena-midwintering`, or `node build.js --docs` from `arena-midwintering/`. **Never publish palette**: `docs/` is live and `main` has palette v1.32.
- Preview: `python3 -m http.server 8000 --directory arena-midwintering/dist`, then <http://localhost:8000/arena-midwintering.html> (add `?theme=dusk`, `?block=<id>`). Sign-in works only on the live page.
- The agent's shell can't reach `api.are.na` or S3 and can't run Vitest; it uses a throwaway stand-in and Kim runs `npm test`. are.na is read through the connector tools (`getBlock`, `getChannel`).
- Top-level names share one global scope in the built page; keep them unique across included files. `app.js` is an IIFE.
- Don't print minified files (Color Thief, gifenc).
- Never ask Kim to paste an API key or token into chat.

## Files

`arena-midwintering/`: plan, `HANDOFF.md`, `mockups/flow-mockup.html`, `LOG.md`, `NOTES.md`, `README.md`, `build.js`, `dist/`, `src/` (`app.js`, `drift.js`, `glimmers.js`, `url-state.js`, `gif-encode.js`, `oauth.js`, `post.js`, `colours.js`, `styles.css`, `index.html`, each with a `.test.js` where it has pure logic).
Shared: `shared/api/`, `shared/colour/`, `shared/third_party/`, `shared/widgets/auth-step.js`, `shared/ui/`.
