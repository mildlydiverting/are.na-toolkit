// node scripts/print-head.js <head.json>
// Prints a page's head tags, for a page with no build step (arena-hypernormalisation).
import { readFileSync } from 'node:fs';
import { renderHead } from '../shared/head/head.js';

const file = process.argv[2];
if (!file) {
  console.error('Which one? e.g. node scripts/print-head.js arena-hypernormalisation/head.json');
  process.exit(1);
}
console.log(renderHead(JSON.parse(readFileSync(file, 'utf8'))));
