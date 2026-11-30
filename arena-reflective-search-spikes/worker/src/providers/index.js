import { extractWithMistral } from './mistral.js';

// Add another provider here without changing the HTTP handler or browser client.
const PROVIDERS = {
  mistral: extractWithMistral
};

export async function extractTerms(text, env) {
  const provider = env.AI_PROVIDER || 'mistral';
  const run = PROVIDERS[provider];
  if (!run) throw new Error('Unsupported AI provider: ' + provider);
  return run(text, env);
}
