# arena-midwintering: handoff (updated 9 December 2026)

Read after `arena-midwintering-build-plan.md`. `NOTES.md` is the technical state; `LOG.md` is the history. Todos live in Kim's Workflowy now, not TaskPaper.

## State

Branch **`midwintering-flow`** (off `main`). Kim commits and pushes; on 9 Dec they asked the agent to commit each phase and keep going. **Nothing is pushed, merged or published**; the live page on `main` is still the old four-step version.

**All of plan §13.4 phases 1 to 7 are built** (one commit each from `b3b6098`; 6 and 7 together). Clickable mockup: `mockups/flow-mockup.html`. 704 tests pass.

- Shell: `flow.js`, `app.js` (one `screenX()` per screen), header and bottom bar.
- Welcome and Arriving: `year.js`, `arriving.js`. Looking back and Coming year: `writing.js`, `freewrite.js`.
- Words and image: `words.js` (Worker), `word-search.js`; a pasted block or channel is underneath, in "Use a block or channel of your own".
- Stars: `stars-ritual.js`. Sent: glimmers, downloads, writing as Markdown, credits.
- **Kim's rule (9 Dec): styles and tokens stay separate.** Sizes and timings in `src/tokens.css`, looks in `src/styles.css`; JS only passes CSS random numbers. `shared/ui/` untouched.

**Review batches (from 12 Dec):** work follows `REVIEW-2026-12-11.md` in five batches. Batch 1 done: `channels.js` (the 19 fallback channels; `?check=channels` on the built page tests them), `src/fallback.js`, signed-out people get six random images and "Show me others". Worker CORS: `wrangler.toml` now lists port 8001 too, but **not deployed**.

Batch 2 done (13 Dec): Welcome choices give way to Begin, footer text links, progress toasts (`syncToasts` in `app.js`), errors in the flow. Posting progress is still the old Progress screen (batch 5). Kim removed two text-heavy channels from `channels.js`.

Batch 3 done (13 Dec): larger scattered images behind Looking back (signed out: the fallback handful), accumulating prompts, ten words with three shown, images drop in before the question. **The Worker needs redeploying for ten words** (`count` in the request; default stays 3, so the text-to-words spike is unaffected). Question order and the image prompt wording are still open (D7).

Batch 4 done (13 Dec): soft star entrance, one centred ritual block (breaths, words, up to three phrases, prompt; about a minute before Next), Shuffle / Full screen / block credit link at the foot, difficult phrases filtered (`difficult.js`, listed in COPY.md). `drawChrome` takes an optional font; palette unchanged. Pause button removed (Kim's D12): flag for accessibility. Next is batch 5.

Batch 5 done (13 Dec): Ready to send is a block-style preview, GIF default, XHR upload progress; signed out gets a download screen; Sent tidied; YearCompass credit in the footer's About via `toolNote` (no shared/ change). Posted block: title = three words; description = wish, tool link + source block, channel link. All five review batches are done. Untested: a real post (GIF size limit is not documented in the API spec), real downloads. POST_CHANNEL is still zz-test-channel.

**All wording is listed in `COPY.md`** for Kim to edit; Claude then applies the edits to the code (the document doesn't drive the tool yet).

## For Kim to check (choices made without asking)

1. Welcome lets people carry on without signing in.
2. "This year" = last 12 months, images they added. are.na lists 10,000 at most, so Kim sees recent weeks only.
3. Image search uses the person's own token, so it needs a supporter or Premium account. Others get the paste option. (Worker-held key still undecided, §11.)
4. New "Finish without sending" on Ready to send, so Sent (downloads, writing) is reachable without posting.
5. Writing is memory only, as agreed, so signing in from Ready to send loses it: there is a "Save what you wrote" button and a leave-page warning.
6. All new copy is first draft: nudges (`writing.js`), reassurance lines, Stars prompts, privacy lines.
7. Stars background is a soft glow (D14, chosen 13 Dec). Blur and plain are still built: change `backdrop` in `app.js`. Saved files stay plain.

## Where things stand (13 Dec)

- Search stays unfiltered (Kim, 13 Dec). Kim will flag it in the About text and tell are.na.
- Kim will review all copy in `COPY.md`, then some design tweaks. The real run-through comes later.

## Checked and not checked

Checked in the browser (desktop and 375 px) with a **faked sign-in, search and post**; the word Worker and public are.na reads were real. **Not checked:** real sign-in round trip, real search, real post, GIF/PNG download after the move to Sent, full screen on a real phone.

## Next

1. Kim tries it with a real token (local preview on port 8000, which the Worker allows), then merges when happy.
2. Before it is public (§10, §11): Worker rate limiter and remove localhost origins; how it works / privacy / terms links; are.na terms; `README.md`, docs card, tool tables.
3. Older items: Opus review of `drift.js`, 16:9 video loop, footstep sound (idea), and **swapping `POST_CHANNEL` for `midwintering` last**.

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
