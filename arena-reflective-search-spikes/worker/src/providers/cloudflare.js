import { buildMessages } from './prompt.js';
import { parseTerms } from './terms.js';

const DEFAULT_MODEL = '@cf/zai-org/glm-4.7-flash';

// Describe the response structure without logging generated text or user input.
function describeResponse(value) {
  if (value === null) return 'null';
  if (typeof value !== 'object') return typeof value;

  const keys = Object.keys(value);
  const details = keys.map((key) => {
    const child = value[key];
    if (child === null) return key + ': null';
    if (Array.isArray(child)) {
      const first = child.length ? describeResponse(child[0]) : 'empty';
      return key + ': array' + (child.length ? ' (first: ' + first + ')' : '');
    }
    if (key === 'response' || key === 'content') return key + ': ' + typeof child;   // the model chose what is in here
    if (typeof child === 'object') return key + ': object (' + describeResponse(child) + ')';
    return key + ': ' + typeof child;
  });

  return 'object {' + details.join(', ') + '}';
}

export async function extractWithCloudflare(text, env, fetchImpl, count = 3) {
  if (!env.AI || typeof env.AI.run !== 'function') {
    throw new Error('The Cloudflare Workers AI binding is not configured.');
  }

  const model = env.CLOUDFLARE_MODEL || DEFAULT_MODEL;
  const result = await env.AI.run(model, {
    messages: buildMessages(text, count),
    temperature: 0.35,
    max_completion_tokens: 220,
    response_format: { type: 'json_object' },
    // This is a short extraction task; don't spend the output budget on reasoning.
    chat_template_kwargs: { enable_thinking: false }
  }).catch((error) => {
    // Logged, so only the error number: the full message could quote the writing.
    const code = /^(?:\w+: )*(\d{3,5})\b/.exec(String(error?.message || ''))?.[1];
    throw new Error('Cloudflare Workers AI failed' + (code ? ' (error ' + code + ')' : '') + '.');
  });

  const content =
    (typeof result?.response === 'string' && result.response) ||
    (typeof result?.choices?.[0]?.message?.content === 'string' &&
      result.choices[0].message.content) ||
    (typeof result === 'string' && result);

  if (!content) {
    const shape = describeResponse(result);
    console.error('Cloudflare Workers AI returned an unrecognised response shape:', shape);
    throw new Error('Cloudflare Workers AI returned no recognised text response. Response shape: ' + shape);
  }

  return parseTerms(content, 'Cloudflare', count, text);
}
