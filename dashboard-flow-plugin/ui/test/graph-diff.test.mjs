import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { computeGraphDiff, edgeKey } from '../src/core/graph-diff.js';

const fixtureUrl = (name) => new URL(`../fixtures/${name}`, import.meta.url);

function fixture(name) {
    return JSON.parse(readFileSync(fixtureUrl(name), 'utf8'));
}

test('identical snapshots produce an empty diff', () => {
    const before = fixture('graph-before.sample.json');
    const diff = computeGraphDiff(before, before);
    assert.equal(diff.identical, true);
    assert.deepEqual(diff.counts, {
        nodesAdded: 0,
        nodesRemoved: 0,
        nodesChanged: 0,
        edgesAdded: 0,
        edgesRemoved: 0,
        communitiesAdded: 0,
        communitiesRemoved: 0,
        communitiesChanged: 0,
    });
    assert.deepEqual(diff.nodesAdded, []);
    assert.deepEqual(diff.edgesRemoved, []);
});

test('sample fixtures report added, removed and changed structures deterministically', () => {
    const diff = computeGraphDiff(fixture('graph-before.sample.json'), fixture('graph-after.sample.json'));
    assert.equal(diff.identical, false);
    assert.deepEqual(diff.counts, {
        nodesAdded: 1,
        nodesRemoved: 1,
        nodesChanged: 1,
        edgesAdded: 1,
        edgesRemoved: 1,
        communitiesAdded: 1,
        communitiesRemoved: 0,
        communitiesChanged: 1,
    });
    assert.equal(diff.nodesAdded[0].id, 'foundry/public/dashboard-flow-gradle/dashboard-plugin/ui/diff.js');
    assert.equal(diff.nodesRemoved[0].id, 'foundry/public/bakery-gradle/bakery-plugin/build.gradle.kts');
    assert.equal(diff.nodesChanged[0].id, 'foundry/public/dashboard-flow-gradle/dashboard-plugin/ui/app.js');
    assert.deepEqual(diff.nodesChanged[0].changes, {
        metadata: { before: { lines: 120 }, after: { lines: 140 } },
    });
    assert.deepEqual(diff.edgesAdded.map(edgeKey), [
        edgeKey({
            type: 'references',
            source: 'foundry/public/dashboard-flow-gradle/dashboard-plugin/ui/diff.js',
            target: 'foundry/public/dashboard-flow-gradle/dashboard-plugin/ui/app.js',
        }),
    ]);
    assert.equal(diff.communitiesAdded[0].id, 'tools');
    assert.equal(diff.communitiesChanged[0].key, 'id:foundry');
});

test('tolerates missing fields and different schema versions', () => {
    const diff = computeGraphDiff({}, { schemaVersion: 2, nodes: null, edges: 'not-an-array' });
    assert.equal(diff.identical, true);
    assert.equal(diff.schemaVersion.before, null);
    assert.equal(diff.schemaVersion.after, 2);

    const added = computeGraphDiff(
        { nodes: [{ label: 'invalid-no-id' }, null] },
        { nodes: [{ id: 'a', label: 'A' }] },
    );
    assert.equal(added.counts.nodesAdded, 1);
    assert.equal(added.nodesAdded[0].type, 'unknown');
    assert.equal(added.nodesAdded[0].community, null);
    assert.deepEqual(added.nodesAdded[0].metadata, {});
});

test('reports node property changes per field and ignores key order in metadata', () => {
    const before = {
        nodes: [{ id: 'a', label: 'A', type: 'file', community: 'c1', metadata: { a: 1, b: 2 } }],
    };
    const after = {
        nodes: [{ id: 'a', label: 'B', type: 'directory', community: null, metadata: { b: 2, a: 1 } }],
    };
    const diff = computeGraphDiff(before, after);
    assert.equal(diff.counts.nodesChanged, 1);
    assert.deepEqual(diff.nodesChanged[0].changes, {
        label: { before: 'A', after: 'B' },
        type: { before: 'file', after: 'directory' },
        community: { before: 'c1', after: null },
    });
});

test('handles duplicate edges as a multiset', () => {
    const edge = { source: 'a', target: 'b', type: 'contains' };
    const diff = computeGraphDiff(
        { edges: [edge, edge] },
        { edges: [edge, { source: 'a', target: 'c', type: 'contains' }] },
    );
    assert.equal(diff.counts.edgesRemoved, 1);
    assert.equal(diff.counts.edgesAdded, 1);
    assert.equal(diff.edgesRemoved[0].target, 'b');
    assert.equal(diff.edgesAdded[0].target, 'c');
});

test('diff is deterministic regardless of input order and does not mutate inputs', () => {
    const before = {
        nodes: [
            { id: 'b', label: 'B' },
            { id: 'a', label: 'A' },
        ],
        edges: [
            { source: 'a', target: 'b', type: 'references' },
            { source: 'x', target: 'y', type: 'contains' },
        ],
    };
    const after = {
        nodes: [
            { id: 'c', label: 'C' },
            { id: 'a', label: 'A' },
        ],
        edges: [{ source: 'c', target: 'a', type: 'references' }],
    };
    const beforeSnapshot = JSON.stringify(before);
    const afterSnapshot = JSON.stringify(after);

    const first = computeGraphDiff(before, after);
    const second = computeGraphDiff(
        { ...before, nodes: [...before.nodes].reverse(), edges: [...before.edges].reverse() },
        { ...after, nodes: [...after.nodes].reverse(), edges: [...after.edges].reverse() },
    );
    assert.deepEqual(first.counts, second.counts);
    assert.deepEqual(
        first.nodesRemoved.map((node) => node.id),
        ['b'],
    );
    assert.deepEqual(
        first.nodesAdded.map((node) => node.id),
        ['c'],
    );
    assert.equal(JSON.stringify(before), beforeSnapshot);
    assert.equal(JSON.stringify(after), afterSnapshot);
});
