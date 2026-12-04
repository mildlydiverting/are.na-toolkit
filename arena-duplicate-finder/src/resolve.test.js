import { describe, it, expect, vi } from 'vitest';
import { isOwned, markDescription, planResolution, describePlan, executeResolution, undoResolution } from './resolve.js';
import { defaultDecision } from './review.js';

const NOW = new Date('2026-10-21T10:00:00Z');
const block = (id, extra = {}) => ({ id, type: 'Image', title: `T${id}`, description: { plain: `D${id}` }, image: { alt_text: '' }, ...extra });
const place = (channelId, connectionId, title = `Ch${channelId}`) => ({ channelId, channelSlug: `ch${channelId}`, channelTitle: title, connectionId });

// Keeper 1 sits in ch10; dupe 2 sits in ch10 (same channel) and ch20 (keeper not there).
function sample() {
  const cluster = {
    id: 'c', scope: 'cross', channelIds: [10, 20],
    blocks: [block(1), block(2)],
    places: { 1: [place(10, 101)], 2: [place(10, 201), place(20, 202)] },
  };
  return { cluster, decision: defaultDecision(cluster) };
}

describe('markDescription', () => {
  it('prepends the marker above the original, separated by a rule', () => {
    expect(markDescription('Linocut', 5, '2026-10-21')).toBe('Duplicate of [5](https://www.are.na/block/5) — marked 2026-10-21\n\n---\n\nLinocut');
  });
  it('is just the marker when there was no description', () => {
    expect(markDescription('', 5, '2026-10-21')).toBe('Duplicate of [5](https://www.are.na/block/5) — marked 2026-10-21');
  });
  it('replaces a marker from an earlier run instead of stacking', () => {
    const once = markDescription('Linocut', 5, '2026-10-01');
    expect(markDescription(once, 7, '2026-10-21')).toBe('Duplicate of [7](https://www.are.na/block/7) — marked 2026-10-21\n\n---\n\nLinocut');
  });
});

describe('planResolution', () => {
  it('adds the keeper only where it is missing, and removes every scanned connection of the duplicate', () => {
    const { cluster, decision } = sample();
    const plan = planResolution(cluster, decision, NOW);
    expect(plan.merges).toHaveLength(1);
    expect(plan.merges[0].channels.map(c => [c.channelId, c.addKeeper, c.connectionId])).toEqual([[10, false, 201], [20, true, 202]]);
    expect(plan.merges[0].metadata).toEqual({ mdtk_dupe_of: 1, mdtk_dupe_marked: '2026-10-21', dupe_of: null, dupe_marked: null, dupe_tool: null });
    expect(plan.edit).toBeNull();
  });

  it('adds the keeper to a shared channel only once when several duplicates sit there', () => {
    const cluster = {
      id: 'c', blocks: [block(1), block(2), block(3)], channelIds: [20],
      places: { 1: [place(10, 101)], 2: [place(20, 202)], 3: [place(20, 303)] },
    };
    const plan = planResolution(cluster, defaultDecision(cluster), NOW);
    expect(plan.merges.flatMap(m => m.channels).filter(c => c.addKeeper)).toHaveLength(1);
  });

  it('skips duplicates set to leave alone', () => {
    const { cluster, decision } = sample();
    decision.actions[2] = 'leave';
    const plan = planResolution(cluster, decision, NOW);
    expect(plan.merges).toEqual([]);
    expect(describePlan(plan).lines[0]).toMatch(/Nothing to do/);
  });

  it('includes edits to the keeper', () => {
    const { cluster, decision } = sample();
    decision.edits.title = 'Better title';
    expect(planResolution(cluster, decision, NOW).edit).toEqual({ blockId: 1, fields: { title: 'Better title' } });
  });

  it('notes a connection with no id, which it cannot remove', () => {
    const { cluster, decision } = sample();
    cluster.places[2][0].connectionId = null;
    const plan = planResolution(cluster, decision, NOW);
    expect(plan.notes.join(' ')).toMatch(/no connection id/);
  });
});

describe('describePlan', () => {
  it('words the dry run as "Would …" and the log in the past tense', () => {
    const { cluster, decision } = sample();
    const plan = planResolution(cluster, decision, NOW);
    expect(describePlan(plan, { dryRun: true }).lines).toEqual([
      'Would remove block 2 from Ch10',
      'Would add block 1 to Ch20',
      'Would remove block 2 from Ch20',
      'Would mark block 2 as a duplicate of 1',
    ]);
    expect(describePlan(plan, { dryRun: false }).lines[0]).toBe('Remove block 2 from Ch10');
  });
});

