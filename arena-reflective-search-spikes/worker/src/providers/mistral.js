const DEFAULT_ENDPOINT = 'https://api.mistral.ai/v1/chat/completions';
const DEFAULT_MODEL = 'mistral-small-latest';

export async function extractWithMistral(text, env, fetchImpl = fetch) {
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
      max_tokens: 180,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: 'You are a thoughtful editor helping someone notice what matters in their own reflection. Find exactly three evocative words or short phrases that are emotionally resonant, specific, and useful as visual search prompts. Prefer unusual but grounded language over generic abstractions or frequent nouns. Do not invent feelings or facts not supported by the text. Return only a JSON object with a single key, terms, whose value is an array of exactly three short strings. Do not include commentary.'
        },
        {
          role: 'user',
          content: 'Read this reflection and return three evocative visual-search terms as JSON.\n\n' + text
        }
      ]
    })
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error('Mistral returned HTTP ' + response.status + (detail ? ': ' + detail.slice(0, 300) : ''));
  }
  const result = await response.json();
  const content = result?.choices?.[0]?.message?.content;
  const parsed = typeof content === 'string' ? JSON.parse(content) : content;
  const terms = parsed?.terms;
  if (!Array.isArray(terms) || terms.length !== 3) throw new Error('Mistral did not return three terms.');
  return terms.map(term => String(term).trim()).map(term => term.slice(0, 80));
}
