// edit.js: the rules for changing the base palette. Pure: each function returns a new array and leaves its input alone.
// An entry is { hex, name, proportion, locked, source: 'extracted' | 'edited' | 'added', from? }.
// `name` is undefined until looked up again; `from` is the extracted colour an edited one replaced.

export const EDIT_MIN_COLOURS = 1;
export const EDIT_MAX_COLOURS = 12;           // the PNGs draw no more than this
export const EDIT_NEW_COLOUR  = '#808080';

export function editColour(palette, index, hex) {
  const next = hex.toLowerCase();
  return palette.map((c, i) => {
    if (i !== index || c.hex.toLowerCase() === next) return c;
    const edited = { ...c, hex: next, name: undefined, locked: true };
    if (c.source !== 'added') Object.assign(edited, { source: 'edited', from: c.from || c.hex });
    return edited;
  });
}

// An added colour takes an average share, so it still shows in the Stars PNG and the TinEye search.
export function addColour(palette, hex = EDIT_NEW_COLOUR) {
  if (palette.length >= EDIT_MAX_COLOURS) return palette;
  const total = palette.reduce((sum, c) => sum + (c.proportion ?? 0), 0);
  const proportion = palette.length ? total / palette.length : 1;
  return [...palette, { hex: hex.toLowerCase(), name: undefined, proportion, locked: true, source: 'added' }];
}

export function removeColour(palette, index) {
  if (palette.length <= EDIT_MIN_COLOURS) return palette;
  return palette.filter((_, i) => i !== index);
}

// `delta` is -1 to move up, 1 to move down.
export function moveColour(palette, index, delta) {
  const to = index + delta;
  if (!palette[index] || !palette[to]) return palette;
  const next = [...palette];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

export function toggleColourLock(palette, index) {
  return palette.map((c, i) => (i === index ? { ...c, locked: !c.locked } : c));
}

// A fresh extraction, keeping the locked colours where they were. Added colours are extra to the
// number extracted; the others take the place of an extracted one.
export function mergeLocked(previous, extracted) {
  const kept = previous.map((c, i) => ({ c, i })).filter(({ c }) => c.locked);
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
