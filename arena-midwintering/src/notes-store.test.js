import { describe, it, expect } from 'vitest';
import { saveNotes, loadNotes, NOTES_KEY } from './notes-store.js';

const fakeStorage = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k), m }; };

describe('notes store', () => {
  it('keeps what was written and gives it back', () => {
    const s = fakeStorage();
    saveNotes(s, { back: 'Sea.', ahead: '', wish: 'Warmth.', other: 'ignored' });
    expect(loadNotes(s)).toEqual({ back: 'Sea.', ahead: '', wish: 'Warmth.' });
    expect(JSON.parse(s.m.get(NOTES_KEY))).toEqual({ back: 'Sea.', wish: 'Warmth.' });
  });
  it('keeps text beyond 4,000 characters whole', () => {
    const s = fakeStorage();
    saveNotes(s, { back: 'a'.repeat(6000) });
    expect(loadNotes(s).back).toHaveLength(6000);
  });
  it('clears itself when nothing is left', () => {
    const s = fakeStorage();
    saveNotes(s, { back: 'x' });
    saveNotes(s, { back: '', ahead: '', wish: '' });
    expect(s.m.has(NOTES_KEY)).toBe(false);
  });
  it('starts empty when nothing is stored, it is unreadable, or storage throws', () => {
    const empty = { back: '', ahead: '', wish: '' };
    expect(loadNotes(fakeStorage())).toEqual(empty);
    const bad = fakeStorage(); bad.setItem(NOTES_KEY, '{nope'); expect(loadNotes(bad)).toEqual(empty);
    const boom = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } };
    expect(loadNotes(boom)).toEqual(empty);
    expect(() => saveNotes(boom, { back: 'x' })).not.toThrow();
  });
});
