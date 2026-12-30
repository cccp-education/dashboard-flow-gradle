import { useEffect, useState, type ReactNode } from 'react';

import { computeGraphDiff } from '../core/graph-diff.js';

const DEFAULT_MAX_ITEMS = 200;

interface DiffCounts {
    nodesAdded: number;
    nodesRemoved: number;
    nodesChanged: number;
    edgesAdded: number;
    edgesRemoved: number;
    communitiesAdded: number;
    communitiesRemoved: number;
    communitiesChanged: number;
}

interface DiffNode {
    id?: string;
    label?: string;
    type?: string;
    community?: string | null;
    metadata?: unknown;
}

interface NodeChange {
    id: string;
    after: DiffNode;
    changes: Record<string, { before: unknown; after: unknown }>;
}

interface CommunityChange {
    key: string;
    before: unknown;
    after: unknown;
}

interface GraphDiff {
    identical: boolean;
    counts: DiffCounts;
    nodesAdded: DiffNode[];
    nodesRemoved: DiffNode[];
    nodesChanged: NodeChange[];
    edgesAdded: { source?: string; target?: string; type?: string }[];
    edgesRemoved: { source?: string; target?: string; type?: string }[];
    communitiesAdded: unknown[];
    communitiesRemoved: unknown[];
    communitiesChanged: CommunityChange[];
}

async function fetchJson(url: string): Promise<unknown> {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    return response.json();
}

function shortJson(value: unknown): string {
    const text = JSON.stringify(value);
    return text.length > 160 ? `${text.slice(0, 157)}…` : text;
}

function textOf(value: unknown): string {
    return value === null || value === undefined ? '' : String(value);
}

