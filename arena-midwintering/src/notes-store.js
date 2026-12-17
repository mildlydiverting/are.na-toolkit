// notes-store.js: keeps what someone has written in sessionStorage, so a reload doesn't lose it.
// It goes when the tab closes, and never leaves the browser. Pure: storage is passed in, so Node can test it.
export const NOTES_KEY = 'arena_midwintering_notes';
const FIELDS = ['back', 'ahead', 'wish'];

export function saveNotes(storage, notes) {
  try {
    const kept = {};
    for (const f of FIELDS) if (typeof notes?.[f] === 'string' && notes[f]) kept[f] = notes[f];
    if (Object.keys(kept).length) storage.setItem(NOTES_KEY, JSON.stringify(kept));
    else storage.removeItem(NOTES_KEY);
  } catch { /* storage full or blocked: carry on in memory */ }
}

// { back, ahead, wish }: strings, empty where nothing was kept.
export function loadNotes(storage) {
  const out = { back: '', ahead: '', wish: '' };
  try {
    const kept = JSON.parse(storage.getItem(NOTES_KEY) || 'null');
    if (kept && typeof kept === 'object') for (const f of FIELDS) if (typeof kept[f] === 'string') out[f] = kept[f];
  } catch { /* unreadable: start empty */ }
  return out;
}
