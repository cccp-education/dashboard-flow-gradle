export interface GraphNode {
    id: string;
    label: string;
    type: string;
    community: string | null;
    metadata: Record<string, unknown>;
}

export interface GraphEdge {
    source: string;
    target: string;
    type: string;
    label: string | null;
}

export interface GraphData {
    schemaVersion: unknown;
    nodes: GraphNode[];
    edges: GraphEdge[];
    communities: unknown[];
}

export interface Borough {
    name: string;
    project: string;
    dagLevel: string;
    role: string;
    session: string;
    status: string;
}

export interface OverlayEntry {
    borough: Borough;
    progress: {
        borough: string;
        project: string;
        donePoints: number;
        totalPoints: number;
        percent: number;
        doneEpics: number;
        totalEpics: number;
    } | null;
    keys: string[];
}

export interface OverlayIndex {
    overlay: unknown;
    entries: OverlayEntry[];
    byKey: Map<string, OverlayEntry>;
}

export interface Filters {
    layer: string;
    borough: string;
    status: string;
    query: string;
}
