# are.na-toolkit — Guide for an incoming model

*Last compiled 20 October 2026; Midwintering added 23 December 2026. For detail on any one tool, see its folder.*

---

## 1. State of play

Seven browser tools shipped and live on GitHub Pages (palimpsest and arena-duplicate-finder, shipped 2026-10-22, and midwintering, shipped 2026-12-22, were built on the new pipeline). One Python migration tool half-built. Repo on `main`.

| Tool | Path | Status |
|---|---|---|
| **Hypernormalisation** slideshow | `arena-hypernormalisation/` | Shipped. Single file. See `arena-hypernormalisation/NOTES.md` for state architecture. |
| **Palette** extractor | `arena-palette/` | Shipped: v2.0 live since 2026-12-13. A six-step wizard on the new build pipeline, with sign-in and Add to are.na. See `arena-palette/CONTEXT.md`. |
| **Picks** random browser | synced from sibling repo | Shipped. Source at github.com/mildlydiverting/are.na-picks; copy at `docs/arena-picks.html`. |
| **Merge** channel copier | `arena-merge/` | Shipped as a single file (`index.html`, copy at `docs/arena-merge.html`); a `src/` port exists and is awaiting a test on real channels (see `arena-merge/NOTES.md`). Writes to are.na, so it needs a write-scope token. |
| **Palimpsest** block inspector | `arena-palimpsest/` | Shipped (v1.1, read-only). First tool on the shared build pipeline; its look comes from the shared design-system components. See `arena-palimpsest/NOTES.md`. |
| **Duplicate finder** | `arena-duplicate-finder/` | Shipped 2026-10-22 (live at `docs/arena-duplicate-finder.html`, card 6 on the index; the preview image is only the Connect screen, so swap in a Review screenshot). Scan, connection lookup across all your channels, Review with dry run, Resolve and Undo, Done. See `arena-duplicate-finder/NOTES.md` and `README.md`. Plan: `_claude/arena-duplicate-finder-build-plan.md`. |
| **Midwintering** year-end ritual | `arena-midwintering/` | Shipped 2026-12-22 (live at `docs/arena-midwintering.html`, with its own About and privacy page). Ten screens; posts wishes to the public `midwintering` channel, so real people’s posts are in there. Its word service is the Cloudflare Worker in `arena-reflective-search-spikes/worker/`, deployed by hand. Start with `arena-midwintering/HANDOFF.md`. |
| **Index page** | `arena-index/` | The front page, on the design system since 2026-12-23. Builds to `docs/index.html`: edit `arena-index/src/index.html`, never the copy in `docs/`. See `arena-index/README.md`. |
| **Arena Uploader** (Pinterest → are.na) | `arena-uploader/` | Prototype only. Still on v2 API; credentials still inline. Not production-ready. |

Live directory: <https://mildlydiverting.github.io/are.na-toolkit/>
Repo: <https://github.com/mildlydiverting/are.na-toolkit>

---

## 2. Hard rules

See `CLAUDE.md`.

---

## 3. Setup

- Repo root: `~/Development/are.na-toolkit/`
- venv: `.venv/` inside the repo
- Python: `/usr/local/opt/python@3.14/bin/python3.14`
- Activate + install:
  ```bash
  cd ~/Development/are.na-toolkit
  source .venv/bin/activate
  pip install -r requirements.txt
  ```
- Node tooling (≥20): `npm install`, then `npm test` (Vitest) and `npm run build` (every tool with a `build.js`; add `--docs` to copy to `docs/`).
- **Build guard:** inlining strips `import` lines, so every file a source imports must also be listed as an `@include` in the tool's `src/index.html` (before the file that imports it). The build now fails, naming the marker to add, if one is missing (`scripts/include-resolver.js`). Added 2 Dec 2026 after `throttle.js` started importing `rate-limits.js` and five built pages loaded broken.
- **Page details** (title, description, sharing tags, JSON-LD) come from a `head.json` per page, through `<!-- @head ./head.json -->`. Never write these tags by hand: see `shared/head/README.md`. Hypernormalisation has no build, so its tags are pasted in from `scripts/print-head.js`; Picks still has its own.
- **Pictures** live in `docs/images/`. Sharing pictures are 1200 × 630 and end in `-share.jpg`. Exception: `docs/arena-picks.jpg` stays put, because the Picks page (synced from its own repo) points at it.
- Serve locally (needed for canvas PNG export — `file://` fails CORS):
  ```bash
  python3 -m http.server 8080
  ```
