import { useEffect, useMemo, useState } from 'react';
import '@xyflow/react/dist/style.css';

import { availableLayers, DEFAULT_FILTERS } from '../core/filters.js';
import { normalizeGraph } from '../core/graph-model.js';
import { buildOverlayIndex, normalizeOverlay } from '../core/overlay-model.js';

import { FiltersBar } from './FiltersBar';
import { GraphCanvas } from './GraphCanvas';
import { NodePanel } from './NodePanel';
import { buildFlowView, DEFAULT_MAX_NODES, parseMaxNodes } from './layout';
import type { Filters, GraphData, OverlayIndex } from './types';

export interface AppData {
    graph: unknown;
    overlay: unknown;
}

export type DataLoader = () => Promise<AppData>;

export interface AppProps {
    loadData?: DataLoader;
    maxNodes?: number;
}

async function fetchJson(url: string): Promise<unknown> {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    return response.json();
}

export async function defaultLoadData(): Promise<AppData> {
    const params = new URLSearchParams(window.location.search);
    const graphUrl = params.get('graph') || './data/graph.json';
    const overlayUrl = params.get('overlay') || './data/dashboard-data.json';
    const [graph, overlay] = await Promise.all([fetchJson(graphUrl), fetchJson(overlayUrl)]);
    return { graph, overlay };
}

function queryMaxNodes(fallback: number): number {
    if (typeof window === 'undefined') return fallback;
    const params = new URLSearchParams(window.location.search);
    return parseMaxNodes(params.get('maxNodes'), fallback);
}

export default function App({ loadData = defaultLoadData, maxNodes }: AppProps) {
    const effectiveMaxNodes = maxNodes ?? queryMaxNodes(DEFAULT_MAX_NODES);
    const [data, setData] = useState<{ graph: GraphData; overlayIndex: OverlayIndex } | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [filters, setFilters] = useState<Filters>({ ...(DEFAULT_FILTERS as Filters) });
    const [selectedId, setSelectedId] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        loadData()
            .then(({ graph, overlay }) => {
                if (cancelled) return;
                setData({
                    graph: normalizeGraph(graph) as GraphData,
                    overlayIndex: buildOverlayIndex(normalizeOverlay(overlay)) as OverlayIndex,
                });
                setError(null);
            })
            .catch((cause: unknown) => {
                if (cancelled) return;
                const message = cause instanceof Error ? cause.message : String(cause);
                setError(`Data unavailable (${message}). Serve this directory over HTTP.`);
            });
        return () => {
            cancelled = true;
        };
    }, [loadData]);

    const layers = useMemo(
        () => (data ? (availableLayers(data.graph.nodes, data.overlayIndex) as string[]) : []),
        [data],
    );
    const boroughs = useMemo(() => {
        if (!data) return [];
        const names = data.overlayIndex.entries.flatMap((entry) => [entry.borough.name, entry.borough.project]);
        return [...new Set(names)].filter(Boolean).sort();
    }, [data]);
    const statuses = useMemo(() => {
        if (!data) return [];
        const values = data.overlayIndex.entries.map((entry) => entry.borough.status || 'ACTIVE');
        return [...new Set([...values, 'UNMATCHED'])].sort();
    }, [data]);

    const view = useMemo(() => {
        if (!data) return null;
        return buildFlowView(
            data.graph.nodes,
            data.graph.edges,
            filters,
            data.overlayIndex,
            effectiveMaxNodes,
        );
    }, [data, filters, effectiveMaxNodes]);

    const statusLine = view
        ? `${view.nodes.length} shown / ${view.filteredCount} filtered / ${view.totalCount} total${
              view.truncated ? ` (capped at ${effectiveMaxNodes})` : ''
          }`
        : 'loading';

    return (
        <>
            <header className="topbar">
                <div className="brand">
                    Brooklin Flow <span className="tag">graph explorer</span>
                </div>
                <span className="hint">
                    <a href="diff.html">structural diff</a> · read-only · graph.json + dashboard-data.json
                </span>
            </header>
            <FiltersBar
                layers={layers}
                boroughs={boroughs}
                statuses={statuses}
                filters={filters}
                statusLine={statusLine}
                onChange={(patch) => setFilters((current) => ({ ...current, ...patch }))}
            />
            <main className="graph-layout">
                <section className="graph-shell">
                    <header>
                        <h2>Structure graph</h2>
                        <span className="hint">overlay: ALGER dashboard-data.json (metrics displayed verbatim)</span>
                    </header>
                    {error ? (
                        <div className="empty-state error-state">{error}</div>
                    ) : !view ? (
                        <div className="empty-state">Loading…</div>
                    ) : view.nodes.length === 0 ? (
                        <div className="empty-state">No node matches the current filters.</div>
                    ) : (
                        <GraphCanvas view={view} onSelect={setSelectedId} />
                    )}
                </section>
                {data ? (
                    <NodePanel nodeId={selectedId} graph={data.graph} overlayIndex={data.overlayIndex} />
                ) : (
                    <aside className="graph-panel">
                        <h3>Node summary</h3>
                        <p className="muted">Loading…</p>
                    </aside>
                )}
            </main>
            <footer className="footer">Brooklin Flow — static, server-less, read-only.</footer>
        </>
    );
}
