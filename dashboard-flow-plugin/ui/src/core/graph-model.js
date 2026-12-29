/**
 * Tolerant normalization of a graphify `graph.json` document.
 * Structural data only: no metric aggregation, no governance parsing.
 */

function asString(value, fallback = '') {
    return typeof value === 'string' ? value : fallback;
}

function asObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

export function normalizeNode(raw) {
    const source = asObject(raw);
    const id = asString(source.id);
    return {
        id,
        label: asString(source.label, id),
        type: asString(source.type, 'unknown'),
        community: typeof source.community === 'string' ? source.community : null,
        metadata: asObject(source.metadata),
    };
}

export function normalizeEdge(raw) {
    const source = asObject(raw);
    return {
        source: asString(source.source),
        target: asString(source.target),
        type: asString(source.type, 'unknown'),
        label: typeof source.label === 'string' ? source.label : null,
    };
}

export function normalizeGraph(raw) {
    const source = asObject(raw);
    const nodes = Array.isArray(source.nodes)
        ? source.nodes
              .filter((node) => node !== null && typeof node === 'object' && typeof node.id === 'string')
              .map(normalizeNode)
        : [];
    const edges = Array.isArray(source.edges)
        ? source.edges
              .filter((edge) => edge !== null && typeof edge === 'object' && typeof edge.source === 'string' && typeof edge.target === 'string')
              .map(normalizeEdge)
        : [];
    const communities = Array.isArray(source.communities) ? source.communities : [];
    const schemaVersion = source.schemaVersion === undefined ? null : source.schemaVersion;
    return { schemaVersion, nodes, edges, communities };
}
