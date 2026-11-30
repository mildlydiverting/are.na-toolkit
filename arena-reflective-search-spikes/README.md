# Reflective search experiments

Two independent pages intended to be reusable as future steps in Midwintering:

1. **Text to words** — a reflection is sent to an AI provider and three evocative visual-search terms are returned. Input is debounced (850 ms), requests are aborted when the text changes, and stale responses are ignored.
2. **Words to images** — three editable terms are searched separately through Are.na API v3. Up to four image results are shown per term.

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

The browser page calls a small Cloudflare Worker. The Worker owns the AI provider selection and credentials; no provider key is ever sent to the browser.

Deploy from `arena-reflective-search-spikes/worker/`:

```sh
npm install -g wrangler
wrangler login
wrangler secret put MISTRAL_API_KEY
wrangler deploy
```

Configure `ALLOWED_ORIGIN` in `wrangler.toml` for the origins that will host the page. Add a Workers Rate Limiting binding named `RATE_LIMITER` in Cloudflare before public use. Then set the Worker URL in `src/config.js`:

```js
window.ReflectiveSearchConfig = {
  aiEndpoint: 'https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev'
};
```

The provider adapter is isolated in `worker/src/providers/mistral.js`. The registry in `worker/src/providers/index.js` is the only place to add or switch provider implementations. Defaults are `mistral-small-latest` and Mistral's Chat Completions endpoint. The provider uses JSON mode and expects `{ "terms": ["…", "…", "…"] }`.

Text is sent to Mistral for processing. This prototype does not store reflections. Mistral's own service terms and retention practices still apply. Do not use this with sensitive personal information. The Worker restricts origins, input size and request method; configure rate limiting before sharing the endpoint publicly.

## Experiment 2: Are.na image search

Are.na's v3 `GET /search` endpoint is explicitly Premium-only and requires authentication. Premium and Supporter accounts include the Premium search feature. Are.na announced that Supporter is renamed Plus Plus from 1 December 2026. The page therefore asks for a personal access token and lets the API confirm entitlement. A 403 response is explained as a Premium/Supporter requirement; no client-side guess is made about subscription status.

- Create a read-only token in [Are.na settings](https://www.are.na/settings/personal-access-tokens).
- Paste it into the page. It is held only in the page's input field and sent as a Bearer token to Are.na. It is not saved to browser storage or sent to the AI Worker.
- Each term is searched sequentially with `type=Image` and `per=4`. Sequential requests are deliberately polite.

The token is sensitive. Use a read-only token and clear the field when finished. It is held in page memory only, never localStorage/sessionStorage. This is an experimental static page, not a hardened public multi-user auth flow.

## API references

- [Mistral Chat Completions](https://docs.mistral.ai/api/endpoint/chat)
- [Mistral JSON mode](https://docs.mistral.ai/inference/conversations/structured-output/json_mode)
- [Are.na v3 Search](https://www.are.na/developers/explore/search)

## Not yet done

- Deploy the Worker and configure the secret, allowed origins and rate-limit binding.
- Set the Worker URL in `src/config.js`.
- Run the build and browser-test both pages.
- Test a real Premium/Supporter Are.na token and a non-Premium token, without sharing either.
- Decide later whether to promote any modules to `shared/` or integrate them as Midwintering steps.

Nothing in this spike changes the existing Midwintering experience or performs writes to Are.na.
