/**
 * Pure view-model for the node summary panel.
 * Overlay values (percent, points, status, dagLevel) are copied verbatim from
 * ALGER's pivot; nothing is recomputed here.
 */

import { joinNodeToBorough } from './overlay-model.js';

export function buildNodeSummary(node, overlayIndex) {
    if (!node) return null;
    const match = joinNodeToBorough(node, overlayIndex);
    const borough = match ? match.borough : null;
    const progress = match ? match.progress : null;
    return {
        id: node.id,
        label: node.label,
        type: node.type,
        community: node.community,
        matched: Boolean(match),
        matchedBy: match ? match.matchedBy : null,
        borough: borough
            ? {
                  name: borough.name,
                  project: borough.project,
                  dagLevel: borough.dagLevel,
                  status: borough.status,
                  role: borough.role,
                  session: borough.session,
              }
            : null,
        progress: progress
            ? {
                  donePoints: progress.donePoints,
                  totalPoints: progress.totalPoints,
                  percent: progress.percent,
                  doneEpics: progress.doneEpics,
                  totalEpics: progress.totalEpics,
              }
            : null,
    };
}

export function neighborsOf(nodeId, edges, limit = 20) {
    if (!Array.isArray(edges) || !nodeId) return [];
    const neighbors = [];
    const seen = new Set();
    for (const edge of edges) {
        let other = null;
        let direction = null;
        if (edge.source === nodeId) {
            other = edge.target;
            direction = 'out';
        } else if (edge.target === nodeId) {
            other = edge.source;
            direction = 'in';
        }
        if (!other || seen.has(other)) continue;
        seen.add(other);
        neighbors.push({ id: other, direction, type: edge.type });
        if (neighbors.length >= limit) break;
    }
    return neighbors;
}
