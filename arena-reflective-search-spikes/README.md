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

- `AI_PROVIDER = "mistral"` — primary provider.
- `FALLBACK_PROVIDER = "cloudflare"` — tried if Mistral fails or returns invalid output.
- `MISTRAL_MODEL` and `CLOUDFLARE_MODEL` — model IDs can be changed independently.

Both adapters use the shared instructions in `worker/src/providers/prompt.js` and the shared parser in `worker/src/providers/terms.js`. The parser accepts exactly three distinct individual words (letters, optionally with an internal apostrophe); phrases, hyphenated compounds, punctuation and duplicate words are rejected. Invalid primary output therefore triggers the fallback too.

Mistral uses its Chat Completions API and the `MISTRAL_API_KEY` Worker secret. Cloudflare uses the Workers AI binding (`env.AI`) and does not need a separate model API key. The default Cloudflare model is `@cf/zai-org/glm-4.7-flash`.

### Deploy

From the Worker directory:

```sh
cd arena-reflective-search-spikes/worker
wrangler secret put MISTRAL_API_KEY
wrangler deploy
```

You have already added the Mistral secret, so you do not need to add it again unless you replace the key. The `[ai]` binding is declared in `wrangler.toml`. Cloudflare may prompt you to enable Workers AI for this Worker/account on first deployment or use.

Set `ALLOWED_ORIGIN` in `wrangler.toml` for the origins that will host the page. The current values include GitHub Pages and localhost. Add a Workers Rate Limiting binding named `RATE_LIMITER` before sharing the endpoint publicly.

Set the Worker URL in `src/config.js`:

```js
window.ReflectiveSearchConfig = {
  aiEndpoint: 'https://arena-reflective-words.YOUR-SUBDOMAIN.workers.dev'
};
```

The Worker validates input size, origin and request method. It does not store reflections. Text is sent to whichever provider is being used; Mistral and Cloudflare service terms and retention practices apply. Do not use this with sensitive personal information. Configure rate limiting before sharing the endpoint publicly.

### Local development

From the Worker directory:

```sh
wrangler dev
```

Local requests use the remote Workers AI binding because `remote = true` is set under `[ai]`. The Mistral secret is available to local development only if you explicitly provide it to Wrangler's local secret environment; do not put it in source files. For a simple live test, deploy with `wrangler deploy` and use the deployed Worker URL in `src/config.js`.

To inspect provider selection and failures:

```sh
wrangler tail arena-reflective-words
```

Successful requests log which provider returned the terms. If Mistral fails, the logs show that the fallback is being tried.

## Experiment 2: Are.na image search

Are.na's v3 `GET /search` endpoint is Premium-only and requires authentication. The page asks for a personal access token and lets the API confirm entitlement.

- Create a read-only token in [Are.na settings](https://www.are.na/settings/personal-access-tokens).
- Paste it into the page. It is held only in the page's input field and sent as a Bearer token to Are.na. It is not saved to browser storage or sent to the AI Worker.
- Each term is searched sequentially with `type=Image` and `per=12`. Results are displayed in one uninterrupted image grid.
- Image ordering can be selected as random, newest first or most relevant.

The token is sensitive. Use a read-only token and clear the field when finished. It is held in page memory only, never localStorage/sessionStorage. This is an experimental static page, not a hardened public multi-user auth flow.

## API references

- [Mistral Chat Completions](https://docs.mistral.ai/api/endpoint/chat)
- [Mistral JSON mode](https://docs.mistral.ai/inference/conversations/structured-output/json_mode)
- [Cloudflare Workers AI bindings](https://developers.cloudflare.com/workers-ai/configuration/bindings/)
- [Cloudflare GLM-4.7-Flash model](https://developers.cloudflare.com/workers-ai/models/glm-4.7-flash/)
- [Are.na v3 Search](https://www.are.na/developers/explore/search)

## Before public use

- Deploy the Worker and check the `AI` binding is enabled.
- Confirm the Mistral secret is present in the Worker.
- Configure allowed origins and a rate-limit binding.
- Set the Worker URL in `src/config.js`.
- Test Mistral success, then temporarily set `AI_PROVIDER = "cloudflare"` to test Cloudflare directly. Restore `mistral` as primary afterwards.
- Test fallback by temporarily using an invalid Mistral model name (restore the correct value immediately after the test).
- Test a real Premium/Supporter Are.na token and a non-Premium token, without sharing either.
- Decide later whether to promote any modules to `shared/` or integrate them as Midwintering steps.

Nothing in this spike changes the existing Midwintering experience or performs writes to Are.na.
