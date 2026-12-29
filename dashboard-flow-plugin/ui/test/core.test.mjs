import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { normalizeGraph } from '../src/core/graph-model.js';
import {
    buildOverlayIndex,
    joinNodeToBorough,
    normalizeKey,
    normalizeOverlay,
    progressFor,
} from '../src/core/overlay-model.js';
import { availableLayers, filterNodes, groupByLayer } from '../src/core/filters.js';
import { buildNodeSummary, neighborsOf } from '../src/core/summary.js';

const fixtureUrl = (name) => new URL(`../fixtures/${name}`, import.meta.url);

function sampleOverlay() {
    return normalizeOverlay(JSON.parse(readFileSync(fixtureUrl('dashboard-data.sample.json'), 'utf8')));
}

function sampleGraph() {
    return normalizeGraph(JSON.parse(readFileSync(fixtureUrl('graph.sample.json'), 'utf8')));
}

test('normalizeGraph tolerates missing fields and preserves structure', () => {
    const graph = normalizeGraph({
        nodes: [{ id: 'a', label: 'A', type: 'file' }, { label: 'no-id' }, null],
        edges: [{ source: 'a', target: 'b', type: 'contains' }, { source: 'a' }],
        communities: ['c1'],
    });
    assert.equal(graph.schemaVersion, null);
    assert.equal(graph.nodes.length, 1);
    assert.deepEqual(graph.nodes[0], {
        id: 'a',
        label: 'A',
        type: 'file',
        community: null,
        metadata: {},
    });
    assert.equal(graph.edges.length, 1);
    assert.deepEqual(graph.edges[0], { source: 'a', target: 'b', type: 'contains', label: null });
    assert.deepEqual(graph.communities, ['c1']);
});

test('normalizeGraph preserves the workspace root node and its edges', () => {
    const graph = normalizeGraph({
        nodes: [{ id: '', label: 'workspace', type: 'directory' }, { id: 'a', label: 'A', type: 'file' }],
        edges: [{ source: '', target: 'a', type: 'contains' }],
    });
    assert.equal(graph.nodes.length, 2);
    assert.equal(graph.nodes[0].id, '');
    assert.equal(graph.nodes[0].label, 'workspace');
    assert.equal(graph.edges.length, 1);
    assert.equal(graph.edges[0].source, '');
    assert.equal(graph.edges[0].target, 'a');
});

test('normalizeGraph keeps schemaVersion when present', () => {
    const graph = sampleGraph();
    assert.equal(graph.schemaVersion, 1);
    assert.equal(graph.nodes.length, 4);
    assert.equal(graph.edges.length, 1);
});

test('normalizeOverlay tolerates missing progress detail', () => {
    const overlay = normalizeOverlay({ boroughs: [{ name: 'X', project: 'x-gradle' }] });
    assert.equal(overlay.schemaVersion, '');
    assert.equal(overlay.boroughs[0].status, 'ACTIVE');
    assert.deepEqual(overlay.progress.byBorough, []);
    assert.equal(overlay.releaseIntegrity, null);
});

test('normalizeKey folds accents and separators', () => {
    assert.equal(normalizeKey('Éditeur / FPA'), 'editeur-fpa');
    assert.equal(normalizeKey('dashboard-flow-gradle'), 'dashboard-flow-gradle');
});

test('buildOverlayIndex indexes borough name, project and stripped project', () => {
    const index = buildOverlayIndex(sampleOverlay());
    assert.ok(index.byKey.has('brooklin-flow'));
    assert.ok(index.byKey.has('dashboard-flow-gradle'));
    assert.ok(index.byKey.has('dashboard-flow'));
    assert.equal(index.byKey.get('dashboard-flow-gradle').borough.name, 'Brooklin Flow');
});

test('joinNodeToBorough matches on normalized path segment', () => {
    const index = buildOverlayIndex(sampleOverlay());
    const graph = sampleGraph();
    const match = joinNodeToBorough(graph.nodes[0], index);
    assert.equal(match.matchedBy, 'path');
    assert.equal(match.borough.name, 'Brooklin Flow');
    assert.equal(match.progress.percent, 33);
});

test('joinNodeToBorough returns null for unrelated node', () => {
    const index = buildOverlayIndex(sampleOverlay());
    const graph = sampleGraph();
    const unmatched = graph.nodes.find((node) => node.id.startsWith('office/'));
    assert.equal(joinNodeToBorough(unmatched, index), null);
});

