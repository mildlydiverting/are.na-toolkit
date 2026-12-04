// The metadata this tool writes on are.na blocks, and how to read it back. No DOM.
// Keys start mdtk_ (mildlydiverting toolkit) so they're recognisable as ours. Values are scalars on are.na,
// so a list of ids is kept as a JSON array string, e.g. "[123,456]". Earlier runs wrote dupe_of / dupe_marked /
// dupe_tool: those are still read, and cleared whenever a block is marked again.
export const MDTK_DUPE_OF = 'mdtk_dupe_of';
export const MDTK_DUPE_MARKED = 'mdtk_dupe_marked';
export const MDTK_DUPE_NOT = 'mdtk_dupe_not';
export const LEGACY_DUPE_KEYS = ['dupe_of', 'dupe_marked', 'dupe_tool'];
export const DUPE_MARK_KEYS = [MDTK_DUPE_OF, MDTK_DUPE_MARKED, ...LEGACY_DUPE_KEYS];
export const META_VALUE_LIMIT = 2000;

// The block this one was marked a duplicate of, or null. New key first, then the old one.
export function dupeOfMark(block) {
  const m = block?.metadata || {};
  return m[MDTK_DUPE_OF] ?? m.dupe_of ?? null;
}

// Ids of blocks this one has been marked "not a duplicate" of. Anything unreadable counts as none.
export function parseNotDupeIds(value) {
  let list = value;
  if (typeof value === 'string') {
    try { list = JSON.parse(value); } catch { return []; }
  }
  if (typeof list === 'number') list = [list];
  if (!Array.isArray(list)) return [];
  return [...new Set(list.map(Number).filter(Number.isSafeInteger))];
}

export const notDupeIdsOf = (block) => parseNotDupeIds(block?.metadata?.[MDTK_DUPE_NOT]);

// Adds ids to a stored list. Returns the new value and which ids were actually new.
export function addNotDupeIds(value, ids) {
  const current = parseNotDupeIds(value);
  const have = new Set(current);
  const added = [...new Set(ids)].filter(id => !have.has(id));
  const text = JSON.stringify([...current, ...added]);
  if (text.length > META_VALUE_LIMIT) throw new Error(`The "not a duplicate" list would be longer than are.na allows (${META_VALUE_LIMIT} characters)`);
  return { value: text, added };
}

// Removes ids from a stored list. Returns the new value, or null (which deletes the key) when nothing is left.
export function removeNotDupeIds(value, ids) {
  const gone = new Set(ids);
  const left = parseNotDupeIds(value).filter(id => !gone.has(id));
  return left.length ? JSON.stringify(left) : null;
}
