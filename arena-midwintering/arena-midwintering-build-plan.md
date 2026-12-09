# arena-midwintering: plan

*Rewritten 2 December 2026; flow redesigned 8 December (§13, mockup in `mockups/flow-mockup.html`). The 28 November version (386 lines) is in git history. Phases 0 to 6 are built and live; `NOTES.md` has the technical detail, `HANDOFF.md` says what is next. Section numbers §5 to §9 are kept because code comments point at them.*
---

## 0. Read first

1. `CLAUDE.md` (hard rules), then `AGENTS.md`.
2. Kim's rules: **ask before changing code**; concise; British English; Kim commits and pushes; `shared/ui/` only with her go-ahead; any write to are.na needs her go-ahead each time.
3. Other Claude sessions also work in this repo. Check `git status` before editing and leave files you didn't change alone.

---

## 1. What it is

**It's about hope.** A quiet, personal experience for the turn of the year, with a public archive of everyone's hopes behind it.

**The experience (target, 8 Dec):** a short ritual in ten screens. Look back, gather three words, choose one image, pause with the falling glimmers, look forward privately, then send one wish out into the public channel. Full flow, copy direction and UI decisions in **§13**; clickable mockup in `mockups/flow-mockup.html`.

Each person gets a personal, reflective experience. Publicly, the channel is an archive of hopes that anyone can follow for a bit of warmth.

**Built today:** sign-in, glimmers, wish and post, with a pasted block or channel as the source (Source → Pick image → Glimmers → Wish and post). **Still to build:** the new flow in §13, including words and image search (§11).

**Tone:** quiet, warm, unhurried; short, kind, plain copy; no exclamation marks. **It's a full-screen experience, not a tool** (like `arena-hypernormalisation`), using the are.na design language (§13.2).

---

## 2. Decisions

| Topic | Decision |
|---|---|
| Look | Arena Toolkit design system (`shared/ui/`); Light, Dusk, Dark, Dawn and System (no Neutral). |
| Colours | 10 base plus 6 semantic swatches taken from the chosen image; never shown to the person. |
| Stars | The are.na asterisk; size follows colour share; overlap allowed; small stars sit behind and fall more slowly. |
| Export | **PNG (1200 px) is the default**; GIF (600 px, 25 fps, one 30 s loop) is optional. Only GIF animates in place on are.na. |
| Wish | Optional, up to 500 characters, **passed on as typed** (markdown and links allowed). **No name field**: are.na shows the poster. |
| Source on every post | URL = the live bookmark link; title = "midwintering (animated view)". |
| Sign-in | OAuth with PKCE, no secret, no server. Token key `arena_midwintering_token`. |
| API | v3 only; reads through the shared throttle. |
| Public channel | `midwintering`, open to anyone adding, no moderation. Swapped in **last** (§9.3). |
| Audio | Nice to have, later. |
| Channel finder | Nice to have; largely replaced by image search (§11). |

---

## 3. Phase 0: shared code (done)
`shared/api`, `shared/colour` (colour, extract, stars), `shared/third_party` (Color Thief, gifenc), `shared/widgets/auth-step.js`, `shared/ui`.

## 4. Phase 1: skeleton and Source (done)
One input: block link or number, channel slug or link. A single block skips Pick; a channel shows 12 random images with Refresh per slot and Refresh all. **Known UI issue:** the chosen image disappears below the thumbnails; needs a rethink.

---

## 5. Phase 2: the drift engine (done; maths review pending)

`src/drift.js`, pure and seeded, with tests. Motion is periodic over `T` = 30 s with whole numbers of laps (2, 3 and 4 by depth) and whole sway cycles, so the live view and the GIF loop seamlessly. Star height is proportional to the square root of the colour's share, scaled to 30% coverage and clamped to 0.025 to 0.35 of the canvas side. **Every tuning knob is in `DRIFT` at the top of `drift.js`.** An Opus review of the maths is still to do (`NOTES.md` lists what to look at).

## 6. Phase 3: the canvas (done)
`src/glimmers.js`. One `paint()` serves the live canvas, the PNG and the GIF. Pause/Play, Shuffle (new seed only), full screen, reduced-motion starts paused, theme tokens re-read on theme change.

## 7. Phase 4: bookmarkable view (done)
`src/url-state.js`: `?block=<id>&seed=<n>&c=<hex.percent,…>&view=full&theme=<name>`. Colours are quantised to whole percent when taken, so a bookmark draws exactly what the person saw. The wish never appears in the URL.

