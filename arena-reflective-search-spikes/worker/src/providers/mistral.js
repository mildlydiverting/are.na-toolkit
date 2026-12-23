import { buildMessages } from './prompt.js';
import { parseTerms } from './terms.js';

const DEFAULT_ENDPOINT = 'https://api.mistral.ai/v1/chat/completions';
const DEFAULT_MODEL = 'mistral-small-latest';

// Error messages from here are logged, so they never include anything Mistral sent back: it could quote the writing.
export async function extractWithMistral(text, env, fetchImpl = fetch, count = 3) {
  if (!env.MISTRAL_API_KEY) throw new Error('The Mistral API key is not configured.');
  const response = await fetchImpl(env.MISTRAL_API_URL || DEFAULT_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + env.MISTRAL_API_KEY,
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify({
      model: env.MISTRAL_MODEL || DEFAULT_MODEL,
      temperature: 0.45,
      max_tokens: 220,
      response_format: { type: 'json_object' },
      messages: buildMessages(text, count)
    })
  });

  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    throw new Error('Mistral returned HTTP ' + response.status + '.');
  }

  const result = await response.json().catch(() => { throw new Error('Mistral sent a reply that could not be read.'); });
  const content = result?.choices?.[0]?.message?.content;
  if (!content) throw new Error('Mistral returned an empty response.');
  return parseTerms(content, 'Mistral', count, text);
}
