import { describe, it, expect } from 'vitest';
import { searchColours, searchWeights, buildSearchLinks } from './search-links.js';

const palette = [{ hex: '#FF7651', proportion: 0.3 }, { hex: '#0d719c', proportion: 0.7 }];

describe('searchColours', () => {
  it('puts the biggest share first, strips # and caps the count', () => {
    expect(searchColours(palette).map(c => c.hex)).toEqual(['0d719c', 'ff7651']);
    expect(searchColours(Array(9).fill(palette[0]))).toHaveLength(5);
  });
});

describe('searchWeights', () => {
  it('always adds to 100', () => {
    expect(searchWeights([{ proportion: 1 }, { proportion: 1 }, { proportion: 1 }])).toEqual([34, 33, 33]);
    expect(searchWeights([{ proportion: 0 }, { proportion: 0 }])).toEqual([50, 50]);
  });
});

describe('buildSearchLinks', () => {
  it('builds each site’s address', () => {
    expect(buildSearchLinks(palette).map(l => l.url)).toEqual([
      'https://tineye.com/labs/multicolr/#colors=0d719c,ff7651;weights=70,30;',
      'https://www.designspiration.com/search/saves/?q=%230d719c%20%23ff7651',
      'https://www.behance.net/search/projects?color_hex=0D719C',
    ]);
  });
  it('gives nothing for an empty palette', () => {
    expect(buildSearchLinks([])).toEqual([]);
  });
});
