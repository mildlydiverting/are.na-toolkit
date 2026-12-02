# arena-midwintering: handoff (1 December 2026)

Read after `arena-midwintering-build-plan.md`. `NOTES.md` is the current technical state; `LOG.md` is what was done and why. This file says where things stand and what is next.

## Where we are

Phases 0 to 6 are built and live on `main` (page: <https://mildlydiverting.github.io/are.na-toolkit/arena-midwintering.html>). Kim has tried it in a browser: **sign-in with are.na works**, and a **first real PNG post to `zz-test-channel` worked** (block 53442877, read back: image, title, description, alt text, source URL and metadata all as sent). Not yet tried live: the optional **GIF post** and the public channel.

| Phase | State |
|---|---|
| 0 Shared code, 1 Skeleton and Source, 2 Drift engine, 3 Canvas, 4 Bookmarkable view | Done and live |
| 5 Export | Done: PNG (1200 px) default, optional GIF (600 px, 25 fps, about 13 MB) |
| 6 Sign-in, wish and post | Done and live; PNG post proven; GIF post untried |
| 7 Ship | Not started (list below) |
| Opus maths review of `drift.js` | Still pending |

The last midwintering commit is `0fbfd4a` (source title, no name field, new copy), merged to `main` by Kim. Check with `git log --oneline -5 -- arena-midwintering`.

## Decisions (Kim) that are settled

- **PNG is the default export and post; GIF is optional** (only GIF animates in place on are.na; video, WebP and AVIF are out for posting; video download stays an idea in her Obsidian notes).
- **GIF:** 600 × 600, 25 fps (20 fps was juddery), one 30 s loop = 750 frames, loops forever; global palette, full frames (delta frames saved nothing).
- **Token:** midwintering's own key `arena_midwintering_token`, not the shared `arena_toolkit_pat`.
- **OAuth:** PKCE, no secret. Only the live page is registered as a redirect (are.na wouldn't take a localhost one), so "Sign in with are.na" shows only there; elsewhere, paste a token. Client ID is in `src/oauth.js` (it was once copied three characters short: take it from the app page). The client secret was pasted into a chat once; Kim was asked to regenerate or delete it.
- **No name field** (are.na shows the poster). **The wish is passed on as typed** (markdown allowed, links included). Source on every post: URL = live bookmark link, title = "midwintering (animated view)".
- Kim confirmed the source now comes through.

## Next (Phase 7 and loose ends)

1. **GIF post test** (with Kim's go-ahead): the first large upload and how are.na shows a posted GIF.
2. **Public channel:** swap `POST_CHANNEL` (`src/post.js`, currently the private `zz-test-channel`, id 5885323) for `midwintering`, and open that channel so anyone can add. Handle "you can't add to this channel" kindly (the message exists; check the wording).
3. Optional "also add to my channels" with the shared `channel-finder` (plan §9.3).
4. **Copy:** Kim has edited some text (hint, alt text, page copy); the wish question is still my placeholder in `COPY` (`src/post.js`). The alt text has a double space after "snow,".
5. Phone-width pass; all four themes via `?theme=`.
6. `AGENTS.md` tool table and the root `README.md` tool list; a README for midwintering exists but check it.
7. **Opus review of `drift.js`'s maths** (the notes in `NOTES.md` list what to look at).
8. Open item: extraction at `quality: 'hi'` reads every pixel; time it on a big original.
9. Housekeeping for Kim: delete `node_modules/.spike/` and the test blocks in `zz-test-channel` (the agent never deleted any).

## Related work, not part of this build

`arena-reflective-search-spikes/` (branches `reflective-search-spikes`, `reflective-word-provider-fallback`) is a separate experiment: a reflection sent to an AI endpoint (Cloudflare Worker) returns three words, which are searched on are.na. Plan §14 says it is **not integrated**; read its own handover before touching it.

## Rules and gotchas

- **Ask before changing code.** Concise answers, British English, no exclamation marks in the tool's copy. `shared/ui/` changes only with Kim's go-ahead. **Any write to are.na needs her go-ahead each time**; she presses Post herself, and the agent reads blocks back with the are.na tools.
- **Git:** Kim usually commits and pushes. If she asks the agent to commit: the workspace has no git identity (use one-off `-c user.name/-c user.email` from an earlier commit; never change config), and deleting needs `device_request_delete_permission` (once per session) or git leaves `.lock` files. The agent can't push (no credentials). **Pages serves `main`/`docs`**: work reaches the live site only after a merge to `main`.
- **`--docs`:** midwintering's own `node build.js --docs` (run from `arena-midwintering/`) is fine. **Never run `--docs` for palette**: `docs/` is live and `main` has palette v1.32.
- Preview: `python3 -m http.server 8000 --directory arena-midwintering/dist`, then <http://localhost:8000/arena-midwintering.html> (add `?theme=dusk`, `?block=<id>`). The agent's shell can't reach it, and sign-in won't work there (live page only).
- `npm test` doesn't run in the agent's Linux shell; the agent uses a throwaway stand-in for Vitest (`/tmp/stub/vitest.mjs`, recreate if gone) and Kim runs the real suite. Bundle check: `node /tmp/chk.mjs arena-midwintering/dist/arena-midwintering.html` (syntax, duplicate top-level names across included files; recreate if gone).
- Top-level names share one global scope in the built page; keep them unique across included files. `app.js` is an IIFE.
- `api.are.na` and S3 are unreachable from the agent's shell; are.na is reached through its connector tools (`getBlock`, `getChannel`, and so on), read-only unless Kim agrees.
- Don't print minified files (Color Thief, gifenc). The shared `ThemeChooser` gives Light, Dusk, Dark, Dawn and System.

## Files

`arena-midwintering/`: `arena-midwintering-build-plan.md`, `HANDOFF.md`, `LOG.md`, `NOTES.md`, `README.md`, `build.js`, `dist/`, `src/`: `index.html`, `app.js`, `styles.css`, `colours.js`, `drift.js`, `glimmers.js`, `url-state.js`, `gif-encode.js`, `oauth.js`, `post.js`, each with a `.test.js` where it has pure logic.
Shared code used: `shared/api/`, `shared/colour/` (colour, extract, stars), `shared/third_party/` (Color Thief, gifenc), `shared/widgets/auth-step.js`, `shared/ui/`.
