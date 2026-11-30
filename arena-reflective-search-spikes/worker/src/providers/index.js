import { extractWithMistral } from './mistral.js';
import { extractWithCloudflare } from './cloudflare.js';

const PROVIDERS = {
  mistral: extractWithMistral,
  cloudflare: extractWithCloudflare
};

async function runProvider(name, text, env) {
  const run = PROVIDERS[name];
  if (!run) throw new Error('Unsupported AI provider: ' + name);
  return run(text, env);
}

export async function extractTerms(text, env) {
  const primary = env.AI_PROVIDER || 'mistral';
  const fallback = env.FALLBACK_PROVIDER || '';

  try {
    const terms = await runProvider(primary, text, env);
    console.log('reflective extraction provider:', primary);
    return terms;
  } catch (primaryError) {
    if (!fallback || fallback === primary) throw primaryError;

    console.warn('Primary AI provider failed; trying fallback:', primary, primaryError.message);
    try {
      const terms = await runProvider(fallback, text, env);
      console.log('reflective extraction provider:', fallback, '(fallback)');
      return terms;
    } catch (fallbackError) {
      throw new Error(
        primary + ' failed (' + primaryError.message + '); fallback ' +
        fallback + ' failed (' + fallbackError.message + ')'
      );
    }
  }
}
