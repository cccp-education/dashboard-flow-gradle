/**
 * Pure structural diff between two graphify `graph.json` snapshots.
 * Read-only, deterministic, tolerant to missing fields and schema versions.
 * No metric computation, no governance parsing.
 */

import { normalizeGraph } from './graph-model.js';

function compareStrings(a, b) {
    if (a < b) return -1;
    if (a > b) return 1;
    return 0;
}

function canonicalize(value) {
    if (value === null || typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.map(canonicalize);
    const result = {};
    for (const key of Object.keys(value).sort(compareStrings)) {
        result[key] = canonicalize(value[key]);
    }
    return result;
}

function canonicalJson(value) {
    return JSON.stringify(canonicalize(value));
}

export function edgeKey(edge) {
    return JSON.stringify([
        typeof edge.type === 'string' ? edge.type : 'unknown',
        typeof edge.source === 'string' ? edge.source : '',
        typeof edge.target === 'string' ? edge.target : '',
    ]);
}

function communityKey(community) {
    if (community !== null && typeof community === 'object' && typeof community.id === 'string') {
        return `id:${community.id}`;
    }
    return `value:${canonicalJson(community)}`;
}

function indexEdges(edges) {
    const byKey = new Map();
    for (const edge of edges) {
        const key = edgeKey(edge);
        if (!byKey.has(key)) byKey.set(key, []);
        byKey.get(key).push(edge);
    }
    return byKey;
}

function compareNode(before, after) {
    const changes = {};
    for (const field of ['label', 'type', 'community']) {
        if (before[field] !== after[field]) {
            changes[field] = { before: before[field], after: after[field] };
        }
    }
    if (canonicalJson(before.metadata) !== canonicalJson(after.metadata)) {
        changes.metadata = { before: before.metadata, after: after.metadata };
    }
    return changes;
}

export function computeGraphDiff(beforeRaw, afterRaw) {
    const before = normalizeGraph(beforeRaw);
    const after = normalizeGraph(afterRaw);

    const beforeNodes = new Map(before.nodes.map((node) => [node.id, node]));
    const afterNodes = new Map(after.nodes.map((node) => [node.id, node]));

    const nodesAdded = [];
    const nodesRemoved = [];
    const nodesChanged = [];

    for (const node of afterNodes.values()) {
        if (!beforeNodes.has(node.id)) {
            nodesAdded.push(node);
            continue;
        }
        const previous = beforeNodes.get(node.id);
        const changes = compareNode(previous, node);
        if (Object.keys(changes).length > 0) {
            nodesChanged.push({ id: node.id, before: previous, after: node, changes });
        }
    }
    for (const node of beforeNodes.values()) {
        if (!afterNodes.has(node.id)) nodesRemoved.push(node);
    }

    const beforeEdges = indexEdges(before.edges);
    const afterEdges = indexEdges(after.edges);
    const edgesAdded = [];
    const edgesRemoved = [];

    for (const [key, occurrences] of afterEdges) {
        const previous = beforeEdges.get(key) || [];
        const extra = occurrences.length - previous.length;
        if (extra > 0) edgesAdded.push(...occurrences.slice(0, extra));
    }
    for (const [key, occurrences] of beforeEdges) {
        const next = afterEdges.get(key) || [];
        const extra = occurrences.length - next.length;
        if (extra > 0) edgesRemoved.push(...occurrences.slice(0, extra));
    }

    const beforeCommunities = new Map(before.communities.map((community) => [communityKey(community), community]));
    const afterCommunities = new Map(after.communities.map((community) => [communityKey(community), community]));
    const communitiesAdded = [];
    const communitiesRemoved = [];
    const communitiesChanged = [];

    for (const [key, community] of afterCommunities) {
        if (!beforeCommunities.has(key)) {
            communitiesAdded.push(community);
            continue;
        }
        const previous = beforeCommunities.get(key);
        if (canonicalJson(previous) !== canonicalJson(community)) {
            communitiesChanged.push({ key, before: previous, after: community });
        }
    }
    for (const [key, community] of beforeCommunities) {
        if (!afterCommunities.has(key)) communitiesRemoved.push(community);
    }

    nodesAdded.sort((a, b) => compareStrings(a.id, b.id));
    nodesRemoved.sort((a, b) => compareStrings(a.id, b.id));
    nodesChanged.sort((a, b) => compareStrings(a.id, b.id));
    edgesAdded.sort((a, b) => compareStrings(edgeKey(a), edgeKey(b)));
    edgesRemoved.sort((a, b) => compareStrings(edgeKey(a), edgeKey(b)));
    communitiesAdded.sort((a, b) => compareStrings(communityKey(a), communityKey(b)));
    communitiesRemoved.sort((a, b) => compareStrings(communityKey(a), communityKey(b)));
    communitiesChanged.sort((a, b) => compareStrings(a.key, b.key));

    const counts = {
        nodesAdded: nodesAdded.length,
        nodesRemoved: nodesRemoved.length,
        nodesChanged: nodesChanged.length,
        edgesAdded: edgesAdded.length,
        edgesRemoved: edgesRemoved.length,
        communitiesAdded: communitiesAdded.length,
        communitiesRemoved: communitiesRemoved.length,
        communitiesChanged: communitiesChanged.length,
    };

    const identical = Object.values(counts).every((count) => count === 0);

    return {
        identical,
        counts,
        schemaVersion: { before: before.schemaVersion, after: after.schemaVersion },
        nodesAdded,
        nodesRemoved,
        nodesChanged,
        edgesAdded,
        edgesRemoved,
        communitiesAdded,
        communitiesRemoved,
        communitiesChanged,
    };
}
