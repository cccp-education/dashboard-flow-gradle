/**
 * Pure node filters driven by the overlay index (DAG layer, borough, status,
 * text query). Never mutates its inputs and never computes progress metrics.
 */

import { joinNodeToBorough, normalizeKey } from './overlay-model.js';

export const DEFAULT_FILTERS = Object.freeze({
    layer: 'all',
    borough: 'all',
    status: 'all',
    query: '',
});

function layerOf(match) {
    if (!match) return 'unmatched';
    const level = (match.borough && match.borough.dagLevel ? match.borough.dagLevel : '').trim();
    return level.length > 0 ? level : 'unknown';
}

export function matchesFilters(node, filters, overlayIndex, matchOverride) {
    const active = { ...DEFAULT_FILTERS, ...(filters || {}) };
    const match = matchOverride === undefined ? joinNodeToBorough(node, overlayIndex) : matchOverride;

    if (active.layer !== 'all' && layerOf(match) !== active.layer) return false;

    if (active.borough !== 'all') {
        if (!match) return false;
        const wanted = normalizeKey(active.borough);
        const nameKey = normalizeKey(match.borough.name);
        const projectKey = normalizeKey(match.borough.project);
        if (wanted !== nameKey && wanted !== projectKey) return false;
    }

    if (active.status !== 'all') {
        const status = match ? (match.borough.status || 'ACTIVE') : 'UNMATCHED';
        if (normalizeKey(status) !== normalizeKey(active.status)) return false;
    }

    const query = (active.query || '').trim().toLowerCase();
    if (query.length > 0) {
        const haystack = [
            node.id,
            node.label,
            node.type,
            node.community || '',
            match ? match.borough.name : '',
            match ? match.borough.project : '',
        ]
            .join(' ')
            .toLowerCase();
        if (!haystack.includes(query)) return false;
    }
    return true;
}

export function filterNodes(nodes, filters, overlayIndex) {
    if (!Array.isArray(nodes)) return [];
    return nodes.filter((node) => matchesFilters(node, filters, overlayIndex));
}

export function availableLayers(nodes, overlayIndex) {
    const layers = new Set();
    for (const node of nodes) {
        layers.add(layerOf(joinNodeToBorough(node, overlayIndex)));
    }
    return [...layers].sort();
}

export function groupByLayer(nodes, overlayIndex) {
    const groups = new Map();
    for (const node of nodes) {
        const layer = layerOf(joinNodeToBorough(node, overlayIndex));
        if (!groups.has(layer)) groups.set(layer, []);
        groups.get(layer).push(node);
    }
    return groups;
}