- Preview a built tool (what the live site serves): `python3 -m http.server 8000 --directory docs`, then open `http://localhost:8000/arena-palimpsest.html`. Run `node <tool>/build.js --docs` after each change so `docs/` is current. Add `?theme=light|dusk|dark|dawn` to check a theme.

---

## 4. Open work

- **arena-hypernormalisation** — small deferred items, see `arena-hypernormalisation/NOTES.md`.
- **arena-midwintering** — small fixes and open decisions are listed in `arena-midwintering/HANDOFF.md`.
- **arena-uploader** — needs v2→v3 API migration, credential extraction, dry-run mode before any live run.
- **Toolkit architecture migration** — started. The shared build pipeline exists (`scripts/include-resolver.js`, `scripts/build-all.js`, Vitest, `shared/`), and palimpsest is the first tool on it. The other tools migrate when next touched. Plan in `_claude/toolkit-architecture-plan.md`; where the build departs from it (ES-module sources, `--watch` instead of dev mode), see `arena-palimpsest/NOTES.md`.
- **arena-duplicate-finder** — what's left (error paths, a better preview image, orphanage-channel idea) is in `arena-duplicate-finder/NOTES.md`; original design in `_claude/arena-duplicate-finder-build-plan.md`.
- **arena-palimpsest v2: metadata editing, then a tagging tool** — **Phase 1 (block metadata editor) built and live-tested 21 Oct 2026; Phase 2 (design-system pattern), the tagging tool and the optional index not started:** `_claude/arena-palimpsest-v2-editing-and-tagging-plan.md`. Decisions already made: an Edit toggle with a Review step and one Save; tags stored as a JSON array written as text (`["a", "b"]`) in one string value under `tags`; blocks first. Ask Kim before starting each next phase, as always. Also in that plan: a goby.garden comparison (connection-scoped metadata) and an assessment of the official `@aredotna/sdk` (recommendation: keep our own client for Phase 1; run a short spike before the tagging tool).
- **arena-palimpsest v1.x leftovers** — JSON/Markdown export, channel URLs as input, and a list of manual checks never done (private block or channel, a `dupe_of` block, phone width, every theme across the whole page). See `arena-palimpsest/NOTES.md`.
- **Rate-limit follow-ups (2 Dec 2026)** — shared throttle and tier table are in (see §7). Left: decide guest pacing for unauthenticated tools; `silent: true` for arena-merge Quiet mode (midwintering's wish posts stay noisy on purpose, Kim 2 Dec 2026); `arena-hypernormalisation` and the v1 `arena-palette/src/main.js` use their own fixed 150 ms fetch loops, outside the shared throttle. List: dev-notes vault, `are.na-toolkit-notes/arena api best practices - todo.md`.
- **Design-system snapshot** — the Dropbox copy of the artifact (`…/_references-design-languages/arena-toolkit/`) is behind the live artifact. Re-syncing it is a one-prompt task (see `md-design-system/handoff-themes-and-patterns.md` §4.2).

---

## 5. The design system (Arena Toolkit)

The visual language for every tool. **The master is a claude.ai artifact**: <https://claude.ai/artifact/Ejq8nu3Z6tSKU8b4E8Cghn> (a "Design System" artifact type, edited live by Kim in the page and by Claude sessions). `shared/ui/` in this repo is a copy that tools include at build time.

- `shared/ui/tokens.css` (four themes: light, dusk, dark, dawn; generated from the artifact's `tokens.json`), `bundle.css` and `bundle.js` (`window.ArenaToolkit`). `bundle.js` and `bundle.css` must stay **byte-identical** to the artifact's `project/components/` files; `tokens.css` must match `tokens.json`.
- Components: Button, Input, Link, Card (unfilled by default; `variant: 'filled'`), Badge, Block, Modal, Menu, KeyChip, Select, Textarea, Tabs, Stepper, **ThemeChooser** (Light, Dusk, Dark, Dawn, System), **ConnectionListInfo**, **ConnectionList**. Docs and previews for the last three are in `shared/ui/<Component>/`; the others are documented in the artifact.
- Colours follow are.na's own variables. The channel-row fills are tokens (`channel-bar-*`, `channel-badge-*`); the bars were verified against are.na's Light, Dawn, Dark and Dusk values.
- **Changing it:** read `shared/ui/README.md` first. The short version: change the artifact and this folder together, never one alone, and never publish an old copy of a file over a newer one (Kim edits the artifact live).

---

## 6. Where to read next

1. `README.md` — the tool list and what they share. Each tool's own `README.md` (in its folder) has the user-facing detail: setup, keyboard shortcuts, how to build
2. Each tool's own folder — `README.md`, plus `NOTES.md` or `CONTEXT.md` where relevant
3. `arena-uploader/handoff - pinterest scraper are.na migration tool.md` — Python tool state
4. `CLAUDE.md` — the hard rules
5. `shared/ui/README.md` — how the design system is kept in step with its artifact
6. `_claude/` plan documents (only the two Palimpsest plans are committed; the duplicate-finder, architecture and extraction-candidates plans are kept **local** by Kim's choice, so on another machine they may be missing, and Project knowledge holds copies): `arena-palimpsest-build-plan.md` (the v1 plan, with an "As built" section at the top), `arena-palimpsest-v2-editing-and-tagging-plan.md` (what comes next), `arena-duplicate-finder-build-plan.md`, `toolkit-architecture-plan.md`

Author channels on are.na: <https://www.are.na/kim-plowright/channels>. Default content channels: `hypernormalisation-images`, `hypernormalisation-text`.

---

## 7. are.na API facts that cost time to find

Checked against <https://api.are.na/v3/openapi.json> and by testing. Details and sources in `arena-palimpsest/NOTES.md`.

- **Search does not index block metadata** (Kim tested, 20 October 2026). Do not build links or features that rely on searching metadata.
- **Connection details** (position, who connected, when, metadata) are absent from a block's side (`GET /blocks/{id}/connections` returns channels only). They appear on items in `GET /channels/{id}/contents`.
- **Metadata values are scalars** (string up to 2000 characters, number, boolean; `null` deletes a key). No arrays. Keys: letters, numbers, underscores, up to 40 characters. At most 50 keys and 32KB. Updates merge.
- **Writing a block's metadata needs the block's owner** (`can.manage` on a full block response) and a write-scope token. Connection metadata may be writable by people who do not own the block (not yet verified).
- **Rate limits by tier** (from <https://www.are.na/developers/explore>, confirmed by Kim 1 Dec 2026). Reads and writes have separate budgets; writes also have an hourly cap.

  | Tier | Reads/min | Writes/min | Writes/hour |
  |---|---|---|---|
  | Guest | 30 | none | none |
  | Free | 120 | 30 | 300 |
  | Premium | 300 | 60 | 1,500 |
  | Supporter (being renamed "Plus Plus") | 600 | 120 | 3,000 |

  The numbers live in `shared/api/rate-limits.js`. `createThrottle` (`shared/api/throttle.js`) paces to the account's tier with a 10% margin, a 150 ms floor, and a pause near the hourly write cap. It learns the tier from the `X-RateLimit-Tier` response header, and `createArenaClient().getCurrentUser()` also passes on `/me`'s `tier`, so apps need no wiring. Guests are not adopted from the header (they stay at 150 ms). An unknown tier name gets the Free limits. When the Supporter rename lands, check what `/me` returns and add the new name to `RATE_LIMITS` (and to to-arena's copy).
- **Silent writes.** `POST /blocks` and `POST /connections` accept `silent: true` (no activity in the feed). `POST /blocks/batch` is always silent and has no field. Only to-arena sends it so far; see the todo note in the dev-notes vault (`are.na-toolkit-notes/arena api best practices - todo.md`).
- The duplicate-finder writes `mdtk_dupe_of` (formerly `dupe_of`) as a **number**; never change a metadata value's type when editing.
- **Our metadata keys start `mdtk_`** (mildlydiverting toolkit), then the tool, then the field: `mdtk_dupe_of`, `mdtk_dupe_marked`, `mdtk_dupe_not`, `mdtk_midwintering_seed`. Flat keys, not one JSON blob: values are scalars, keys merge and can be cleared one by one, and they read clearly in are.na and Palimpsest. A list goes in one value as a JSON array string (`"[123,456]"`), as Palimpsest's tags do. Adopted 4 Dec 2026: older blocks still carry `dupe_of` / `dupe_marked` / `dupe_tool` and `midwintering_*`; read both, write only `mdtk_`. Not yet modelled in Palimpsest: channel vs connection vs block metadata.

