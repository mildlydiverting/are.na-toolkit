// Parse and validate the shared provider contract.
// Invalid output throws so the provider registry can try its configured fallback.
// Models told "one word" sometimes glue two together ("drawingfriends"). A term the writing doesn't contain,
// but which splits into two words it does contain, is one of those.
export function isJoined(term, text) {
  const written = new Set(String(text || '').toLowerCase().match(/\p{L}+/gu) || []);
  if (written.has(term)) return false;
  for (let i = 3; i <= term.length - 3; i++) {
    if (written.has(term.slice(0, i)) && written.has(term.slice(i))) return true;
  }
  return false;
}

export function parseTerms(content, provider = 'AI provider', count = 3, text = '') {
  let parsed;

  if (content && typeof content === 'object' && !Array.isArray(content)) {
    parsed = content;
  } else {
    const raw = String(content || '').trim();
    const unfenced = raw
      .replace(/^\x60{3}(?:json)?\s*/i, '')
      .replace(/\s*\x60{3}$/i, '');

    try {
      parsed = JSON.parse(unfenced);
    } catch {
      throw new Error(provider + ' did not return valid JSON.');
    }
  }

  const terms = parsed?.terms;
  if (!Array.isArray(terms) || (count === 3 && terms.length !== 3)) {
    throw new Error(provider + ' did not return exactly three terms.');
  }

  const cleaned = terms.map(term =>
    typeof term === 'string' ? term.trim().toLowerCase() : ''
  );

  // Individual words only: letters with an optional internal apostrophe.
  // Spaces, hyphens, numbers and punctuation are rejected rather than silently
  // turning phrases into misleading search terms.
  const singleWord = /^[\p{L}]+(?:['’][\p{L}]+)?$/u;

  // Asked for more than three: models rarely get ten out of ten right, so keep the good ones.
  if (count > 3) {
    const good = [...new Set(cleaned.filter(term => singleWord.test(term) && !isJoined(term, text)))].slice(0, count);
    if (good.length < 3) throw new Error(provider + ' returned fewer than three usable words.');
    return good;
  }

  if (cleaned.some(term => !singleWord.test(term) || isJoined(term, text))) {
    throw new Error(provider + ' returned a phrase or an invalid word; three individual words are required.');
  }

  if (new Set(cleaned).size !== 3) {
    throw new Error(provider + ' returned duplicate terms.');
  }

  return cleaned;
}
