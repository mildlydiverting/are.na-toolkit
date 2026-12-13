// edit.js: the rules for changing the base palette. Pure: each function returns a new array and leaves its input alone.
// An entry is { hex, name, proportion, locked, source: 'extracted' | 'edited' | 'added', from? }.
// `locked` is only ever set by the person: it freezes the colour, so it can't be changed or removed.
// `name` is undefined until looked up again; `from` is the extracted colour an edited one replaced.

export const EDIT_MIN_COLOURS = 1;
export const EDIT_MAX_COLOURS = 12;           // the PNGs draw no more than this
export const EDIT_NEW_COLOUR  = '#808080';

// A re-extraction keeps the colours that were locked, changed or added.
export const keepsColour = (c) => c.locked || c.source !== 'extracted';

export function editColour(palette, index, hex) {
  const next = hex.toLowerCase();
  return palette.map((c, i) => {
    if (i !== index || c.locked || c.hex.toLowerCase() === next) return c;
    const edited = { ...c, hex: next, name: undefined };
    if (c.source !== 'added') Object.assign(edited, { source: 'edited', from: c.from || c.hex });
    return edited;
  });
}

// An added colour takes an average share, so it still shows in the Stars PNG and the TinEye search.
export function addColour(palette, hex = EDIT_NEW_COLOUR) {
  if (palette.length >= EDIT_MAX_COLOURS) return palette;
  const total = palette.reduce((sum, c) => sum + (c.proportion ?? 0), 0);
  const proportion = palette.length ? total / palette.length : 1;
  return [...palette, { hex: hex.toLowerCase(), name: undefined, proportion, locked: false, source: 'added' }];
}

export function removeColour(palette, index) {
  if (palette.length <= EDIT_MIN_COLOURS || palette[index]?.locked) return palette;
  return palette.filter((_, i) => i !== index);
}

// Takes the colour at `from` and puts it at `to`; the ones between shuffle along.
export function moveColour(palette, from, to) {
  if (from === to || !palette[from] || !palette[to]) return palette;
  const next = [...palette];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

export function toggleColourLock(palette, index) {
  return palette.map((c, i) => (i === index ? { ...c, locked: !c.locked } : c));
}

// A fresh extraction, keeping locked, changed and added colours where they were. Added colours are extra to the
// number extracted; the others take the place of an extracted one.
export function mergeLocked(previous, extracted) {
  const kept = previous.map((c, i) => ({ c, i })).filter(({ c }) => keepsColour(c));
  if (!kept.length) return extracted;
  const taken = new Set(kept.flatMap(({ c }) => [c.hex, c.from]).filter(Boolean).map(h => h.toLowerCase()));
  const added = kept.filter(({ c }) => c.source === 'added').length;
  const length = Math.min(EDIT_MAX_COLOURS, Math.max(kept.length, extracted.length + added));
  const fill = extracted.filter(c => !taken.has(c.hex.toLowerCase())).slice(0, length - kept.length);
  const next = [...fill];
  // Ascending order, so each insert lands at its old position (or the end, if the palette got shorter).
  kept.forEach(({ c, i }) => next.splice(Math.min(i, next.length), 0, c));
  return next;
}
