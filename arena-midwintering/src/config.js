// config.js: settings that may differ between environments, in one place so they are easy to change.
// Never put keys or tokens here: this file is built into a public page. The Worker holds the AI provider keys.
export const MIDWINTERING_CONFIG = Object.freeze({
  // Cloudflare Worker that turns free writing into three single words.
  // For now it is the spike's Worker (arena-reflective-search-spikes/worker); deploys are manual.
  wordsEndpoint: 'https://arena-reflective-words.mildlydiverting.workers.dev',
  // Where "See other wishes" goes. The channel stays private until release (plan §9.3).
  wishesUrl: 'https://www.are.na/kim-plowright/midwintering',
});
