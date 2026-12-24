# arena-midwintering: handoff (updated 23 December 2026)

`NOTES.md` is the technical state, `LOG.md` the history, `COPY.md` the wording. The build plan and the two `REVIEW` files are the original brief and review; where they differ from this file, this file is current. Todos live in Kim's Workflowy.

## State

**Live since 22 December:** <https://mildlydiverting.github.io/are.na-toolkit/arena-midwintering.html>

- Wishes post to the public [`midwintering`](https://www.are.na/kim-plowright/midwintering) channel. On the morning of 23 December it held five, one of them from someone other than Kim.
- `origin/main` and `midwintering-flow` are both at `c2d90cf`. The local `main` was one commit behind.
- The word service is deployed (version `b332ae42`), with rate limits and with logs that leave out what people write.
- All ten screens and all five review batches are built.

## How it behaves now

- **Images:** own pictures first, up to 12 of 25 places when search has plenty to offer. Free accounts, which can't search, get a spread of their own year. Signed out, a random handful from `channels.js`.
- **Posted block:** the title is the wish, on one line, cut at 60 characters. The description is the whole wish, the three words, the source block, then the channel link.
- **Notes** are kept in `sessionStorage`, so a reload or signing in doesn't lose them. They go when the tab closes.
- **Stars:** four-second breaths, three times round, with a soft glow behind.
- **Pictures** are in `docs/images/`. `arena-midwintering-share.jpg` (1200 × 630) is the one for shared links. `-wide.jpg` is for the README and the index page. `-square.png` and `-preview.png` are no longer used.
- **Title, description and sharing tags** come from `src/head.json` (`shared/head/README.md`).

## Open

**To decide or do**

1. The word service still lives in `arena-reflective-search-spikes/worker/`, and still allows `localhost` origins.
2. No Pause button on Stars (Kim's decision, D12). Worth another look for accessibility.
3. The review of the `drift.js` maths, and a check of are.na's terms, were both planned. Neither is recorded as done.
4. Ideas, not started: sound (footsteps, or a sound bed), a 16:9 video loop, the wish shown over the stars (D15, on hold).

**No record of these being tested:** full screen on a real phone; the screens with reduced motion turned on.

## Rules and gotchas

- **Ask before changing code.** British English, short sentences, no exclamation marks in the tool's copy. `shared/ui/` only with Kim's go-ahead.
- **Real people's wishes are in the channel now.** Any write to are.na needs Kim's go-ahead each time. For test posts, change `POST_CHANNEL` in `src/post.js` to `zz-test-channel` locally, and change it back before building to `docs/`.
- **Wording:** Kim edits `COPY.md`, then Claude applies it to the code. `COPY.md` doesn't drive the tool. The About page's words are in `src/about.html`.
- **Publishing:** `node arena-midwintering/build.js --docs` copies the tool and its About page to `docs/`. The site serves `main`, so nothing is live until it's merged and pushed.
- **Word service:** deploys are by hand and need Kim's go-ahead. Never log what people write.
- **Git:** Kim commits and pushes unless she asks. Other sessions share this repo, so run `git status` first and leave files you didn't change alone. Deleting needs `device_request_delete_permission`, or git leaves `.lock` files.
- **Tests:** `npm test` from the top of the repo, on the Mac. The Cowork shell can't run Vitest.
- **Sign-in** works only on the live page; use a token locally.
- Top-level names share one global scope in the built page, so keep them unique across files. `app.js` is an IIFE.
- Sizes and timings go in `src/tokens.css`, looks in `src/styles.css`.
- Don't print minified files (Color Thief, gifenc). Never ask Kim to paste a key or token into chat.

## Files

- **Words and settings:** `COPY.md`, `channels.js` (signed-out channels), `src/config.js` (service and channel addresses)
- **Screens:** `src/app.js` (one `screenX()` each), `flow.js`, `arriving.js`, `freewrite.js`, `stars-ritual.js`
- **Images and words:** `year.js`, `own-images.js`, `word-search.js`, `words.js`, `fallback.js`
- **Stars:** `drift.js`, `glimmers.js`, `backdrop.js`, `colours.js`, `gif-encode.js`
- **Posting and keeping:** `oauth.js`, `post.js`, `url-state.js`, `notes-store.js`, `keepsake-pdf.js`
- **Pages:** `src/index.html`, `src/about.html`
- **Shared:** `shared/api/`, `shared/colour/`, `shared/third_party/`, `shared/widgets/auth-step.js`, `shared/ui/`
