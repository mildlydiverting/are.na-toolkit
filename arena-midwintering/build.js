// node build.js [--docs] [--watch]
// Builds the tool (src/index.html → dist/arena-midwintering.html) and its About and privacy page
// (src/about.html → dist/arena-midwintering-about.html). With --docs, both are copied to docs/.
import path from 'node:path';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { runCli, resolveIncludes, REPO_ROOT } from '../scripts/include-resolver.js';

const toolDir = import.meta.dirname;
const srcDir = path.join(toolDir, 'src');
const aboutOut = path.join(toolDir, 'dist', 'arena-midwintering-about.html');

function buildAbout() {
  const html = resolveIncludes(readFileSync(path.join(srcDir, 'about.html'), 'utf8'), { srcDir, repoRoot: REPO_ROOT });
  mkdirSync(path.dirname(aboutOut), { recursive: true });
  writeFileSync(aboutOut, html);
  console.log(`Built ${path.relative(REPO_ROOT, aboutOut)}`);
  if (process.argv.includes('--docs')) copyFileSync(aboutOut, path.join(REPO_ROOT, 'docs', 'arena-midwintering-about.html'));
}

buildAbout();
runCli(toolDir);
