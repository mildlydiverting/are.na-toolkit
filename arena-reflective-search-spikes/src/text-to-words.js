const REFLECTIVE_TEXT_MIN_LENGTH = 30;
const REFLECTIVE_TEXT_DEBOUNCE_MS = 850;

export async function requestReflectiveTerms(text, { endpoint = window.ReflectiveSearchConfig?.aiEndpoint, signal, fetchImpl = (...args) => fetch(...args) } = {}) {
  if (!endpoint) throw new Error('The AI endpoint has not been configured yet.');
  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
    body: JSON.stringify({ text }),
    signal
  });
  let data = null;
  try { data = await response.json(); } catch { /* handled below */ }
  if (!response.ok) throw new Error(data?.error || 'The word service could not complete the request.');
  const terms = Array.isArray(data?.terms) ? data.terms : [];
  if (terms.length !== 3 || terms.some(term => typeof term !== 'string' || !term.trim())) {
    throw new Error('The word service returned an unexpected result. Try again.');
  }
  return terms.map(term => term.trim());
}

(function mountTextToWords() {
  const field = document.getElementById('reflection');
  if (!field) return;
  const status = document.getElementById('status');
  const output = document.getElementById('terms');
  const count = document.getElementById('count');
  const next = document.getElementById('next');
  const theme = document.getElementById('theme');
  if (window.ArenaToolkit && theme) theme.append(window.ArenaToolkit.ThemeChooser());

  let timer = null;
  let controller = null;
  let sequence = 0;
  let latestTerms = [];

  function showStatus(message, tone) {
    status.textContent = message;
    status.dataset.tone = tone || 'info';
  }

  function showTerms(terms) {
    output.replaceChildren();
    terms.forEach((term, index) => {
      const chip = document.createElement('span');
      chip.className = 'spike-term';
      chip.textContent = term;
      chip.style.animationDelay = (index * 45) + 'ms';
      output.append(chip);
    });
    latestTerms = terms;
    next.href = 'arena-words-to-images.html?terms=' + encodeURIComponent(terms.join('|'));
    next.setAttribute('aria-disabled', terms.length === 3 ? 'false' : 'true');
  }

  function schedule() {
    clearTimeout(timer);
    if (controller) controller.abort();
    const current = ++sequence;
    const text = field.value.trim();
    count.textContent = field.value.length.toLocaleString('en-GB') + ' / 4,000';
    if (text.length < REFLECTIVE_TEXT_MIN_LENGTH) {
      showTerms([]);
      showStatus(text ? 'A little more writing will give the words something to work with.' : 'The words will appear here as you write.');
      return;
    }
    showStatus('Listening to what you have written…');
    timer = setTimeout(async () => {
      controller = new AbortController();
      try {
        const terms = await requestReflectiveTerms(text, { signal: controller.signal });
        if (current !== sequence) return;
        showTerms(terms);
        showStatus('These three words are a reading of your text, not the only possible one. Keep writing and they may change.');
      } catch (error) {
        if (error.name === 'AbortError' || current !== sequence) return;
        showStatus(error.message, 'error');
      }
    }, REFLECTIVE_TEXT_DEBOUNCE_MS);
  }

  field.addEventListener('input', schedule);
  next.addEventListener('click', event => {
    if (latestTerms.length !== 3) event.preventDefault();
  });
})();