## 8. Phase 5: export (done)
**8.1 Formats, tested on are.na (28 to 29 Nov):** only GIF animates in place. MP4 and WebM become click-to-play Attachment blocks; animated WebP is stored but shown as a fuzzy still; AVIF is refused. GIF uses one global palette and full frames (delta frames saved nothing). A real test post on 1 December was 7.5 MB. **Wanted next:** a 16:9 video loop as a download (not for posting).

---

## 9. Phase 6: wish and post (done)

**9.1 What goes on the block.** `description` = the wish, then "Glimmers from [block title](source link)". `title` = the start of the wish (about 60 characters, cut at a word boundary), or "Glimmers from [block title]" with no wish. `alt_text` describes the image, not the wish (the current text has a double space after "snow,": fix it and its test together). Metadata: `mdtk_midwintering_source`, `_seed`, `_colours`, `_wish` (`mdtk_` = mildlydiverting toolkit; blocks posted before 4 Dec 2026 have the unprefixed names). The wish is held in memory only, apart from `sessionStorage` for the length of a sign-in round trip.

**9.3 Target channel.** `POST_CHANNEL` in `src/post.js` is `zz-test-channel` (private, id 5885323): development only. The release target is `midwintering` (id 6069237, owned by Kim, **currently private and empty**).
- **This is the very last step before going public.** Kim opens the channel on are.na herself; the code change is the constant, its test, and a kinder message for "you can't add to that channel".
- Use the numeric id rather than the slug.
- Test once from a different are.na account.
- Later, optionally: also add to the person's own channels (shared `channel-finder`).

**9.4 Signing in.** "Sign in with are.na" (OAuth, PKCE, no secret; client ID in `src/oauth.js`) or paste a token. Only the live page is registered as a redirect, so the button shows only there. Wish and format are kept across the redirect. Proven live on 29 November.

---

## 10. Phase 7: ship

Remaining, in order:
1. Build the §13 flow in phases (§13.4), including words → images (§11).
2. Copy from Kim (the wish question is still a placeholder in `COPY`); phone-width pass; all four themes via `?theme=`.
3. Review UI with Kim, to feel like an experience not a tool
4. Midwintering `README.md`; card on `docs/index.html`; `AGENTS.md` tool table and root `README.md` list.
5. Publish with `node scripts/build-all.js --docs arena-midwintering` (bare `--docs` is refused on purpose: it would publish every tool, including palette).
6. **Swap `POST_CHANNEL` (§9.3), last.**

---

## 11. Words to images (from the reflective-search spikes)

**Status.** `arena-reflective-search-spikes/` proved the idea and is **disposable**. Working pieces move into midwintering as they are made right; the spike folder is not shipped.

**What was proved.** A Cloudflare Worker takes free text and returns exactly three single lowercase words. Mistral (paid) is primary and Cloudflare Workers AI is fallback; both work. The Worker holds the provider keys and the code is easy to swap. Words are single words only: an earlier version returned three words in every slot instead of a mix. Are.na search returns up to 12 images per word.

**To make right before it moves in:**
- Use the shared are.na client and tier-aware throttle (`shared/api`), not the spike's own `fetch`.
- Split pure logic from page code, and add Vitest tests (`parseTerms`, the Worker call, search normalising).
- Show one grid of possible images (no per-word groups or headings), up to about 25.
- Rewrite the copy as part of the experience, in the toolkit's component language for now.

**Image quality: approaches to test, one at a time.** Relevance rather than random order; fetching more and dropping tiny images or screenshots of text; a prompt that asks for concrete, visual words (abstract ones like "lonely" return text-heavy results); a "more images" button; swapping a single word.

