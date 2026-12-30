import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, test } from 'vitest';

import { availableLayers, filterNodes, groupByLayer } from '../src/core/filters.js';
import { normalizeGraph } from '../src/core/graph-model.js';
import {
    buildOverlayIndex,
    joinNodeToBorough,
    normalizeKey,
    normalizeOverlay,
    progressFor,
} from '../src/core/overlay-model.js';
import { buildNodeSummary, neighborsOf } from '../src/core/summary.js';

const fixtureUrl = (name: string) => resolve(process.cwd(), 'fixtures', name);

function sampleOverlay() {
    return normalizeOverlay(JSON.parse(readFileSync(fixtureUrl('dashboard-data.sample.json'), 'utf8')));
}

function sampleGraph() {
    return normalizeGraph(JSON.parse(readFileSync(fixtureUrl('graph.sample.json'), 'utf8')));
}

describe('core graph/overlay domain', () => {
    test('normalizeGraph tolerates missing fields and preserves structure', () => {
        const graph = normalizeGraph({
            nodes: [{ id: 'a', label: 'A', type: 'file' }, { label: 'no-id' }, null],
            edges: [{ source: 'a', target: 'b', type: 'contains' }, { source: 'a' }],
            communities: ['c1'],
        });
        expect(graph.schemaVersion).toBeNull();
        expect(graph.nodes.length).toBe(1);
        expect(graph.nodes[0]).toEqual({
            id: 'a',
            label: 'A',
            type: 'file',
            community: null,
            metadata: {},
        });
        expect(graph.edges.length).toBe(1);
        expect(graph.edges[0]).toEqual({ source: 'a', target: 'b', type: 'contains', label: null });
        expect(graph.communities).toEqual(['c1']);
    });

    test('normalizeGraph preserves the workspace root node and its edges', () => {
        const graph = normalizeGraph({
            nodes: [
                { id: '', label: 'workspace', type: 'directory' },
                { id: 'a', label: 'A', type: 'file' },
            ],
            edges: [{ source: '', target: 'a', type: 'contains' }],
        });
        expect(graph.nodes.length).toBe(2);
        expect(graph.nodes[0].id).toBe('');
        expect(graph.nodes[0].label).toBe('workspace');
        expect(graph.edges.length).toBe(1);
        expect(graph.edges[0].source).toBe('');
        expect(graph.edges[0].target).toBe('a');
    });

    test('normalizeGraph keeps schemaVersion when present', () => {
        const graph = sampleGraph();
        expect(graph.schemaVersion).toBe(1);
        expect(graph.nodes.length).toBe(4);
        expect(graph.edges.length).toBe(1);
    });

    test('normalizeOverlay tolerates missing progress detail', () => {
        const overlay = normalizeOverlay({ boroughs: [{ name: 'X', project: 'x-gradle' }] });
        expect(overlay.schemaVersion).toBe('');
        expect(overlay.boroughs[0].status).toBe('ACTIVE');
        expect(overlay.progress.byBorough).toEqual([]);
        expect(overlay.releaseIntegrity).toBeNull();
    });

    test('normalizeKey folds accents and separators', () => {
        expect(normalizeKey('Éditeur / FPA')).toBe('editeur-fpa');
        expect(normalizeKey('dashboard-flow-gradle')).toBe('dashboard-flow-gradle');
    });

    test('buildOverlayIndex indexes borough name, project and stripped project', () => {
        const index = buildOverlayIndex(sampleOverlay());
        expect(index.byKey.has('brooklin-flow')).toBeTruthy();
        expect(index.byKey.has('dashboard-flow-gradle')).toBeTruthy();
        expect(index.byKey.has('dashboard-flow')).toBeTruthy();
        expect(index.byKey.get('dashboard-flow-gradle').borough.name).toBe('Brooklin Flow');
    });

    test('joinNodeToBorough matches on normalized path segment', () => {
        const index = buildOverlayIndex(sampleOverlay());
        const graph = sampleGraph();
        const match = joinNodeToBorough(graph.nodes[0], index);
        expect(match?.matchedBy).toBe('path');
        expect(match?.borough.name).toBe('Brooklin Flow');
        expect(match?.progress.percent).toBe(33);
    });

    test('joinNodeToBorough returns null for unrelated node', () => {
        const index = buildOverlayIndex(sampleOverlay());
        const graph = sampleGraph();
        const unmatched = graph.nodes.find((node: { id: string }) => node.id.startsWith('office/'));
        expect(joinNodeToBorough(unmatched, index)).toBeNull();
    });

    test('progressFor copies overlay values verbatim without recomputation', () => {
        const overlay = sampleOverlay();
        const progress = progressFor({ name: 'Brooklin Flow', project: 'dashboard-flow-gradle' }, overlay);
        expect(progress).toEqual({
            borough: 'Brooklin Flow',
            project: 'dashboard-flow-gradle',
            donePoints: 16,
            totalPoints: 48,
            percent: 33,
            doneEpics: 5,
            totalEpics: 7,
        });
        expect(progressFor({ name: 'Unknown', project: 'unknown-gradle' }, overlay)).toBeNull();
    });

    test('buildNodeSummary returns overlay values verbatim', () => {
        const index = buildOverlayIndex(sampleOverlay());
        const graph = sampleGraph();
        const summary = buildNodeSummary(graph.nodes[0], index);
        expect(summary?.matched).toBe(true);
        expect(summary?.borough?.name).toBe('Brooklin Flow');
        expect(summary?.borough?.dagLevel).toBe('N3');
        expect(summary?.progress?.percent).toBe(33);
        expect(summary?.progress?.donePoints).toBe(16);
        expect(summary?.progress?.totalPoints).toBe(48);
    });

    test('buildNodeSummary handles unmatched node', () => {
        const index = buildOverlayIndex(sampleOverlay());
        const graph = sampleGraph();
        const unmatched = graph.nodes.find((node: { id: string }) => node.id.startsWith('office/'));
        const summary = buildNodeSummary(unmatched, index);
        expect(summary?.matched).toBe(false);
        expect(summary?.borough).toBeNull();
        expect(summary?.progress).toBeNull();
    });

    test('filterNodes filters by DAG layer', () => {
        const index = buildOverlayIndex(sampleOverlay());
        const nodes = sampleGraph().nodes;
        const n0 = filterNodes(nodes, { layer: 'N0' }, index);
        expect(n0.map((node: { label: string }) => node.label)).toEqual(['GraphifyPlugin.kt']);
        const n3 = filterNodes(nodes, { layer: 'N3' }, index);
        expect(n3.map((node: { label: string }) => node.label)).toEqual(['app.js']);
    });

    test('filterNodes filters by borough and status', () => {
        const index = buildOverlayIndex(sampleOverlay());
        const nodes = sampleGraph().nodes;
        const bakery = filterNodes(nodes, { borough: 'Bushwick' }, index);
        expect(bakery.map((node: { label: string }) => node.label)).toEqual(['build.gradle.kts']);
        const dormant = filterNodes(nodes, { status: 'DORMANT' }, index);
        expect(dormant.map((node: { label: string }) => node.label)).toEqual(['build.gradle.kts']);
        const unmatched = filterNodes(nodes, { status: 'UNMATCHED' }, index);
        expect(unmatched.map((node: { label: string }) => node.label)).toEqual(['index.html']);
    });

    test('filterNodes filters by free-text query across node and overlay', () => {
        const index = buildOverlayIndex(sampleOverlay());
        const nodes = sampleGraph().nodes;
        expect(filterNodes(nodes, { query: 'app.js' }, index).length).toBe(1);
        expect(filterNodes(nodes, { query: 'GraphifyPlugin' }, index).length).toBe(1);
        expect(filterNodes(nodes, { query: 'Bushwick' }, index).length).toBe(1);
        expect(filterNodes(nodes, { query: 'no-such-node' }, index).length).toBe(0);
    });

    test('filterNodes does not mutate inputs', () => {
        const index = buildOverlayIndex(sampleOverlay());
        const nodes = sampleGraph().nodes;
        const snapshot = JSON.stringify(nodes);
        const filters = { layer: 'all', borough: 'all', status: 'all', query: '' };
        filterNodes(nodes, filters, index);
        expect(JSON.stringify(nodes)).toBe(snapshot);
        expect(filters).toEqual({ layer: 'all', borough: 'all', status: 'all', query: '' });
    });

    test('availableLayers and groupByLayer expose structural layers', () => {
        const index = buildOverlayIndex(sampleOverlay());
        const nodes = sampleGraph().nodes;
        expect(availableLayers(nodes, index)).toEqual(['N0', 'N2', 'N3', 'unmatched']);
        const groups = groupByLayer(nodes, index);
        expect(groups.get('unmatched').length).toBe(1);
    });

    test('neighborsOf resolves both outgoing and incoming edges without duplicates', () => {
        const edges = [
            { source: 'a', target: 'b', type: 'contains', label: null },
            { source: 'a', target: 'c', type: 'imports', label: null },
            { source: 'd', target: 'a', type: 'references', label: null },
            { source: 'a', target: 'b', type: 'other', label: null },
        ];
        const neighbors = neighborsOf('a', edges, 10);
        expect(neighbors.length).toBe(3);
        expect(neighbors.map((neighbor: { id: string; direction: string | null }) => [neighbor.id, neighbor.direction])).toEqual([
            ['b', 'out'],
            ['c', 'out'],
            ['d', 'in'],
        ]);
        expect(neighborsOf('missing', edges)).toEqual([]);
    });
});
