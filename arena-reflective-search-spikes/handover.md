# Reflective search spikes — handover for the next model

*State recorded 1 December 2026. Read this before changing anything in this folder.*

## Purpose

This folder contains two standalone experiments intended to become reusable steps in the larger `arena-midwintering/` experience later. They are deliberately separate from the Midwintering app.

1. **Text to words:** a person writes a reflection; an AI service extracts exactly three evocative individual words.
2. **Words to images:** the person edits those three terms if they wish, then searches Are.na for images matching each term.

The immediate technical goal was to prove that both experiments work independently and that the AI provider can be swapped without changing the browser code.

## Repository and working branch

- Repository: `mildlydiverting/are.na-toolkit`
- Current work branch: `reflective-word-provider-fallback`
- The earlier `reflective-search-spikes` branch was merged into `main` by Kim.
- Do not switch to `main`, merge, or create another branch unless Kim asks.
- Do not merge this work into `arena-midwintering/` without an explicit decision.
- Kim controls final merges and releases. Ask before making changes outside the approved spike scope.

## Current status

<badge>Cloudflare direct test passed</badge>

The deployed Worker is `https://arena-reflective-words.mildlydiverting.workers.dev`.

Current `worker/wrangler.toml` provider settings:

```toml
AI_PROVIDER = "mistral"
FALLBACK_PROVIDER = "cloudflare"
MISTRAL_MODEL = "mistral-small-latest"
CLOUDFLARE_MODEL = "@cf/zai-org/glm-4.7-flash"
```

Both providers have been tested. Mistral works. Cloudflare initially failed because GLM-4.7-Flash returned a response with `message.content: null` while reasoning fields were populated. The adapter now disables thinking and uses `max_completion_tokens: 120`. After deployment, the Worker logged:

```text
reflective extraction provider: cloudflare
```

That is the successful direct Cloudflare test. The configuration was restored to Mistral primary / Cloudflare fallback afterwards.

## Architecture

### Browser pages

- `src/text-to-words.html` and `src/text-to-words.js`: text entry, debounced extraction, exactly three terms, link/transition to the image search page.
- `src/words-to-images.html` and `src/words-to-images.js`: three editable terms, Are.na v3 search, one continuous grid.
- `src/config.js`: Worker endpoint. Do not put provider keys or Are.na tokens here.
- `src/styles.css`: shared styling for these experiments.
- `build.js`: assembles the standalone HTML pages.

Build from the repository root:

```sh
node arena-reflective-search-spikes/build.js
```

Built outputs are in `arena-reflective-search-spikes/dist/`. To copy them to the GitHub Pages `docs/` folder, use `--docs` only when Kim explicitly wants that deployment path.

### Worker

Worker directory: `arena-reflective-search-spikes/worker/`.

- `src/index.js`: HTTP handling, input checks, CORS and Worker response.
- `src/providers/index.js`: provider registry, primary/fallback logic.
- `src/providers/prompt.js`: shared prompt for the three words.
- `src/providers/terms.js`: shared parser and validator.
- `src/providers/mistral.js`: Mistral Chat Completions adapter.
- `src/providers/cloudflare.js`: Cloudflare Workers AI adapter.
- `wrangler.toml`: Worker name, vars, allowed origins and AI binding.

The Worker is named `arena-reflective-words`. The Mistral API key is stored as the Cloudflare Worker secret `MISTRAL_API_KEY`. Never ask Kim to paste a key into chat or commit it to the repo.

Cloudflare uses the Wrangler AI binding:

```toml
[ai]
binding = "AI"
remote = true
```

GLM-4.7-Flash needs thinking disabled for this short extraction:

```js
max_completion_tokens: 120,
chat_template_kwargs: { enable_thinking: false }
```

The Cloudflare adapter supports the Workers AI `response` shape and the OpenAI-compatible `choices[0].message.content` shape. If this fails again, inspect `wrangler tail`. Its response-shape diagnostic reports structure only, not input or output text.

### Are.na image search

- Are.na v3 `GET /search`, with `type=Image` and `per=12` per term.
- Three terms can therefore return up to 36 images.
- Results are shown in one uninterrupted grid (no term headings).
- Sort modes: random, newest and relevance.
- Searches run sequentially to be polite to Are.na.
- A Premium/Plus Plus account is required for keyword search.
- The personal access token is held in the page field only and sent directly to Are.na. It is not stored in localStorage/sessionStorage and is never sent to the AI Worker. Use read-only scope and clear it after testing.

## How to deploy and test the Worker

From the repo root:

```sh
cd arena-reflective-search-spikes/worker
wrangler deploy
wrangler tail arena-reflective-words
```

To test Cloudflare directly, temporarily set `AI_PROVIDER = "cloudflare"` and `FALLBACK_PROVIDER = "mistral"`, deploy, submit a reflection, and check for `reflective extraction provider: cloudflare`. Then restore the original Mistral-primary / Cloudflare-fallback settings and deploy again. This test has already passed.

The Mistral secret has already been configured in Cloudflare; don't run `wrangler secret put` unless the key is being replaced.

## User and project constraints

- Mistral is the preferred initial provider; Cloudflare is now a working alternative/fallback.
- Do not propose Groq, Grok or xAI. Kim explicitly rejected Groq.
- Keep provider selection and credentials server-side and make the provider endpoint easy to swap.
- Work in small, standalone spikes before integration.
- Keep all user-facing copy in British English.
- Keep explanations and instructions concise and beginner-friendly.
- Permission/action descriptions must be in English and say plainly what will change.
- Do not modify `arena-midwintering/` or `shared/ui/` without explicit approval.
- Do not merge branches or publish the experiment pages without Kim's approval.
- No Are.na writes are part of this work.

## Next sensible tasks

1. Compare Mistral and Cloudflare word quality on a small, agreed set of sample reflections. Keep the same prompt and parser so the provider is the only changed variable.
2. Configure a Workers Rate Limiting binding named `RATE_LIMITER` before making the Worker publicly available.
3. Review the allowed CORS origins for the intended deployment.
4. Test Are.na Premium/Plus Plus access and the non-Premium error path.
5. Only after the standalone experiments are understood, discuss how to plug them into Midwintering as separate steps. Keep the existing Midwintering page untouched until that decision.

## Relevant documents

- `README.md` — how to build and test the spike.
- `LOG.md` — work completed and the Cloudflare debugging sequence.
- `arena-midwintering/arena-midwintering-build-plan.md` — the wider Midwintering plan, now with a note about these separate experiments.
- `CLAUDE.md` and `AGENTS.md` at the repository root — toolkit-wide working rules and project state.