function fakeClient(failOn = () => false) {
  const calls = [];
  const wrap = (name) => vi.fn(async (...args) => {
    calls.push([name, ...args]);
    if (failOn(name, args)) throw Object.assign(new Error('nope'), { status: 403 });
    return null;
  });
  return { calls, updateBlock: wrap('updateBlock'), createConnection: wrap('createConnection'), deleteConnection: wrap('deleteConnection'), getBlock: wrap('getBlock') };
}

describe('executeResolution', () => {
  it('adds the keeper before removing the duplicate, then marks the duplicate', async () => {
    const { cluster, decision } = sample();
    const client = fakeClient();
    const out = await executeResolution(client, planResolution(cluster, decision, NOW));
    expect(client.calls.map(c => c[0])).toEqual(['deleteConnection', 'createConnection', 'deleteConnection', 'updateBlock']);
    expect(client.calls[1]).toEqual(['createConnection', { id: 1, channels: [20] }]);
    expect(client.calls[2]).toEqual(['deleteConnection', 202]);
    expect(out.failed).toEqual([]);
    expect(out.undo.dupes[0]).toMatchObject({ id: 2, marked: true, originalDescription: 'D2' });
    expect(out.undo.dupes[0].removedFrom.map(c => c.channelId)).toEqual([10, 20]);
  });

  it('never removes a duplicate from a channel if adding the keeper there failed', async () => {
    const { cluster, decision } = sample();
    const client = fakeClient(name => name === 'createConnection');
    const out = await executeResolution(client, planResolution(cluster, decision, NOW));
    expect(client.calls.some(c => c[0] === 'deleteConnection' && c[1] === 202)).toBe(false);
    expect(out.failed).toHaveLength(1);
    expect(out.undo.dupes[0].removedFrom.map(c => c.channelId)).toEqual([10]);
  });

  it('carries on after a failure and reports it', async () => {
    const { cluster, decision } = sample();
    const client = fakeClient((name, args) => name === 'updateBlock');
    const out = await executeResolution(client, planResolution(cluster, decision, NOW));
    expect(out.failed[0].message).toMatch(/Marked block 2 as a duplicate failed: nope/);
    expect(out.undo.dupes[0].marked).toBe(false);
  });

  it('sends the keeper edit first', async () => {
    const { cluster, decision } = sample();
    decision.edits.description = 'New';
    const client = fakeClient();
    await executeResolution(client, planResolution(cluster, decision, NOW));
    expect(client.calls[0]).toEqual(['updateBlock', 1, { description: 'New' }]);
  });
});

