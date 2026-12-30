import type { Edge, Node } from '@xyflow/react';

import { filterNodes, groupByLayer } from '../core/filters.js';
import { joinNodeToBorough } from '../core/overlay-model.js';

import type { Filters, GraphEdge, GraphNode, OverlayIndex } from './types';

export const DEFAULT_MAX_NODES = 400;
export const DEFAULT_MAX_EDGES = 2000;
export const COLUMN_WIDTH = 280;
export const ROW_HEIGHT = 56;
export const ROOT_FLOW_ID = '__workspace_root__';

export interface FlowView {
    nodes: Node[];
    edges: Edge[];
    filteredCount: number;
    totalCount: number;
    truncated: boolean;
    edgeTruncated: boolean;
    layers: string[];
}

function flowIdOf(nodeId: string): string {
    return nodeId === '' ? ROOT_FLOW_ID : nodeId;
}

export function parseMaxNodes(raw: unknown, fallback = DEFAULT_MAX_NODES): number {
    const value = Number(raw);
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}

/**
 * Pure view-model builder for the React Flow canvas:
 * filters (core), caps the number of rendered nodes/edges (21k-node perf
 * guard), then assigns deterministic column-per-layer positions.
 */
export function buildFlowView(
    nodes: GraphNode[],
    edges: GraphEdge[],
    filters: Partial<Filters>,
    overlayIndex: OverlayIndex,
    maxNodes: number = DEFAULT_MAX_NODES,
    maxEdges: number = DEFAULT_MAX_EDGES,
): FlowView {
    const safeNodes = Array.isArray(nodes) ? nodes : [];
    const safeEdges = Array.isArray(edges) ? edges : [];
    const filtered = filterNodes(safeNodes, filters, overlayIndex) as GraphNode[];
    const ordered = [...filtered.slice(0, maxNodes)].sort((a, b) => a.id.localeCompare(b.id));
    const groups = groupByLayer(ordered, overlayIndex) as Map<string, GraphNode[]>;
    const layers = [...groups.keys()].sort();

    const visibleIds = new Set<string>();
    const flowNodes: Node[] = [];
    layers.forEach((layer, column) => {
        const group = groups.get(layer) ?? [];
        group.forEach((node, row) => {
            const match = joinNodeToBorough(node, overlayIndex) as
                | { borough: { status?: string } }
                | null;
            const status = match ? match.borough.status || 'ACTIVE' : 'UNMATCHED';
            const id = flowIdOf(node.id);
            visibleIds.add(node.id);
            flowNodes.push({
                id,
                position: { x: column * COLUMN_WIDTH, y: row * ROW_HEIGHT },
                data: {
                    label: `${node.label || node.id}`,
                    nodeId: node.id,
                    nodeType: node.type,
                    status,
                },
                className: `flow-node status-${status.toLowerCase()}`,
            });
        });
    });

    const flowEdges: Edge[] = [];
    for (const edge of safeEdges) {
        if (flowEdges.length >= maxEdges) break;
        if (!visibleIds.has(edge.source) || !visibleIds.has(edge.target)) continue;
        flowEdges.push({
            id: `${flowIdOf(edge.source)}->${flowIdOf(edge.target)}:${edge.type}:${flowEdges.length}`,
            source: flowIdOf(edge.source),
            target: flowIdOf(edge.target),
            label: edge.type,
            animated: false,
        });
    }

    return {
        nodes: flowNodes,
        edges: flowEdges,
        filteredCount: filtered.length,
        totalCount: safeNodes.length,
        truncated: filtered.length > ordered.length,
        edgeTruncated: flowEdges.length >= maxEdges,
        layers,
    };
}
