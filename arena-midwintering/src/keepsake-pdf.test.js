import { describe, it, expect } from 'vitest';
import { PAGE, wrapLine, layoutKeepsake, pdfFromJpegs } from './keepsake-pdf.js';

const measure = (text) => text.length * 10;

describe('wrapLine', () => {
  it('wraps on spaces and splits a word too long for a line', () => {
    expect(wrapLine('one two three', measure, 70)).toEqual(['one two', 'three']);
    expect(wrapLine('abcdefghij', measure, 40)).toEqual(['abcd', 'efgh', 'ij']);
    expect(wrapLine('', measure, 40)).toEqual(['']);
  });
});

describe('layoutKeepsake', () => {
  const long = Array.from({ length: 120 }, (_, i) => `line ${i}`).join('\n');
  const pages = layoutKeepsake({ date: '21 December 2026', words: 'gold, salt', sections: [['Looking back', long], ['Your wish', 'rest']], pictureSize: 620 }, measure);
  const texts = pages.flat().filter(i => !i.picture).map(i => i.text);
  it('keeps every line, over as many pages as it needs', () => {
    expect(pages.length).toBeGreaterThan(2);
    for (let i = 0; i < 120; i++) expect(texts).toContain(`line ${i}`);
    expect(texts.at(-1)).toBe('rest');
  });
  it('stays inside the margins', () => {
    for (const i of pages.flat()) expect(i.y + (i.size || i.style.line)).toBeLessThanOrEqual(PAGE.height - PAGE.margin);
  });
});

describe('pdfFromJpegs', () => {
  const text = new TextDecoder('latin1').decode(pdfFromJpegs([new Uint8Array([1, 2]), new Uint8Array([3])]));
  it('makes a page for each picture', () => {
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('/Count 2');
    expect(text.trim().endsWith('%%EOF')).toBe(true);
  });
  it('points the cross-reference table at each object', () => {
    const table = text.slice(text.lastIndexOf('\nxref\n') + 1).split('\n');
    const count = Number(table[1].split(' ')[1]);
    for (let id = 1; id < count; id++) {
      const at = Number(table[2 + id].slice(0, 10));
      expect(text.slice(at).startsWith(`${id} 0 obj`)).toBe(true);
    }
  });
});