**Search access.** Are.na search needs a supporter or Premium++ tier (Kim's account qualifies). Most visitors won't have one, so the options are: a search key held in the Worker (needs are.na's terms checked, a check that no private blocks come back, and caching and rate limiting), or the visitor's own token when they have the tier. Undecided.

**Before the Worker is public:** add a `RATE_LIMITER` binding, remove the localhost origins from `ALLOWED_ORIGIN`, and keep telling people on the page that their writing goes to an AI service and isn't saved. Deploys are manual (`wrangler deploy` from `arena-reflective-search-spikes/worker/`).

---

## 12. Open questions

1. **Terms:** are.na's rules on a supporter key serving public searches (Kim to check in).
2. **Search access:** Worker-held key, visitor's own token, or both (§11).
3. **Copy:** the wish question, and the words step (Kim).
4. **Opus review** of `drift.js`'s maths.

---

## 13. Experience flow (redesigned 8 December 2026)

From Kim's review of the mockup (`mockups/flow-mockup.html`, 19 comments, 8 Dec). The mockup's dashed build notes repeat these per screen. Placeholder copy in the mockup is a first draft; Kim writes the final copy.

### 13.1 Screens

| # | Screen | What happens | Status |
|---|---|---|---|
| 1 | Welcome | **Functional only:** what it is, about ten minutes, find a quiet moment, one privacy line (writing goes to an AI service and isn't kept; only the wish is posted), links to how it works / privacy / terms, sign in or paste a token. | Sign-in built |
| 2 | Arriving | Three intro lines fade in one at a time (the ground is cold; the light is coming back). Loading of this year's channels and blocks starts behind them. Then a running count, and their images **fade up at random places and sizes, each on its own cycle, then fade away** (no scrolling, no falling: a foreshadowing of the stars). Begin when loaded. | To build |
| 3 | Looking back | Freewrite: "What has brought you joy this year, or felt generative, hopeful?" Nudges change as they type (YearCompass "best moments": who, where, feelings, senses). **Below the writing, a row of their images slowly fading between different blocks** as prompts. | To build |
| 4 | Your words | Three words from the writing, **centred vertically, spread out, gently popping in**. Click to change. **Image search starts in the background as soon as the words are known**, and again if one changes. | Worker proved (§11) |
| 5 | Your image | Words **float up from the centre** to the top, then images fade in. Prompt: "What chimes with you in this moment?" Pick one; **the others dim. Nothing hints at what happens next** (no chosen-image panel, no swatches). | To build |
| 6 | Stars | Full-screen glimmers from the chosen image. **Their three words appear softly**; phrases from their writing fade in and out; a breathing prompt. **After a few breaths the prompt turns to what to carry into the new year**, and Continue appears. | Engine built |
| 7 | Coming year | Private freewrite: "What will good change look like?" Nudges widen: you, loved ones, neighbours, society, the more-than-human, the earth; then what to remember, what you've learned. **Faint glimmers keep falling in the background** to carry the feeling through. | To build |
| 8 | Your wish | Decide the wish only. **Reassurance: only this wish is shared; everything else stays with you.** | Built (copy placeholder) |
| 9 | Ready to send | Glimmers preview, the wish, PNG or GIF, "Change my wish", Send. Same reassurance. | Built |
| 10 | Sent | **The background fades to the theme's page colour.** Glimmers are yours to keep: come back any time with the link, or run full screen like a screensaver. Copy link, full screen, download PNG, **download everything you wrote (all steps, one file)**, see other wishes. **Credits footer:** YearCompass (thanks, link, invitation to do the full booklet), mildlydiverting.com, made with the are.na API (not affiliated, with thanks). | Partly built |

### 13.2 Look and chrome (Kim, 8 Dec)

- **Full screen**, like `arena-hypernormalisation`, in the are.na design language (`shared/ui/`).
- **Keep the stepper** (Kim, 9 Dec), so people can see where they are and go back. A very light header: a breadcrumb or title top left, the theme switcher top right. Mockup puts the stepper at the bottom so it doesn't cover content on phones.
- **Continue is always clear and obvious**: same place and style on every screen, never hidden behind content or the stars.
- Reduced motion: every fade and drift has a still version; text always sits on the plain background colour for contrast.
- **Sound (idea):** a soft crunch of footsteps in snow on each Continue. Off unless chosen; a recorded sound rather than the mockup's synthesised one. Ties in with the existing audio "nice to have".

### 13.3 Decisions and open points

- **One image** makes the glimmers (Kim, 6 Dec): the point is to help them zero in on an image that feels right.
- **Forward-looking writing is private**: never posted, never in the URL, held in memory only. Saving is a download at the end (screen 10), not mid-flow. A private are.na channel was suggested as an opt-in later; not decided.
- **Stars background:** blurred image, soft glow or plain. Unknown until tried with real images (Kim worried a blur could look muddy). The mockup has a switch to compare.
- **Wish in the screensaver view:** the wish never goes in the URL (§7). Option: the bookmark carries the posted block's id and reads the wish from that block. To decide before the URL format is fixed.
- **YearCompass:** CC BY-NC-SA 4.0. Credit it in the footer; check the licence if questions are adapted closely.
- **Open from §11/§12 still apply:** search access tier, are.na terms, Worker rate limiting.

### 13.4 Build phases (ask Kim before each)

1. Full-screen shell: light header, theme switcher, stepper, screen transitions, Continue placement, reduced motion.
2. Welcome and Arriving: sign-in moved first; load this year's blocks; intro lines; fading images.
3. Looking back and Coming year: freewrite with nudges; fading strip; faint ambient glimmers.
4. Your words and Your image: Worker words, background search, one grid, dimming (§11 "to make right" list first).
5. Stars screen: three words, phrases, breathing, the turn towards the new year; background options.
6. Wish split into Your wish and Ready to send; reassurance copy.
7. Sent: fade to theme colour, download all writing, screensaver framing, credits.
8. Ship list (§10).
