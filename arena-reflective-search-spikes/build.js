// Build both standalone experiments. Run: node arena-reflective-search-spikes/build.js [--docs]
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveIncludes, REPO_ROOT } from '../scripts/include-resolver.js';

const TOOL_DIR = path.dirname(fileURLToPath(import.meta.url));
const SRC_DIR = path.join(TOOL_DIR, 'src');
const DIST_DIR = path.join(TOOL_DIR, 'dist');
const publish = process.argv.includes('--docs');

for (const [source, output] of [
  ['text-to-words.html', 'arena-text-to-words.html'],
  ['words-to-images.html', 'arena-words-to-images.html'],
]) {
  const input = readFileSync(path.join(SRC_DIR, source), 'utf8');
  const html = resolveIncludes(input, { srcDir: SRC_DIR, repoRoot: REPO_ROOT });
  mkdirSync(DIST_DIR, { recursive: true });
  const target = path.join(DIST_DIR, output);
  writeFileSync(target, html);
  if (publish) copyFileSync(target, path.join(REPO_ROOT, 'docs', output));
  console.log('Built ' + path.relative(REPO_ROOT, target));
}