describe('undoResolution', () => {
  it('clears the mark, restores the description and reconnects', async () => {
    const client = fakeClient();
    const undo = { canonicalId: 1, dupes: [{ id: 2, originalDescription: 'D2', marked: true, removedFrom: [{ channelId: 10, channelTitle: 'Ch10' }] }] };
    const out = await undoResolution(client, undo);
    expect(client.calls[0]).toEqual(['updateBlock', 2, { metadata: { mdtk_dupe_of: null, mdtk_dupe_marked: null, dupe_of: null, dupe_marked: null, dupe_tool: null }, description: 'D2' }]);
    expect(client.calls[1]).toEqual(['createConnection', { id: 2, channels: [10] }]);
    expect(out.failed).toEqual([]);
  });

  it('does not touch the description of a duplicate that was never marked, and reports failures', async () => {
    const client = fakeClient(name => name === 'createConnection');
    const undo = { canonicalId: 1, dupes: [{ id: 2, originalDescription: 'D2', marked: false, removedFrom: [{ channelId: 10, channelTitle: 'Ch10' }] }] };
    const out = await undoResolution(client, undo);
    expect(client.calls.map(c => c[0])).toEqual(['createConnection']);
    expect(out.failed[0].message).toMatch(/Couldn't reconnect block 2 to Ch10/);
  });
});

describe('blocks that belong to someone else', () => {
  const ME = 83324;
  const mine = (id) => block(id, { user: { id: ME, name: 'Kim Plowright' } });
  const theirs = (id) => block(id, { user: { id: 2380, name: 'Adam Lucas' } });

  it('isOwned says yes, no, or unknown', () => {
    expect(isOwned(mine(1), ME)).toBe(true);
    expect(isOwned(theirs(1), ME)).toBe(false);
    expect(isOwned(block(1), ME)).toBeNull();
    expect(isOwned(mine(1), null)).toBeNull();
  });

  function foreignDupe() {
    const cluster = { id: 'c', channelIds: [10], blocks: [mine(1), theirs(2)], places: { 1: [place(10, 101)], 2: [place(10, 201)] } };
    return { cluster, decision: defaultDecision(cluster) };
  }

  it('still removes their block from your channel, but does not try to mark it', async () => {
    const { cluster, decision } = foreignDupe();
    const plan = planResolution(cluster, decision, NOW, ME);
    expect(plan.merges[0].foreign).toBe(true);
    expect(plan.notes.join(' ')).toMatch(/belongs to Adam Lucas/);
    expect(describePlan(plan).lines).toEqual(['Would remove block 2 from Ch10']);
    const client = fakeClient();
    const out = await executeResolution(client, plan);
    expect(client.calls).toEqual([['deleteConnection', 201]]);
    expect(out.undo.dupes[0]).toMatchObject({ id: 2, foreign: true, marked: false });
  });

  it('does not edit a keeper that belongs to someone else', () => {
    const cluster = { id: 'c', channelIds: [10], blocks: [theirs(1), mine(2)], places: { 1: [place(10, 101)], 2: [place(10, 201)] } };
    const decision = defaultDecision(cluster);
    decision.edits.title = 'Changed';
    const plan = planResolution(cluster, decision, NOW, ME);
    expect(plan.edit).toBeNull();
    expect(plan.notes.join(' ')).toMatch(/can't be edited/);
  });
});

describe('channels outside the scan', () => {
  // Dupe 2 also sits in ch30, which the scan never read: no connection id yet.
  function withUnscanned() {
    const { cluster, decision } = sample();
    cluster.places[2] = [...cluster.places[2], { channelId: 30, channelSlug: 'ch30', channelTitle: 'Tablescape', connectionId: null, unscanned: true }];
    return { cluster, decision };
  }

  it('adds the keeper there and says the duplicate will be looked up', () => {
    const { cluster, decision } = withUnscanned();
    const { lines } = describePlan(planResolution(cluster, decision, NOW), { dryRun: true });
    expect(lines).toContain('Would add block 1 to Tablescape');
    expect(lines).toContain('Would remove block 2 from Tablescape (not in your scan, so it will be looked up)');
  });

  it('finds the connection id, then removes the duplicate', async () => {
    const { cluster, decision } = withUnscanned();
    const client = fakeClient();
    client.request = vi.fn(async () => ({ data: [{ id: 2, connection: { id: 999 } }], meta: { has_more_pages: false } }));
    const out = await executeResolution(client, planResolution(cluster, decision, NOW));
    expect(client.calls).toContainEqual(['deleteConnection', 999]);
    expect(out.failed).toEqual([]);
    expect(out.undo.dupes[0].removedFrom.map(c => c.channelId)).toContain(30);
  });

  it('leaves the duplicate connected, and says so, if it cannot be found', async () => {
    const { cluster, decision } = withUnscanned();
    const client = fakeClient();
    client.request = vi.fn(async () => ({ data: [], meta: { has_more_pages: false } }));
    const out = await executeResolution(client, planResolution(cluster, decision, NOW));
    expect(out.failed.map(f => f.message)).toEqual(["Couldn't find block 2 in Tablescape, so it stays connected there."]);
  });

  it('notes connections other people made, which stay on the duplicate', () => {
    const { cluster, decision } = sample();
    const plan = planResolution(cluster, decision, NOW, null, new Map([[2, { total: 5, own: [], others: 4 }]]));
    expect(plan.notes).toContain('Block 2 is also connected 4 times by other people. Those connections stay on it.');
  });
});

describe('the mdtk_ duplicate mark', () => {
  it('remembers what the mark keys held, and undo puts them back', async () => {
    const { cluster, decision } = sample();
    cluster.blocks[1].metadata = { dupe_of: 99, note: 'mine' };
    const plan = planResolution(cluster, decision, NOW);
    expect(plan.merges[0].originalMetadata).toEqual({ mdtk_dupe_of: null, mdtk_dupe_marked: null, dupe_of: 99, dupe_marked: null, dupe_tool: null });
    const out = await executeResolution(fakeClient(), plan);
    const client = fakeClient();
    await undoResolution(client, out.undo);
    expect(client.calls[0][2].metadata).toEqual({ mdtk_dupe_of: null, mdtk_dupe_marked: null, dupe_of: 99, dupe_marked: null, dupe_tool: null });
  });
});

describe('not a duplicate', () => {
  // Keeper 1, block 2 merges, blocks 3 and 4 are different pictures from the same page.
  function mixed(blocks = [block(1), block(2), block(3), block(4)]) {
    const cluster = { id: 'c', channelIds: [10], blocks, places: Object.fromEntries(blocks.map(b => [b.id, [place(10, b.id * 100)]])) };
    const decision = defaultDecision(cluster);
    decision.actions[3] = 'distinct';
    decision.actions[4] = 'distinct';
    return { cluster, decision };
  }

  // A client whose getBlock returns the metadata held in `store` and whose updateBlock merges into it.
  function storeClient(store = {}) {
    const client = fakeClient();
    client.getBlock = vi.fn(async (id) => { client.calls.push(['getBlock', id]); return { id, metadata: { ...(store[id] || {}) } }; });
    const update = client.updateBlock;
    client.updateBlock = vi.fn(async (id, fields) => {
      await update(id, fields);
      if (fields.metadata) store[id] = { ...(store[id] || {}), ...fields.metadata };
      return null;
    });
    return client;
  }

  it('pairs each block with the keeper and the merged blocks, on both sides', () => {
    const { cluster, decision } = mixed();
    const plan = planResolution(cluster, decision, NOW);
    expect(plan.notDupeWrites).toEqual([
      { blockId: 3, ids: [1, 2] },
      { blockId: 1, ids: [3, 4] },
      { blockId: 4, ids: [1, 2] },
    ]);
    expect(describePlan(plan).lines.slice(-2)).toEqual([
      'Would record block 3 as not a duplicate of 1, 2',
      'Would record block 4 as not a duplicate of 1, 2',
    ]);
  });

  it('records nothing between two blocks that are both "not a duplicate"', () => {
    const { cluster, decision } = mixed();
    const plan = planResolution(cluster, decision, NOW);
    const three = plan.notDupeWrites.find(w => w.blockId === 3);
    expect(three.ids).not.toContain(4);
  });

  it('is something to do even when nothing merges', () => {
    const cluster = { id: 'c', channelIds: [10], blocks: [block(1), block(2)], places: { 1: [place(10, 101)], 2: [place(10, 201)] } };
    const decision = defaultDecision(cluster);
    decision.actions[2] = 'distinct';
    const { lines } = describePlan(planResolution(cluster, decision, NOW));
    expect(lines).toEqual(['Would record block 2 as not a duplicate of 1']);
  });

  it('adds to what is already stored, read fresh, and undo removes only what it added', async () => {
    const { cluster, decision } = mixed();
    const store = { 1: { mdtk_dupe_not: '[77]' }, 3: { mdtk_dupe_not: '[1]', other: 'x' } };
    const client = storeClient(store);
    const out = await executeResolution(client, planResolution(cluster, decision, NOW));
    expect(out.failed).toEqual([]);
    expect(store[1].mdtk_dupe_not).toBe('[77,3,4]');
    expect(store[3]).toEqual({ mdtk_dupe_not: '[1,2]', other: 'x' });
    expect(store[4].mdtk_dupe_not).toBe('[1,2]');
    expect(out.undo.notDupes).toEqual([{ id: 3, added: [2] }, { id: 1, added: [3, 4] }, { id: 4, added: [1, 2] }]);
    expect(out.undo.distinctIds.sort()).toEqual([3, 4]);

    const undoClient = storeClient(store);
    expect((await undoResolution(undoClient, out.undo)).failed).toEqual([]);
    expect(store[1].mdtk_dupe_not).toBe('[77]');
    expect(store[3].mdtk_dupe_not).toBe('[1]');
    expect(store[4].mdtk_dupe_not).toBeNull();
  });

  it('records on the keeper only when the block belongs to someone else, and says so', () => {
    const ME = 83324;
    const mine = (id) => block(id, { user: { id: ME } });
    const { cluster, decision } = mixed([mine(1), mine(2), block(3, { user: { id: 2380, name: 'Adam Lucas' } }), mine(4)]);
    const plan = planResolution(cluster, decision, NOW, ME);
    expect(plan.notDupeWrites.map(w => w.blockId)).toEqual([1, 4]);
    expect(plan.notes.join(' ')).toMatch(/Block 3 belongs to Adam Lucas, so “not a duplicate” is recorded on block 1 only/);
  });

  it('says when neither side can be recorded', () => {
    const theirs = (id) => block(id, { user: { id: 2380, name: 'Adam Lucas' } });
    const cluster = { id: 'c', channelIds: [10], blocks: [theirs(1), theirs(2)], places: { 1: [place(10, 101)], 2: [place(10, 201)] } };
    const decision = defaultDecision(cluster);
    decision.actions[2] = 'distinct';
    const plan = planResolution(cluster, decision, NOW, 83324);
    expect(plan.notDupeWrites).toEqual([]);
    expect(plan.notes.join(' ')).toMatch(/can't be recorded/);
    expect(describePlan(plan).lines[0]).toMatch(/Nothing to do/);
  });

  it('reports a failed write and carries on', async () => {
    const { cluster, decision } = mixed();
    const client = storeClient();
    const update = client.updateBlock;
    client.updateBlock = vi.fn(async (id, f) => { if (id === 3) throw new Error('nope'); return update(id, f); });
    const out = await executeResolution(client, planResolution(cluster, decision, NOW));
    expect(out.failed.map(f => f.message)).toEqual(['Recorded block 3 as not a duplicate of 1, 2 failed: nope']);
    expect(out.undo.notDupes.map(n => n.id)).toEqual([1, 4]);
  });
});
