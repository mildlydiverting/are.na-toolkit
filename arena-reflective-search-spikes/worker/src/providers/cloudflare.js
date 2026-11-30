import { buildMessages } from './prompt.js';
import { parseTerms } from './terms.js';

const DEFAULT_MODEL = '@cf/zai-org/glm-4.7-flash';

export async function extractWithCloudflare(text, env) {
  if (!env.AI || typeof env.AI.run !== 'function') {
    throw new Error('The Cloudflare Workers AI binding is not configured.');
  }

  const model = env.CLOUDFLARE_MODEL || DEFAULT_MODEL;
  const result = await env.AI.run(model, {
    messages: buildMessages(text),
    temperature: 0.35,
    max_tokens: 120,
    response_format: { type: 'json_object' }
  });

  // Workers AI chat models normally return { response: string }.
  // Keep the choices path as a compatibility fallback for OpenAI-shaped responses.
  const content =
    (typeof result?.response === 'string' && result.response) ||
    (typeof result?.choices?.[0]?.message?.content === 'string' &&
      result.choices[0].message.content) ||
    (typeof result === 'string' && result);

  if (!content) {
    throw new Error('Cloudflare Workers AI returned an empty response.');
  }

  return parseTerms(content, 'Cloudflare');
}
