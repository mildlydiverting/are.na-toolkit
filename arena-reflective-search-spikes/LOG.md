# Reflective search spikes — work log

## 30 November–1 December 2026

Work on the standalone experiments in `arena-reflective-search-spikes/`, on branch `reflective-word-provider-fallback`.

### What was built

- Kept the work as two independent experiments rather than integrating it into the Midwintering page:
  - text input → three evocative words via an AI API;
  - three words → Are.na image search.
- Added a provider abstraction in the Cloudflare Worker so the AI service can be changed without changing the browser page.
- Implemented Mistral as one provider and Cloudflare Workers AI as the other.
- Added a shared prompt and output parser. The parser requires exactly three distinct individual words and rejects phrases, hyphenated compounds, punctuation and duplicates.
- Added primary/fallback provider selection through `worker/wrangler.toml`.
- Added Are.na v3 image search with 12 image results per term, a single continuous grid, and random/newest/relevance ordering.
- Kept the Are.na token in page memory only. It is sent directly to Are.na, never to the AI Worker or browser storage.

### Cloudflare debugging and verification — 1 December

1. Initial test showed Mistral succeeding as fallback, while Cloudflare returned an empty response.
2. Added safe response-shape diagnostics to `worker/src/providers/cloudflare.js`. The diagnostic logs field names and types only; it does not log reflection text or generated output.
3. The next trace showed an OpenAI-compatible response with `choices[0].message.content: null`, but populated `reasoning` and `reasoning_content` fields.
4. Updated the Cloudflare adapter to disable GLM-4.7-Flash thinking using `chat_template_kwargs: { enable_thinking: false }` and to use `max_completion_tokens: 120`.
5. Deployed and tested again. The Worker logged:

   ```text
   reflective extraction provider: cloudflare
   ```

   This confirms that Cloudflare returned usable terms without falling back to Mistral.

### Current configuration

```toml
AI_PROVIDER = "mistral"
FALLBACK_PROVIDER = "cloudflare"
MISTRAL_MODEL = "mistral-small-latest"
CLOUDFLARE_MODEL = "@cf/zai-org/glm-4.7-flash"
```

Mistral remains primary and Cloudflare fallback. Cloudflare has been tested directly by temporarily reversing the primary/fallback settings, deploying, and checking the Worker log; the original settings were restored.

### Important files

- `src/text-to-words.js` — browser-side text-to-words experiment.
- `src/words-to-images.js` — Are.na image search.
- `src/config.js` — deployed Worker URL.
- `worker/src/index.js` — Worker request handling, validation and CORS.
- `worker/src/providers/index.js` — provider selection and fallback.
- `worker/src/providers/prompt.js` — shared extraction prompt.
- `worker/src/providers/terms.js` — shared three-word parser/validator.
- `worker/src/providers/mistral.js` — Mistral adapter.
- `worker/src/providers/cloudflare.js` — Cloudflare Workers AI adapter.
- `worker/wrangler.toml` — Worker name, provider variables, AI binding and allowed origins.

### Still outstanding

- Configure a Workers Rate Limiting binding named `RATE_LIMITER` before exposing the Worker publicly.
- Review CORS allowed origins before public use.
- Test Are.na Premium/Plus Plus entitlement and non-Premium handling with appropriate accounts.
- Compare Mistral and Cloudflare word quality across a small set of representative reflections.
- Decide later whether and how to integrate the experiments into Midwintering. Do not merge them into the main experience as part of this spike.
- No Are.na write operations have been implemented or tested here.