export default function DiffApp() {
    const params = new URLSearchParams(window.location.search);
    const beforeUrl = params.get('before') || './data/graph-before.json';
    const afterUrl = params.get('after') || './data/graph-after.json';
    const maxItems = Math.max(1, Number(params.get('maxItems')) || DEFAULT_MAX_ITEMS);

    const [beforeRaw, setBeforeRaw] = useState<unknown>(null);
    const [afterRaw, setAfterRaw] = useState<unknown>(null);
    const [beforeLabel, setBeforeLabel] = useState(beforeUrl);
    const [afterLabel, setAfterLabel] = useState(afterUrl);
    const [diff, setDiff] = useState<GraphDiff | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        Promise.all([fetchJson(beforeUrl), fetchJson(afterUrl)])
            .then(([before, after]) => {
                setBeforeRaw(before);
                setAfterRaw(after);
            })
            .catch((cause: unknown) => {
                const message = cause instanceof Error ? cause.message : String(cause);
                setError(
                    `Data unavailable (${message}). Place graph-before.json and graph-after.json in ./data/, ` +
                        `pass ?before=…&after=… query params, load local files, or open the sample fixtures.`,
                );
            });
    }, [beforeUrl, afterUrl]);

    useEffect(() => {
        if (beforeRaw === null || afterRaw === null) return;
        try {
            setDiff(computeGraphDiff(beforeRaw, afterRaw) as GraphDiff);
            setError(null);
        } catch (cause: unknown) {
            const message = cause instanceof Error ? cause.message : String(cause);
            setError(`Diff failed (${message}).`);
        }
    }, [beforeRaw, afterRaw]);

    const onFile = (side: 'before' | 'after', file: File | undefined) => {
        if (!file) return;
        file.text()
            .then((text) => {
                const parsed = JSON.parse(text) as unknown;
                if (side === 'before') {
                    setBeforeRaw(parsed);
                    setBeforeLabel(file.name);
                } else {
                    setAfterRaw(parsed);
                    setAfterLabel(file.name);
                }
            })
            .catch((cause: unknown) => {
                const message = cause instanceof Error ? cause.message : String(cause);
                setError(`Invalid JSON file ${file.name} (${message}).`);
            });
    };

    const counts: [keyof DiffCounts, string][] = [
        ['nodesAdded', 'nodes +'],
        ['nodesRemoved', 'nodes −'],
        ['nodesChanged', 'nodes ~'],
        ['edgesAdded', 'edges +'],
        ['edgesRemoved', 'edges −'],
        ['communitiesAdded', 'communities +'],
        ['communitiesRemoved', 'communities −'],
        ['communitiesChanged', 'communities ~'],
    ];

    const section = <T,>(title: string, items: T[] | undefined, render: (item: T) => ReactNode) => {
        if (!items || items.length === 0) return null;
        const shown = items.slice(0, maxItems);
        return (
            <section className="diff-section" key={title}>
                <h3>
                    {title} <span className="muted">{items.length}</span>
                </h3>
                <ul className="diff-list">
                    {shown.map((item, index) => (
                        <li key={index}>{render(item)}</li>
                    ))}
                </ul>
                {items.length > shown.length ? (
                    <p className="muted">
                        Showing {shown.length} of {items.length} (capped at {maxItems}).
                    </p>
                ) : null}
            </section>
        );
    };

    const renderNode = (node: DiffNode) => (
        <>
            <strong>{textOf(node.label || node.id)}</strong>{' '}
            <span className="muted">{textOf(node.id)}</span>{' '}
            <span className="node-type">
                {textOf(node.type)}
                {node.community ? ` · ${textOf(node.community)}` : ''}
            </span>
        </>
    );

    const renderEdge = (edge: { source?: string; target?: string; type?: string }) => (
        <>
            <code>{textOf(edge.source)}</code> → <code>{textOf(edge.target)}</code>{' '}
            <span className="node-type">{textOf(edge.type)}</span>
        </>
    );

    const status = error ? 'error' : diff ? (diff.identical ? 'identical' : 'diff ready') : 'loading';

    return (
        <>
            <header className="topbar">
                <div className="brand">
                    Brooklin Flow <span className="tag">structural diff</span>
                </div>
                <span className="hint">
                    <a href="index.html">graph explorer</a> · read-only · graph.json before/after
                </span>
            </header>
            <section className="controls" aria-label="Diff inputs">
                <label>
                    Before (graph-before.json)
                    <input
                        type="file"
                        accept="application/json,.json"
                        onChange={(event) => onFile('before', event.target.files?.[0])}
                    />
                </label>
                <label>
                    After (graph-after.json)
                    <input
                        type="file"
                        accept="application/json,.json"
                        onChange={(event) => onFile('after', event.target.files?.[0])}
                    />
                </label>
                <span id="status-line" className="status-line" data-testid="diff-status">
                    {status}
                </span>
            </section>
            <main className="diff-layout">
                <section className="diff-shell">
                    <header>
                        <h2>Structural diff</h2>
                        <span className="hint">
                            sources: {beforeLabel} · {afterLabel} ·{' '}
                            <a href="diff.html?before=fixtures/graph-before.sample.json&after=fixtures/graph-after.sample.json">
                                sample fixtures
                            </a>
                        </span>
                    </header>
                    {error ? (
                        <div className="empty-state error-state">{error}</div>
                    ) : !diff ? (
                        <div className="empty-state">Loading…</div>
                    ) : (
                        <>
                            <div className="diff-summary" data-testid="diff-summary">
                                {counts.map(([key, label]) => (
                                    <div className="diff-count" key={key}>
                                        <span className="diff-count-value">{diff.counts[key]}</span>
                                        <span className="muted">{label}</span>
                                    </div>
                                ))}
                            </div>
                            <div className="diff-body">
                                {diff.identical ? (
                                    <div className="empty-state">No structural change between the two snapshots.</div>
                                ) : (
                                    <>
                                        {section('Nodes added', diff.nodesAdded, renderNode)}
                                        {section('Nodes removed', diff.nodesRemoved, renderNode)}
                                        {section('Nodes changed', diff.nodesChanged, (entry) => (
                                            <>
                                                <strong>{textOf(entry.after.label || entry.id)}</strong>{' '}
                                                <span className="muted">{entry.id}</span>
                                                {Object.entries(entry.changes).map(([field, change]) => (
                                                    <span className="diff-change" key={field}>
                                                        <span className="muted">{field}</span>{' '}
                                                        {field === 'metadata'
                                                            ? shortJson(change.before)
                                                            : textOf(change.before)}{' '}
                                                        →{' '}
                                                        {field === 'metadata'
                                                            ? shortJson(change.after)
                                                            : textOf(change.after)}
                                                    </span>
                                                ))}
                                            </>
                                        ))}
                                        {section('Edges added', diff.edgesAdded, renderEdge)}
                                        {section('Edges removed', diff.edgesRemoved, renderEdge)}
                                        {section(
                                            'Communities added',
                                            diff.communitiesAdded,
                                            (community) => <code>{shortJson(community)}</code>,
                                        )}
                                        {section(
                                            'Communities removed',
                                            diff.communitiesRemoved,
                                            (community) => <code>{shortJson(community)}</code>,
                                        )}
                                        {section('Communities changed', diff.communitiesChanged, (entry) => (
                                            <>
                                                <code>{entry.key}</code>{' '}
                                                <span className="diff-change">
                                                    <span className="muted">before</span> {shortJson(entry.before)}
                                                </span>{' '}
                                                <span className="diff-change">
                                                    <span className="muted">after</span> {shortJson(entry.after)}
                                                </span>
                                            </>
                                        ))}
                                    </>
                                )}
                            </div>
                        </>
                    )}
                </section>
            </main>
            <footer className="footer">Brooklin Flow — static, server-less, read-only.</footer>
        </>
    );
}
