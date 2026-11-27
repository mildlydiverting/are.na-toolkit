// Shared fixture for the export tests: the context object exportContext() builds from the page.
// Ramps shaped like ramps.js output: v1's HSL tints and shades (3 + base + 3) for the three fixture
// colours, written out so the v1.31 snapshots still apply. Marker at index 3.
const fixtureRamps = [
  ['#ffacac', '#ff7373', '#ff3939', '#ff0000', '#bf0000', '#800000', '#400000'],
  ['#99bbdd', '#4583c1', '#264c72', '#0a141e', '#080f17', '#060d13', '#060d13'],
  ['#ede6c8', '#e0d5a3', '#d4c57f', '#c8b45a', '#a49037', '#6d6024', '#373012'],
].map(steps => ({ steps, markerIndex: 3 }));

export const fixtureCtx = {
  palette:     [[255, 0, 0], [10, 20, 30], [200, 180, 90]],
  proportions: [0.6, 0.3, 0.1],
  names:       { ff0000: 'Red', c8b45a: 'Mustard' },
  semantic: [
    { role: 'Vibrant',   hex: '#ff0000', proportion: 0.7 },
    { role: 'DarkMuted', hex: '#0a141e', proportion: 0.3 },
  ],
  ramps:    fixtureRamps,
  title:    'Test image',
  blockUrl: 'https://www.are.na/block/123',
  blockId:  123,
  channel:  'chromatic-vwdupl8d0lk',
  slug:     'chromatic-block-123',
};
