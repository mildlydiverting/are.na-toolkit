# Reflective search spikes (disposable)

Tests of using a model to turn a person's free writing into three words, then finding images for those words on are.na. They are **throwaway experiments**: working pieces move into `arena-midwintering/` as they are made right (see `arena-midwintering/arena-midwintering-build-plan.md` §11). Nothing here is shipped, and nothing writes to are.na.

## What is here

- `src/text-to-words.*`: write a reflection; three words appear (debounced call to the Worker).
- `src/words-to-images.*`: edit the three words; search are.na (up to 12 images per word, one grid; random, newest or relevance order). Needs a token from a supporter or Premium++ account, held in the page only and sent only to are.na.
- `src/config.js`: the Worker URL. Never put keys here.
- `worker/`: the Cloudflare Worker `arena-reflective-words`. `providers/` has the prompt, the strict three-single-words parser and one adapter each for Mistral and Cloudflare Workers AI; `index.js` handles input checks, CORS and the optional rate limiter.
- `build.js`: builds both pages into `dist/`.

## Provider settings

`worker/wrangler.toml`: Mistral primary, Cloudflare fallback (`mistral-small-latest`, `@cf/zai-org/glm-4.7-flash`). Both work; Mistral is paid. The Mistral key is the Worker secret `MISTRAL_API_KEY` (already set; don't run `wrangler secret put` unless replacing it). Cloudflare's model needs thinking disabled for this task (already in the adapter). Switch provider order in `wrangler.toml`, then deploy.

## Build and deploy

- Build: `node arena-reflective-search-spikes/build.js` (from the repo root).
- Publish pages to `docs/`: only with Kim's say-so, and name the tool: `node scripts/build-all.js --docs arena-reflective-search-spikes`.
- Deploy the Worker (manual; a commit does not deploy it): `cd arena-reflective-search-spikes/worker`, then `wrangler deploy`. Watch it with `wrangler tail arena-reflective-words`.
- Local test: serve the repo on port 8000 (the Worker allows that origin).

## Known gaps (fix when porting)

- No tests; page code and logic share a file, so Vitest can't import them.
- Own `fetch` for are.na: no shared client, no throttle or 429 backoff.
- No `RATE_LIMITER` binding yet, and `ALLOWED_ORIGIN` still lists localhost. Fix both before the Worker is public.
- Page copy still says "words or short phrases"; the parser accepts single words only (a phrase bug was fixed this way).
- Word quality across providers not yet compared; non-supporter search path not tested.

## Rules for this folder

British English. Keep the AI provider swappable. No Groq, Grok or xAI. Don't touch `shared/ui/`. No merging or publishing without Kim's approval.
