# Reflective search experiments

Two independent pages intended to be reusable as future steps in Midwintering:

1. **Text to words** — a reflection is sent to an AI provider and three evocative individual words are returned. Input is debounced (850 ms), requests are aborted when the text changes, and stale responses are ignored.
2. **Words to images** — three editable terms are searched separately through Are.na API v3. Up to twelve image results are shown per term in one continuous grid.

The pages and their JavaScript modules are deliberately separate from `arena-midwintering/`. The client functions are exported so a future wizard step can call them without embedding either page.

## Build

From the repository root:

```sh
node arena-reflective-search-spikes/build.js
```

Outputs:

- `arena-reflective-search-spikes/dist/arena-text-to-words.html`
- `arena-reflective-search-spikes/dist/arena-words-to-images.html`

To copy to the GitHub Pages folder (not done as part of this experiment branch):

```sh
node arena-reflective-search-spikes/build.js --docs
```

## Experiment 1: AI extraction

The browser page calls a small Cloudflare Worker. The Worker owns provider selection and credentials; no provider key is sent to the browser.

### Providers and fallback

Provider selection is configured in `worker/wrangler.toml`:

```toml
AI_PROVIDER = "mistral"
FALLBACK_PROVIDER = "cloudflare"
MISTRAL_MODEL = "mistral-small-latest"
CLOUDFLARE_MODEL = "@cf/zai-org/glm-4.7-flash"
```

- **Mistral** uses its Chat Completions API and the `MISTRAL_API_KEY` Worker secret.
- **Cloudflare Workers AI** uses the `env.AI` binding and needs no separate model API key. The default model is `@cf/zai-org/glm-4.7-flash`.
- Either provider can be primary; the other can be configured as fallback.
- Both adapters use the shared instructions in `worker/src/providers/prompt.js` and the shared parser in `worker/src/providers/terms.js`.
- The parser accepts exactly three distinct individual words (letters, optionally with an internal apostrophe); phrases, hyphenated compounds, punctuation and duplicate words are rejected. Invalid primary output therefore triggers the fallback too.

**Cloudflare has been tested successfully.** GLM-4.7-Flash initially returned a response with `message.content: null` because its reasoning output consumed the completion budget. The Cloudflare adapter now sends:

```js
max_completion_tokens: 120,
chat_template_kwargs: { enable_thinking: false }
```

With thinking disabled, the Worker successfully logged:

```text
reflective extraction provider: cloudflare
```

The current configuration remains Mistral primary / Cloudflare fallback. This means Cloudflare is available as a fallback, and its direct success has been verified by temporarily making it primary. No need to change the production configuration just to repeat that test.

### Deploy and inspect

From the Worker directory:

```sh
cd arena-reflective-search-spikes/worker
wrangler deploy
```

The Mistral secret has already been added to the deployed Worker. Do not add it again unless replacing the key:

```sh
wrangler secret put MISTRAL_API_KEY
```

To inspect live logs:

```sh
wrangler tail arena-reflective-words
```

Successful requests log the provider that returned the terms. The Cloudflare adapter logs only the structure of an unexpected response (field names and types), not the submitted reflection or generated text.

The `[ai]` binding is declared in `wrangler.toml`:

```toml
[ai]
binding = "AI"
remote = true
```

For local development, `remote = true` connects the local Worker to the remote Workers AI binding; Workers AI is not simulated locally.

### Configuration and safety

The Worker URL is set in `src/config.js`:

```js
window.ReflectiveSearchConfig = {
  aiEndpoint: 'https://arena-reflective-words.mildlydiverting.workers.dev'
};
```

The Worker validates input size, origin and request method. It does not store reflections. Text is sent to whichever AI provider is active; Mistral and Cloudflare service terms and retention practices apply. Do not use this with sensitive personal information.

The current allowed origins include GitHub Pages and localhost. Add a Workers Rate Limiting binding named `RATE_LIMITER` before sharing the endpoint publicly.

### Provider testing

To test Cloudflare directly, temporarily swap the two provider variables in `worker/wrangler.toml`:

```toml
AI_PROVIDER = "cloudflare"
FALLBACK_PROVIDER = "mistral"
```

Deploy, submit a reflection, and check `wrangler tail` for `reflective extraction provider: cloudflare`. Then restore Mistral primary / Cloudflare fallback and deploy again. The direct Cloudflare test has now passed.

## Experiment 2: Are.na image search

Are.na's v3 `GET /search` endpoint is Premium-only and requires authentication. The page asks for a personal access token and lets the API confirm entitlement.

- Create a read-only token in [Are.na settings](https://www.are.na/settings/personal-access-tokens).
- Paste it into the page. It is held only in the page's input field and sent as a Bearer token to Are.na. It is not saved to browser storage or sent to the AI Worker.
- Each of the three terms is searched sequentially with `type=Image` and `per=12`: up to 36 images total.
- Results appear in one uninterrupted grid, without headings between terms.
- Image ordering can be selected as random, newest first or most relevant.

The token is sensitive. Use a read-only token and clear the field when finished. It is held in page memory only, never localStorage/sessionStorage. This is an experimental static page, not a hardened public multi-user auth flow.

## API references

- [Mistral Chat Completions](https://docs.mistral.ai/api/endpoint/chat)
- [Mistral JSON mode](https://docs.mistral.ai/inference/conversations/structured-output/json_mode)
- [Cloudflare Workers AI bindings](https://developers.cloudflare.com/workers-ai/configuration/bindings/)
- [Cloudflare GLM-4.7-Flash model](https://developers.cloudflare.com/workers-ai/models/glm-4.7-flash/)
- [Are.na v3 Search](https://www.are.na/developers/explore/search)

## Before public use

- [x] Deploy the Worker and confirm the `AI` binding is enabled.
- [x] Confirm the Mistral secret is present in the Worker.
- [x] Test Mistral success.
- [x] Test Cloudflare directly as primary; successful provider log confirmed.
- [ ] Configure a Workers Rate Limiting binding before sharing the endpoint publicly.
- [ ] Review allowed origins for the intended hosting locations.
- [ ] Test a real Premium/Plus Plus Are.na token and a non-Premium token, without sharing either.
- [ ] Decide later whether to promote any modules to `shared/` or integrate them as Midwintering steps.

Nothing in this spike changes the existing Midwintering experience or performs writes to Are.na.
