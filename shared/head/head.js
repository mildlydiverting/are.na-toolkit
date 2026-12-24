// head.js: the toolkit's standard page details: title, description, sharing tags and JSON-LD. Pure text in, text out.
//
//   renderHead(meta) → the lines that go inside <head>
//
// A page puts <!-- @head ./head.json --> in its <head>, and the build (scripts/include-resolver.js) calls this.
// What goes in head.json, and why each tag is here: shared/head/README.md.

export const SITE = Object.freeze({
  url:       'https://mildlydiverting.github.io/are.na-toolkit/',
  name:      'Are.na Tools and Toys',
  images:    'images/',          // inside docs/
  locale:    'en_GB',
  language:  'en-GB',
  author:    { '@type': 'Person', name: 'Kim Plowright', url: 'https://www.mildlydiverting.com/' },
});

export const SHARE_IMAGE = Object.freeze({ width: 1200, height: 630, name: /^[a-z0-9-]+-share\.jpg$/ });

// The categories the toolkit uses, all from Google's list for software apps.
export const CATEGORIES = Object.freeze(['DesignApplication', 'EntertainmentApplication', 'LifestyleApplication', 'UtilitiesApplication']);

const attr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const pageUrl = (page) => SITE.url + (page === 'index.html' ? '' : page);
export const imageUrl = (image) => SITE.url + SITE.images + image;

function check(meta) {
  const need = (key) => { if (typeof meta[key] !== 'string' || !meta[key].trim()) throw new Error(`"${key}" is missing`); };
  ['page', 'title', 'description'].forEach(need);
  if (meta.image != null) {
    if (!SHARE_IMAGE.name.test(meta.image)) throw new Error(`"image" should be a file name ending in -share.jpg, not "${meta.image}"`);
    need('imageAlt');
  }
  if (meta.category != null) {
    if (!CATEGORIES.includes(meta.category)) throw new Error(`"category" should be one of ${CATEGORIES.join(', ')}, not "${meta.category}"`);
    need('name');
  }
}

// What the page is, for search engines. A tool has a category; the index has a list of tools; anything else has none.
export function jsonLd(meta) {
  const common = {
    '@context': 'https://schema.org',
    '@type': meta.tools ? 'CollectionPage' : 'WebApplication',
    name: meta.name || meta.title,
    url: pageUrl(meta.page),
    description: meta.description,
    ...(meta.image ? { image: imageUrl(meta.image) } : {}),
    inLanguage: SITE.language,
    isAccessibleForFree: true,
    creator: SITE.author,
  };
  if (meta.tools) {
    return {
      ...common,
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: meta.tools.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name, url: pageUrl(t.page) })),
      },
    };
  }
  if (!meta.category) return null;
  return {
    ...common,
    applicationCategory: meta.category,
    operatingSystem: 'Any',
    browserRequirements: 'Requires JavaScript',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'GBP' },
  };
}

export function renderHead(meta) {
  check(meta);
  const url = pageUrl(meta.page);
  const og = (property, content) => `<meta property="og:${property}" content="${attr(content)}">`;
  const lines = [
    `<title>${attr(meta.title)}</title>`,
    `<meta name="description" content="${attr(meta.description)}">`,
    `<link rel="canonical" href="${url}">`,
  ];
  if (meta.image) {
    lines.push(
      og('type', 'website'),
      og('site_name', SITE.name),
      og('locale', SITE.locale),
      og('url', url),
      og('title', meta.shareTitle || meta.title),
      og('description', meta.description),
      og('image', imageUrl(meta.image)),
      og('image:width', SHARE_IMAGE.width),
      og('image:height', SHARE_IMAGE.height),
      og('image:alt', meta.imageAlt),
      '<meta name="twitter:card" content="summary_large_image">',
    );
  }
  const data = jsonLd(meta);
  // "<" is written as \u003c so nothing in the words can close the script early.
  if (data) lines.push(`<script type="application/ld+json">\n${JSON.stringify(data, null, 2).replace(/</g, '\\u003c')}\n</script>`);
  return lines.join('\n');
}
