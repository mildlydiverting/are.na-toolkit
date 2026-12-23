// node build.js [--docs]
// Builds the toolkit's index page: src/index.html → dist/arena-index.html. With --docs, it is copied to docs/index.html.
import path from 'node:path';
import { copyFileSync } from 'node:fs';
import { buildTool, REPO_ROOT } from '../scripts/include-resolver.js';

const outFile = buildTool(import.meta.dirname);
console.log(`Built ${path.relative(REPO_ROOT, outFile)}`);
if (process.argv.includes('--docs')) {
  copyFileSync(outFile, path.join(REPO_ROOT, 'docs', 'index.html'));
  console.log('Copied to docs/index.html');
}
