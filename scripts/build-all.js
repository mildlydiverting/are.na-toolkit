// Builds tools that have a build.js.
// Usage: node scripts/build-all.js [tool ...]               build (to each tool's dist/)
//        node scripts/build-all.js --docs tool [tool ...]   build and publish to docs/ (tools must be named)
import { readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { REPO_ROOT } from './include-resolver.js';
import { parseBuildArgs } from './build-args.js';

const available = readdirSync(REPO_ROOT, { withFileTypes: true })
  .filter(d => d.isDirectory() && d.name.startsWith('arena-'))
  .filter(d => existsSync(path.join(REPO_ROOT, d.name, 'build.js')))
  .map(d => d.name);

const plan = parseBuildArgs(process.argv.slice(2), available);
if (plan.error) {
  console.error(plan.error);
  process.exit(1);
}

if (!plan.tools.length) console.log('No tools with a build.js yet.');

for (const name of plan.tools) {
  console.log(`Building ${name}${plan.docs ? ' (publishing to docs/)' : ''}`);
  const r = spawnSync('node', ['build.js', ...(plan.docs ? ['--docs'] : [])], { cwd: path.join(REPO_ROOT, name), stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
