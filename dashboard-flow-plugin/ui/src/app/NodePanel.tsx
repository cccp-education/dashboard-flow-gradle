import { buildNodeSummary, neighborsOf } from '../core/summary.js';

import type { GraphData, OverlayIndex } from './types';

interface NodePanelProps {
    nodeId: string | null;
    graph: GraphData;
    overlayIndex: OverlayIndex;
}

export function NodePanel({ nodeId, graph, overlayIndex }: NodePanelProps) {
    if (!nodeId) {
        return (
            <aside className="graph-panel" data-testid="node-panel">
                <h3>Node summary</h3>
                <p className="muted">Click a node to inspect its overlay summary.</p>
            </aside>
        );
    }
    const node = graph.nodes.find((candidate) => candidate.id === nodeId);
    if (!node) {
        return (
            <aside className="graph-panel" data-testid="node-panel">
                <h3>Node summary</h3>
                <p className="muted">Node not found.</p>
            </aside>
        );
    }
    const summary = buildNodeSummary(node, overlayIndex);
    if (!summary) {
        return (
            <aside className="graph-panel" data-testid="node-panel">
                <h3>Node summary</h3>
                <p className="muted">No summary available.</p>
            </aside>
        );
    }
    const neighbors = neighborsOf(node.id, graph.edges, 20) as {
        id: string;
        direction: string;
        type: string;
    }[];
    const neighborById = new Map(graph.nodes.map((candidate) => [candidate.id, candidate]));

    return (
        <aside className="graph-panel" data-testid="node-panel">
            <h3>{summary.label}</h3>
            <p className="muted">{summary.id}</p>
            <dl className="kv">
                <dt>Type</dt>
                <dd>{summary.type}</dd>
                <dt>Community</dt>
                <dd>{summary.community || '—'}</dd>
                <dt>Matched by</dt>
                <dd>{summary.matchedBy || '—'}</dd>
            </dl>
            {summary.borough ? (
                <>
                    <h3>Borough</h3>
                    <dl className="kv">
                        <dt>Name</dt>
                        <dd>{summary.borough.name}</dd>
                        <dt>Project</dt>
                        <dd>{summary.borough.project}</dd>
                        <dt>DAG</dt>
                        <dd>{summary.borough.dagLevel || '—'}</dd>
                        <dt>Status</dt>
                        <dd>{summary.borough.status}</dd>
                        <dt>Role</dt>
                        <dd>{summary.borough.role || '—'}</dd>
                    </dl>
                </>
            ) : (
                <p className="muted">No overlay match (structure only).</p>
            )}
            {summary.progress ? (
                <>
                    <h3>Overlay (ALGER, read-only)</h3>
                    <dl className="kv">
                        <dt>Points</dt>
                        <dd>
                            {summary.progress.donePoints} / {summary.progress.totalPoints}
                        </dd>
                        <dt>Percent</dt>
                        <dd>{summary.progress.percent} %</dd>
                        <dt>EPICs</dt>
                        <dd>
                            {summary.progress.doneEpics} / {summary.progress.totalEpics}
                        </dd>
                    </dl>
                </>
            ) : null}
            <h3>Relations ({neighbors.length})</h3>
            {neighbors.length === 0 ? (
                <p className="muted">No relation.</p>
            ) : (
                <ul className="relations">
                    {neighbors.map((neighbor) => {
                        const target = neighborById.get(neighbor.id);
                        return (
                            <li key={`${neighbor.direction}-${neighbor.id}`}>
                                <span className="muted">
                                    {neighbor.direction} · {neighbor.type}
                                </span>{' '}
                                {target ? target.label : neighbor.id}
                            </li>
                        );
                    })}
                </ul>
            )}
        </aside>
    );
}
