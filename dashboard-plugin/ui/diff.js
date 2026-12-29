import { computeGraphDiff } from './src/core/graph-diff.js';

const DEFAULT_MAX_ITEMS = 200;

const params = new URLSearchParams(window.location.search);
const beforeUrl = params.get('before') || './data/graph-before.json';
const afterUrl = params.get('after') || './data/graph-after.json';
const maxItems = Math.max(1, Number(params.get('maxItems')) || DEFAULT_MAX_ITEMS);

const dom = {
    beforeFile: document.getElementById('before-file'),
    afterFile: document.getElementById('after-file'),
    beforeLink: document.getElementById('before-link'),
    afterLink: document.getElementById('after-link'),
    summary: document.getElementById('diff-summary'),
    body: document.getElementById('diff-body'),
    statusLine: document.getElementById('status-line'),
};

const state = {
    beforeRaw: null,
    afterRaw: null,
    diff: null,
};

function esc(value) {
    return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function shortJson(value) {
    const text = JSON.stringify(value);
    return text.length > 160 ? `${text.slice(0, 157)}…` : text;
}

function showError(message) {
    dom.summary.innerHTML = '';
    dom.body.innerHTML = `<div class="empty-state error-state">${esc(message)}</div>`;
    dom.statusLine.textContent = 'error';
}

function renderSection(title, items, formatter) {
    if (!items || items.length === 0) return '';
    const shown = items.slice(0, maxItems);
    const truncated = items.length > shown.length;
    return `<section class="diff-section">
        <h3>${esc(title)} <span class="muted">${items.length}</span></h3>
        <ul class="diff-list">${shown.map((item) => `<li>${formatter(item)}</li>`).join('')}</ul>
        ${truncated ? `<p class="muted">Showing ${shown.length} of ${items.length} (capped at ${maxItems}).</p>` : ''}
    </section>`;
}

function renderNode(node) {
    return `<strong>${esc(node.label || node.id)}</strong>
        <span class="muted">${esc(node.id)}</span>
        <span class="node-type">${esc(node.type)}${node.community ? ` · ${esc(node.community)}` : ''}</span>`;
}

function renderNodeChange(entry) {
    const parts = Object.entries(entry.changes).map(([field, change]) => {
        const before = field === 'metadata' ? shortJson(change.before) : String(change.before);
        const after = field === 'metadata' ? shortJson(change.after) : String(change.after);
        return `<span class="diff-change"><span class="muted">${esc(field)}</span> ${esc(before)} → ${esc(after)}</span>`;
    });
    return `<strong>${esc(entry.after.label || entry.id)}</strong>
        <span class="muted">${esc(entry.id)}</span>
        ${parts.join(' ')}`;
}

function renderEdge(edge) {
    return `<code>${esc(edge.source)}</code> → <code>${esc(edge.target)}</code>
        <span class="node-type">${esc(edge.type)}</span>`;
}

function renderCommunity(community) {
    return `<code>${esc(shortJson(community))}</code>`;
}

function renderCommunityChange(entry) {
    return `<code>${esc(entry.key)}</code>
        <span class="diff-change"><span class="muted">before</span> ${esc(shortJson(entry.before))}</span>
        <span class="diff-change"><span class="muted">after</span> ${esc(shortJson(entry.after))}</span>`;
}

function renderCounts(counts) {
    const entries = [
        ['nodesAdded', 'nodes +'],
        ['nodesRemoved', 'nodes −'],
        ['nodesChanged', 'nodes ~'],
        ['edgesAdded', 'edges +'],
        ['edgesRemoved', 'edges −'],
        ['communitiesAdded', 'communities +'],
        ['communitiesRemoved', 'communities −'],
        ['communitiesChanged', 'communities ~'],
    ];
    dom.summary.innerHTML = entries
        .map(
            ([key, label]) =>
                `<div class="diff-count"><span class="diff-count-value">${esc(counts[key])}</span><span class="muted">${esc(label)}</span></div>`,
        )
        .join('');
}

function renderDiff() {
    const diff = state.diff;
    if (!diff) return;
    renderCounts(diff.counts);

    if (diff.identical) {
        dom.body.innerHTML = '<div class="empty-state">No structural change between the two snapshots.</div>';
        dom.statusLine.textContent = 'identical';
        return;
    }

    const sections = [
        renderSection('Nodes added', diff.nodesAdded, renderNode),
        renderSection('Nodes removed', diff.nodesRemoved, renderNode),
        renderSection('Nodes changed', diff.nodesChanged, renderNodeChange),
        renderSection('Edges added', diff.edgesAdded, renderEdge),
        renderSection('Edges removed', diff.edgesRemoved, renderEdge),
        renderSection('Communities added', diff.communitiesAdded, renderCommunity),
        renderSection('Communities removed', diff.communitiesRemoved, renderCommunity),
        renderSection('Communities changed', diff.communitiesChanged, renderCommunityChange),
    ].join('');

    dom.body.innerHTML = sections || '<div class="empty-state">No structural change between the two snapshots.</div>';
    dom.statusLine.textContent = 'diff ready';
}

function recompute() {
    try {
        state.diff = computeGraphDiff(state.beforeRaw, state.afterRaw);
        renderDiff();
    } catch (error) {
        showError(`Diff failed (${error.message}).`);
    }
}

async function fetchJson(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    return response.json();
}

async function readFileJson(file) {
    const text = await file.text();
    return JSON.parse(text);
}

function bindFileInput(input, side) {
    input.addEventListener('change', async () => {
        const file = input.files && input.files[0];
        if (!file) return;
        try {
            state[side] = await readFileJson(file);
            if (state.beforeRaw && state.afterRaw) recompute();
        } catch (error) {
            showError(`Invalid JSON file ${file.name} (${error.message}).`);
        }
    });
}

async function boot() {
    dom.beforeLink.href = beforeUrl;
    dom.afterLink.href = afterUrl;
    dom.beforeLink.textContent = beforeUrl;
    dom.afterLink.textContent = afterUrl;
    bindFileInput(dom.beforeFile, 'beforeRaw');
    bindFileInput(dom.afterFile, 'afterRaw');
    try {
        const [beforeRaw, afterRaw] = await Promise.all([fetchJson(beforeUrl), fetchJson(afterUrl)]);
        state.beforeRaw = beforeRaw;
        state.afterRaw = afterRaw;
        recompute();
    } catch (error) {
        showError(
            `Data unavailable (${error.message}). Place graph-before.json and graph-after.json in ./data/, ` +
                `pass ?before=…&after=… query params, load local files, or open the sample fixtures.`,
        );
    }
}

boot();
