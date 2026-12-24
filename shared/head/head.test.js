import { describe, it, expect } from 'vitest';
import { renderHead, jsonLd, pageUrl } from './head.js';

const tool = {
  page: 'arena-merge.html', name: 'Are.na Merge', title: 'Are.na Merge', description: 'Add blocks & "more".',
  image: 'arena-merge-share.jpg', imageAlt: 'Three asterisks', category: 'UtilitiesApplication',
};

describe('renderHead', () => {
  it('writes one image, with its size and description', () => {
    const html = renderHead(tool);
    expect(html.match(/property="og:image"/g).length).toBe(1);
    expect(html).toContain('content="https://mildlydiverting.github.io/are.na-toolkit/images/arena-merge-share.jpg"');
    expect(html).toContain('<meta property="og:image:width" content="1200">');
    expect(html).toContain('<meta property="og:image:height" content="630">');
  });

  it('escapes the words', () => {
    expect(renderHead(tool)).toContain('content="Add blocks &amp; &quot;more&quot;."');
  });

  it('uses the sharing title where there is one', () => {
    const html = renderHead({ ...tool, shareTitle: 'Merge: two into one' });
    expect(html).toContain('<title>Are.na Merge</title>');
    expect(html).toContain('<meta property="og:title" content="Merge: two into one">');
  });

  it('keeps a page with no picture to its title, description and address', () => {
    const html = renderHead({ page: 'about.html', title: 'About', description: 'About it.' });
    expect(html.split('\n').length).toBe(3);
  });

  it('says what is wrong', () => {
    expect(() => renderHead({ ...tool, description: '' })).toThrow(/"description" is missing/);
    expect(() => renderHead({ ...tool, imageAlt: undefined })).toThrow(/"imageAlt" is missing/);
    expect(() => renderHead({ ...tool, image: 'arena-merge.jpg' })).toThrow(/-share\.jpg/);
    expect(() => renderHead({ ...tool, category: 'Toy' })).toThrow(/"category" should be one of/);
  });
});

describe('jsonLd', () => {
  it('describes a tool as a free web application', () => {
    const data = jsonLd(tool);
    expect(data['@type']).toBe('WebApplication');
    expect(data.offers.price).toBe('0');
  });

  it('lists the tools on the index', () => {
    const data = jsonLd({ page: 'index.html', title: 'Tools', description: 'All.', tools: [{ name: 'A', page: 'a.html' }] });
    expect(data['@type']).toBe('CollectionPage');
    expect(data.url).toBe('https://mildlydiverting.github.io/are.na-toolkit/');
    expect(data.mainEntity.itemListElement[0].url).toBe(pageUrl('a.html'));
  });

  it('cannot be closed early by the words', () => {
    const html = renderHead({ ...tool, description: 'x </script> y' });
    expect(html.match(/<\/script>/g).length).toBe(1);
    const data = JSON.parse(html.match(/ld\+json">\n([\s\S]*?)\n<\/script>/)[1]);
    expect(data.description).toBe('x </script> y');
  });
});
