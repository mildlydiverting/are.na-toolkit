# arena-midwintering: handoff (2 December 2026)

Read after `arena-midwintering-build-plan.md`. `NOTES.md` is the technical state; `LOG.md` is the history. Todos live in Kim's Workflowy now, not TaskPaper.

## State

Phases 0 to 6 are built and live on `main` (<https://mildlydiverting.github.io/are.na-toolkit/arena-midwintering.html>). Proven on the live page: sign-in with are.na; a PNG post (block 53442877); a GIF post (block 53653806: 600 px, 7.5 MB, animates in place, source, title, alt text and metadata all as sent). Both were posted while the page targeted the private `zz-test-channel`.

Not done: words → images (plan §11), the Opus review of `drift.js`'s maths, and the ship list (plan §10).

## Next, in order

1. Merge the spike branch `reflective-word-provider-fallback` (PR to `main`; Kim does this). It carries the rewritten plan and this handoff.
2. Words → images, one experiment at a time (plan §11). The spike is disposable; move pieces in only when they are right (shared client and throttle, tests, one grid of up to about 25 images).
3. Small fixes: alt text double space after "snow," (fix its test too); Pick step (the chosen image disappears below the thumbnails); 16:9 video loop download.
4. Opus review of `drift.js`.
5. Ship list (plan §10). **Swapping `POST_CHANNEL` for `midwintering` (id 6069237, currently private) is the very last step.**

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

`arena-midwintering/`: plan, `HANDOFF.md`, `LOG.md`, `NOTES.md`, `README.md`, `build.js`, `dist/`, `src/` (`app.js`, `drift.js`, `glimmers.js`, `url-state.js`, `gif-encode.js`, `oauth.js`, `post.js`, `colours.js`, `styles.css`, `index.html`, each with a `.test.js` where it has pure logic).
Shared: `shared/api/`, `shared/colour/`, `shared/third_party/`, `shared/widgets/auth-step.js`, `shared/ui/`.