test('progressFor copies overlay values verbatim without recomputation', () => {
    const overlay = sampleOverlay();
    const progress = progressFor({ name: 'Brooklin Flow', project: 'dashboard-flow-gradle' }, overlay);
    assert.deepEqual(progress, {
        borough: 'Brooklin Flow',
        project: 'dashboard-flow-gradle',
        donePoints: 16,
        totalPoints: 48,
        percent: 33,
        doneEpics: 5,
        totalEpics: 7,
    });
    assert.equal(progressFor({ name: 'Unknown', project: 'unknown-gradle' }, overlay), null);
});

test('buildNodeSummary returns overlay values verbatim', () => {
    const index = buildOverlayIndex(sampleOverlay());
    const graph = sampleGraph();
    const summary = buildNodeSummary(graph.nodes[0], index);
    assert.equal(summary.matched, true);
    assert.equal(summary.borough.name, 'Brooklin Flow');
    assert.equal(summary.borough.dagLevel, 'N3');
    assert.equal(summary.progress.percent, 33);
    assert.equal(summary.progress.donePoints, 16);
    assert.equal(summary.progress.totalPoints, 48);
});

test('buildNodeSummary handles unmatched node', () => {
    const index = buildOverlayIndex(sampleOverlay());
    const graph = sampleGraph();
    const unmatched = graph.nodes.find((node) => node.id.startsWith('office/'));
    const summary = buildNodeSummary(unmatched, index);
    assert.equal(summary.matched, false);
    assert.equal(summary.borough, null);
    assert.equal(summary.progress, null);
});

test('filterNodes filters by DAG layer', () => {
    const index = buildOverlayIndex(sampleOverlay());
    const nodes = sampleGraph().nodes;
    const n0 = filterNodes(nodes, { layer: 'N0' }, index);
    assert.deepEqual(n0.map((node) => node.label), ['GraphifyPlugin.kt']);
    const n3 = filterNodes(nodes, { layer: 'N3' }, index);
    assert.deepEqual(n3.map((node) => node.label), ['app.js']);
});

test('filterNodes filters by borough and status', () => {
    const index = buildOverlayIndex(sampleOverlay());
    const nodes = sampleGraph().nodes;
    const bakery = filterNodes(nodes, { borough: 'Bushwick' }, index);
    assert.deepEqual(bakery.map((node) => node.label), ['build.gradle.kts']);
    const dormant = filterNodes(nodes, { status: 'DORMANT' }, index);
    assert.deepEqual(dormant.map((node) => node.label), ['build.gradle.kts']);
    const unmatched = filterNodes(nodes, { status: 'UNMATCHED' }, index);
    assert.deepEqual(unmatched.map((node) => node.label), ['index.html']);
});

test('filterNodes filters by free-text query across node and overlay', () => {
    const index = buildOverlayIndex(sampleOverlay());
    const nodes = sampleGraph().nodes;
    assert.equal(filterNodes(nodes, { query: 'app.js' }, index).length, 1);
    assert.equal(filterNodes(nodes, { query: 'GraphifyPlugin' }, index).length, 1);
    assert.equal(filterNodes(nodes, { query: 'Bushwick' }, index).length, 1);
    assert.equal(filterNodes(nodes, { query: 'no-such-node' }, index).length, 0);
});

test('filterNodes does not mutate inputs', () => {
    const index = buildOverlayIndex(sampleOverlay());
    const nodes = sampleGraph().nodes;
    const snapshot = JSON.stringify(nodes);
    const filters = { layer: 'all', borough: 'all', status: 'all', query: '' };
    filterNodes(nodes, filters, index);
    assert.equal(JSON.stringify(nodes), snapshot);
    assert.deepEqual(filters, { layer: 'all', borough: 'all', status: 'all', query: '' });
});

test('availableLayers and groupByLayer expose structural layers', () => {
    const index = buildOverlayIndex(sampleOverlay());
    const nodes = sampleGraph().nodes;
    assert.deepEqual(availableLayers(nodes, index), ['N0', 'N2', 'N3', 'unmatched']);
    const groups = groupByLayer(nodes, index);
    assert.equal(groups.get('unmatched').length, 1);
});

test('neighborsOf resolves both outgoing and incoming edges without duplicates', () => {
    const edges = [
        { source: 'a', target: 'b', type: 'contains', label: null },
        { source: 'a', target: 'c', type: 'imports', label: null },
        { source: 'd', target: 'a', type: 'references', label: null },
        { source: 'a', target: 'b', type: 'other', label: null },
    ];
    const neighbors = neighborsOf('a', edges, 10);
    assert.equal(neighbors.length, 3);
    assert.deepEqual(
        neighbors.map((neighbor) => [neighbor.id, neighbor.direction]),
        [['b', 'out'], ['c', 'out'], ['d', 'in']],
    );
    assert.deepEqual(neighborsOf('missing', edges), []);
});
