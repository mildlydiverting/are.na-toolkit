import { describe, it, expect } from 'vitest';
import { editColour, addColour, removeColour, moveColour, toggleColourLock, mergeLocked, EDIT_MAX_COLOURS } from './edit.js';

const entry = (hex, extra = {}) => ({ hex, name: 'x', proportion: 0.25, locked: false, source: 'extracted', ...extra });
const palette = [entry('#111111'), entry('#222222'), entry('#333333'), entry('#444444')];
const hexes = (p) => p.map(c => c.hex);

describe('editColour', () => {
  it('drops the name, remembers the original and leaves it unlocked', () => {
    const once = editColour(palette, 1, '#ABCDEF');
    expect(once[1]).toMatchObject({ hex: '#abcdef', name: undefined, locked: false, source: 'edited', from: '#222222', proportion: 0.25 });
    expect(editColour(once, 1, '#000000')[1].from).toBe('#222222');
    expect(palette[1].hex).toBe('#222222');
  });
  it('will not change a locked colour', () => {
    const locked = toggleColourLock(palette, 1);
    expect(editColour(locked, 1, '#000000')[1]).toBe(locked[1]);
  });
  it('leaves an unchanged colour alone', () => {
    expect(editColour(palette, 0, '#111111')[0]).toBe(palette[0]);
  });
});

describe('add, remove, move, lock', () => {
  it('adds a colour with an average share, up to the maximum', () => {
    expect(addColour(palette).at(-1)).toMatchObject({ hex: '#808080', proportion: 0.25, locked: false, source: 'added' });
    const full = Array(EDIT_MAX_COLOURS).fill(entry('#111111'));
    expect(addColour(full)).toBe(full);
  });
  it('never removes the last colour', () => {
    expect(hexes(removeColour(palette, 0))).toEqual(['#222222', '#333333', '#444444']);
    const one = [entry('#111111')];
    expect(removeColour(one, 0)).toBe(one);
  });
  it('moves a colour to a new place and ignores places off either end', () => {
    expect(hexes(moveColour(palette, 1, 0))).toEqual(['#222222', '#111111', '#333333', '#444444']);
    expect(hexes(moveColour(palette, 0, 2))).toEqual(['#222222', '#333333', '#111111', '#444444']);
    expect(moveColour(palette, 0, -1)).toBe(palette);
    expect(moveColour(palette, 3, 4)).toBe(palette);
  });
  it('will not remove a locked colour', () => {
    const locked = toggleColourLock(palette, 0);
    expect(removeColour(locked, 0)).toBe(locked);
  });
  it('toggles the lock', () => {
    expect(toggleColourLock(palette, 2)[2].locked).toBe(true);
  });
});

describe('mergeLocked', () => {
  const fresh = [entry('#aaaaaa'), entry('#bbbbbb'), entry('#cccccc'), entry('#dddddd')];
  it('takes the new extraction when nothing is locked', () => {
    expect(mergeLocked(palette, fresh)).toBe(fresh);
  });
  it('keeps locked colours in place', () => {
    expect(hexes(mergeLocked(toggleColourLock(palette, 2), fresh))).toEqual(['#aaaaaa', '#bbbbbb', '#333333', '#cccccc']);
  });
  it('does not bring back the original of an edited colour', () => {
    const edited = editColour(palette, 0, '#ff0000');
    expect(hexes(mergeLocked(edited, palette))).toEqual(['#ff0000', '#222222', '#333333', '#444444']);
  });
  it('counts added colours as extra, and survives a shorter extraction', () => {
    expect(mergeLocked(addColour(palette), fresh)).toHaveLength(5);
    expect(hexes(mergeLocked(toggleColourLock(palette, 3), fresh.slice(0, 2)))).toEqual(['#aaaaaa', '#444444']);
  });
});
