import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, test } from 'vitest';

import { buildFlowView, DEFAULT_MAX_EDGES, ROOT_FLOW_ID } from '../src/app/layout';
import { normalizeGraph } from '../src/core/graph-model.js';
import { buildOverlayIndex, normalizeOverlay } from '../src/core/overlay-model.js';

const fixtureUrl = (name: string) => resolve(process.cwd(), 'fixtures', name);

function fixture<T>(name: string): T {
    return JSON.parse(readFileSync(fixtureUrl(name), 'utf8')) as T;
}

const emptyIndex = buildOverlayIndex(normalizeOverlay({ boroughs: [] }));

describe('flow view layout (React Flow)', () => {
    test('caps rendered nodes and edges and reports truncation', () => {
        const nodes = Array.from({ length: 1200 }, (_, index) => ({
            id: `node-${String(index).padStart(4, '0')}`,
            label: `Node ${index}`,
            type: 'file',
            community: null,
            metadata: {},
        }));
        const edges = Array.from({ length: 5000 }, (_, index) => ({
            source: `node-${String(index % 1200).padStart(4, '0')}`,
            target: `node-${String((index + 1) % 1200).padStart(4, '0')}`,
            type: 'references',
            label: null,
        }));

        const view = buildFlowView(nodes, edges, {}, emptyIndex, 100, 250);

        expect(view.totalCount).toBe(1200);
        expect(view.filteredCount).toBe(1200);
        expect(view.nodes.length).toBe(100);
        expect(view.truncated).toBe(true);
        expect(view.edges.length).toBe(250);
        expect(view.edgeTruncated).toBe(true);
    });

    test('assigns deterministic layer columns and maps the empty root id', () => {
        const graph = normalizeGraph(fixture('graph.sample.json'));
        const overlay = normalizeOverlay(fixture('dashboard-data.sample.json'));
        const index = buildOverlayIndex(overlay);

        const view = buildFlowView(graph.nodes, graph.edges, {}, index, 10);
        const first = buildFlowView(graph.nodes, graph.edges, {}, index, 10);

        expect(view.nodes.length).toBe(graph.nodes.length);
        expect(view.nodes).toEqual(first.nodes);
        expect(view.layers).toEqual(['N0', 'N2', 'N3', 'unmatched']);
        const xs = new Set(view.nodes.map((node) => node.position.x));
        expect(xs.size).toBe(view.layers.length);

        const rootView = buildFlowView(
            [{ id: '', label: 'workspace', type: 'directory', community: null, metadata: {} }],
            [],
            {},
            emptyIndex,
        );
        expect(rootView.nodes[0].id).toBe(ROOT_FLOW_ID);
        expect(rootView.nodes[0].data.nodeId).toBe('');
    });

    test('filters nodes through the core filters before capping', () => {
        const graph = normalizeGraph(fixture('graph.sample.json'));
        const overlay = normalizeOverlay(fixture('dashboard-data.sample.json'));
        const index = buildOverlayIndex(overlay);

        const view = buildFlowView(graph.nodes, graph.edges, { query: 'app.js' }, index, 10);
        expect(view.filteredCount).toBe(1);
        expect(view.nodes.length).toBe(1);
        expect(view.nodes[0].id).toContain('app.js');
        expect(view.truncated).toBe(false);
    });

    test('handles a 21k-node workspace graph within bounded time', () => {
        const nodeCount = 21000;
        const nodes = Array.from({ length: nodeCount }, (_, index) => ({
            id: `foundry/public/borough-${index % 42}/node-${index}`,
            label: `node-${index}`,
            type: index % 3 === 0 ? 'file' : 'directory',
            community: null,
            metadata: {},
        }));
        const edges = Array.from({ length: nodeCount }, (_, index) => ({
            source: `foundry/public/borough-${index % 42}/node-${index}`,
            target: `foundry/public/borough-${(index + 1) % 42}/node-${(index + 1) % nodeCount}`,
            type: 'contains',
            label: null,
        }));

        const startedAt = performance.now();
        const view = buildFlowView(
            nodes,
            edges,
            { layer: 'all', borough: 'all', status: 'all', query: '' },
            emptyIndex,
            400,
            DEFAULT_MAX_EDGES,
        );
        const elapsed = performance.now() - startedAt;

        expect(view.totalCount).toBe(nodeCount);
        expect(view.nodes.length).toBe(400);
        expect(view.truncated).toBe(true);
        expect(view.edges.length).toBeLessThanOrEqual(DEFAULT_MAX_EDGES);
        expect(elapsed).toBeLessThan(5000);
    });
});
