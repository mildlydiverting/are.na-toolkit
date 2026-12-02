// Works out what build-all should do from its command line.
// `--docs` copies built pages into docs/, which is the live site, so it is never allowed
// without naming the tools to publish (e.g. `--docs arena-midwintering`).
export function parseBuildArgs(argv, available) {
  const docs = argv.includes('--docs');
  const named = argv.filter(a => !a.startsWith('--'));
  const unknown = named.filter(name => !available.includes(name));
  if (unknown.length) {
    return { error: `Unknown tool: ${unknown.join(', ')}. Available: ${available.join(', ')}.` };
  }
  if (docs && !named.length) {
    return {
      error: 'Refusing "--docs" without tool names: it would publish every tool to docs/ (the live site).\n'
        + 'Name the tools to publish, e.g. node scripts/build-all.js --docs arena-midwintering',
    };
  }
  return { docs, tools: named.length ? named : available };
}
