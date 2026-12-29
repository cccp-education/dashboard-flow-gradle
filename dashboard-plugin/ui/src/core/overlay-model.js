/**
 * Read-only overlay over ALGER's `dashboard-data.json`.
 * Values (progress, status, dagLevel) are copied verbatim from the pivot;
 * this module never computes a metric and never parses `.adoc` files.
 */

function asString(value, fallback = '') {
    return typeof value === 'string' ? value : fallback;
}

function asObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

export function normalizeKey(value) {
    return asString(value)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

function keysOf(name, project) {
    const keys = new Set();
    for (const candidate of [name, project]) {
        const key = normalizeKey(candidate);
        if (!key) continue;
        keys.add(key);
        if (key.endsWith('-gradle')) keys.add(key.slice(0, -'-gradle'.length));
        if (key.endsWith('-plugin')) keys.add(key.slice(0, -'-plugin'.length));
    }
    return [...keys];
}

export function normalizeBorough(raw) {
    const source = asObject(raw);
    return {
        name: asString(source.name),
        project: asString(source.project),
        dagLevel: asString(source.dagLevel),
        role: asString(source.role),
        session: asString(source.session),
        status: asString(source.status, 'ACTIVE'),
    };
}

export function normalizeOverlay(raw) {
    const source = asObject(raw);
    const progress = asObject(source.progress);
    const byBorough = Array.isArray(progress.byBorough)
        ? progress.byBorough.filter((entry) => entry !== null && typeof entry === 'object')
        : [];
    return {
        schemaVersion: asString(source.schemaVersion, ''),
        boroughs: Array.isArray(source.boroughs) ? source.boroughs.map(normalizeBorough) : [],
        progress: {
            donePoints: progress.donePoints,
            totalPoints: progress.totalPoints,
            percent: progress.percent,
            doneEpics: progress.doneEpics,
            totalEpics: progress.totalEpics,
            byBorough,
        },
        epics: Array.isArray(source.epics) ? source.epics : [],
        sessions: Array.isArray(source.sessions) ? source.sessions : [],
        criticalPath: Array.isArray(source.criticalPath) ? source.criticalPath : [],
        releaseIntegrity:
            source.releaseIntegrity !== null && typeof source.releaseIntegrity === 'object'
                ? source.releaseIntegrity
                : null,
    };
}

export function buildOverlayIndex(overlay) {
    const normalized = overlay && overlay.boroughs && overlay.progress ? overlay : normalizeOverlay(overlay);
    const byKey = new Map();
    const entries = normalized.boroughs.map((borough) => {
        const entry = { borough, progress: null, keys: keysOf(borough.name, borough.project) };
        for (const key of entry.keys) {
            if (!byKey.has(key)) byKey.set(key, entry);
        }
        return entry;
    });
    for (const entry of entries) {
        entry.progress = progressFor(entry.borough, normalized);
    }
    return { overlay: normalized, entries, byKey };
}

export function progressFor(borough, overlay) {
    const target = asObject(borough);
    const byBorough = overlay && overlay.progress && Array.isArray(overlay.progress.byBorough)
        ? overlay.progress.byBorough
        : [];
    const targetName = normalizeKey(target.name);
    const targetProject = normalizeKey(target.project);
    for (const candidate of byBorough) {
        const source = asObject(candidate);
        const candidateName = normalizeKey(asString(source.borough));
        const candidateProject = normalizeKey(asString(source.project));
        if ((targetName && candidateName === targetName) || (targetProject && candidateProject === targetProject)) {
            return {
                borough: asString(source.borough),
                project: asString(source.project),
                donePoints: source.donePoints,
                totalPoints: source.totalPoints,
                percent: source.percent,
                doneEpics: source.doneEpics,
                totalEpics: source.totalEpics,
            };
        }
    }
    return null;
}

/**
 * Structural join between a graph node and an overlay borough, matched on
 * normalized path segments (identifier) or community. Navigation only.
 */
export function joinNodeToBorough(node, overlayIndex) {
    if (!node || !overlayIndex || !overlayIndex.byKey) return null;
    const segments = asString(node.id)
        .split('/')
        .map(normalizeKey)
        .filter((segment) => segment.length > 0);
    for (const segment of segments) {
        const entry = overlayIndex.byKey.get(segment);
        if (entry) return { borough: entry.borough, progress: entry.progress, matchedBy: 'path' };
    }
    const communityKey = normalizeKey(node.community);
    if (communityKey) {
        const entry = overlayIndex.byKey.get(communityKey);
        if (entry) return { borough: entry.borough, progress: entry.progress, matchedBy: 'community' };
    }
    return null;
}
