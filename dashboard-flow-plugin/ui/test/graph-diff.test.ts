import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, test } from 'vitest';

import { computeGraphDiff, edgeKey } from '../src/core/graph-diff.js';

const fixtureUrl = (name: string) => resolve(process.cwd(), 'fixtures', name);

function fixture(name: string) {
    return JSON.parse(readFileSync(fixtureUrl(name), 'utf8'));
}

describe('graph-diff domain', () => {
    test('identical snapshots produce an empty diff', () => {
        const before = fixture('graph-before.sample.json');
        const diff = computeGraphDiff(before, before);
        expect(diff.identical).toBe(true);
        expect(diff.counts).toEqual({
            nodesAdded: 0,
            nodesRemoved: 0,
            nodesChanged: 0,
            edgesAdded: 0,
            edgesRemoved: 0,
            communitiesAdded: 0,
            communitiesRemoved: 0,
            communitiesChanged: 0,
        });
        expect(diff.nodesAdded).toEqual([]);
        expect(diff.edgesRemoved).toEqual([]);
    });

    test('sample fixtures report added, removed and changed structures deterministically', () => {
        const diff = computeGraphDiff(fixture('graph-before.sample.json'), fixture('graph-after.sample.json'));
        expect(diff.identical).toBe(false);
        expect(diff.counts).toEqual({
            nodesAdded: 1,
            nodesRemoved: 1,
            nodesChanged: 1,
            edgesAdded: 1,
            edgesRemoved: 1,
            communitiesAdded: 1,
            communitiesRemoved: 0,
            communitiesChanged: 1,
        });
        expect(diff.nodesAdded[0].id).toBe('foundry/public/dashboard-flow-gradle/dashboard-plugin/ui/diff.js');
        expect(diff.nodesRemoved[0].id).toBe('foundry/public/bakery-gradle/bakery-plugin/build.gradle.kts');
        expect(diff.nodesChanged[0].id).toBe('foundry/public/dashboard-flow-gradle/dashboard-plugin/ui/app.js');
        expect(diff.nodesChanged[0].changes).toEqual({
            metadata: { before: { lines: 120 }, after: { lines: 140 } },
        });
        expect(diff.edgesAdded.map(edgeKey)).toEqual([
            edgeKey({
                type: 'references',
                source: 'foundry/public/dashboard-flow-gradle/dashboard-plugin/ui/diff.js',
                target: 'foundry/public/dashboard-flow-gradle/dashboard-plugin/ui/app.js',
            }),
        ]);
        expect(diff.communitiesAdded[0].id).toBe('tools');
        expect(diff.communitiesChanged[0].key).toBe('id:foundry');
    });

    test('tolerates missing fields and different schema versions', () => {
        const diff = computeGraphDiff({}, { schemaVersion: 2, nodes: null, edges: 'not-an-array' });
        expect(diff.identical).toBe(true);
        expect(diff.schemaVersion.before).toBeNull();
        expect(diff.schemaVersion.after).toBe(2);

        const added = computeGraphDiff(
            { nodes: [{ label: 'invalid-no-id' }, null] },
            { nodes: [{ id: 'a', label: 'A' }] },
        );
        expect(added.counts.nodesAdded).toBe(1);
        expect(added.nodesAdded[0].type).toBe('unknown');
        expect(added.nodesAdded[0].community).toBeNull();
        expect(added.nodesAdded[0].metadata).toEqual({});
    });

    test('reports node property changes per field and ignores key order in metadata', () => {
        const before = {
            nodes: [{ id: 'a', label: 'A', type: 'file', community: 'c1', metadata: { a: 1, b: 2 } }],
        };
        const after = {
            nodes: [{ id: 'a', label: 'B', type: 'directory', community: null, metadata: { b: 2, a: 1 } }],
        };
        const diff = computeGraphDiff(before, after);
        expect(diff.counts.nodesChanged).toBe(1);
        expect(diff.nodesChanged[0].changes).toEqual({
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
        expect(diff.counts.edgesRemoved).toBe(1);
        expect(diff.counts.edgesAdded).toBe(1);
        expect(diff.edgesRemoved[0].target).toBe('b');
        expect(diff.edgesAdded[0].target).toBe('c');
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
        expect(first.counts).toEqual(second.counts);
        expect(first.nodesRemoved.map((node: { id: string }) => node.id)).toEqual(['b']);
        expect(first.nodesAdded.map((node: { id: string }) => node.id)).toEqual(['c']);
        expect(JSON.stringify(before)).toBe(beforeSnapshot);
        expect(JSON.stringify(after)).toBe(afterSnapshot);
    });
});
