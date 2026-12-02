import { describe, it, expect } from 'vitest';
import { parseBuildArgs } from './build-args.js';

const available = ['arena-palette', 'arena-midwintering', 'arena-reflective-search-spikes'];

describe('parseBuildArgs', () => {
  it('builds everything, without publishing, when given nothing', () => {
    expect(parseBuildArgs([], available)).toEqual({ docs: false, tools: available });
  });

  it('builds only the named tools', () => {
    expect(parseBuildArgs(['arena-palette'], available)).toEqual({ docs: false, tools: ['arena-palette'] });
  });

  it('refuses a bare --docs', () => {
    const r = parseBuildArgs(['--docs'], available);
    expect(r.error).toMatch(/Refusing/);
    expect(r.tools).toBeUndefined();
  });

  it('allows --docs for named tools only', () => {
    expect(parseBuildArgs(['--docs', 'arena-midwintering'], available)).toEqual({ docs: true, tools: ['arena-midwintering'] });
    expect(parseBuildArgs(['arena-midwintering', '--docs'], available)).toEqual({ docs: true, tools: ['arena-midwintering'] });
  });

  it('rejects a tool name that does not exist', () => {
    expect(parseBuildArgs(['--docs', 'arena-nope'], available).error).toMatch(/Unknown tool: arena-nope/);
  });
});
