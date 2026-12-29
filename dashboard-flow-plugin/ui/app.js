import { normalizeGraph } from './src/core/graph-model.js';
import { buildOverlayIndex, joinNodeToBorough, normalizeOverlay } from './src/core/overlay-model.js';
import { availableLayers, DEFAULT_FILTERS, filterNodes, groupByLayer } from './src/core/filters.js';
import { buildNodeSummary, neighborsOf } from './src/core/summary.js';

const DEFAULT_MAX_NODES = 400;

const params = new URLSearchParams(window.location.search);
const graphUrl = params.get('graph') || './data/graph.json';
const overlayUrl = params.get('overlay') || './data/dashboard-data.json';
const maxNodes = Math.max(1, Number(params.get('maxNodes')) || DEFAULT_MAX_NODES);

const dom = {
    layer: document.getElementById('filter-layer'),
    borough: document.getElementById('filter-borough'),
    status: document.getElementById('filter-status'),
    query: document.getElementById('filter-query'),
    columns: document.getElementById('graph-columns'),
    panel: document.getElementById('graph-panel'),
    statusLine: document.getElementById('status-line'),
};

const state = {
    graph: null,
    overlayIndex: null,
    filters: { ...DEFAULT_FILTERS },
    selectedId: null,
};

function esc(value) {
    return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function showState(message) {
    dom.columns.innerHTML = `<div class="empty-state">${esc(message)}</div>`;
}

function fillSelect(select, values) {
    select.innerHTML = ['<option value="all">all</option>']
        .concat(values.map((value) => `<option value="${esc(value)}">${esc(value)}</option>`))
        .join('');
}

function populateFilters() {
    const nodes = state.graph.nodes;
    const layers = availableLayers(nodes, state.overlayIndex);
    const boroughs = state.overlayIndex.entries
        .map((entry) => entry.borough)
        .filter((borough) => borough.name.length > 0)
        .sort((a, b) => a.name.localeCompare(b.name));
    const boroughValues = [...new Set(boroughs.flatMap((borough) => [borough.name, borough.project]))].filter(Boolean);
    const statuses = [...new Set(boroughs.map((borough) => borough.status || 'ACTIVE'))].concat(['UNMATCHED']);

    fillSelect(dom.layer, layers);
    fillSelect(dom.borough, boroughValues.sort());
    fillSelect(dom.status, [...new Set(statuses)].sort());
}

function renderPanel(node, match) {
    const summary = buildNodeSummary(node, state.overlayIndex);
    if (!summary) return;
    const neighbors = neighborsOf(node.id, state.graph.edges, 20);
    const neighborById = new Map(state.graph.nodes.map((candidate) => [candidate.id, candidate]));

    const boroughBlock = summary.borough
        ? `<dl class="kv">
            <dt>Borough</dt><dd>${esc(summary.borough.name)}</dd>
            <dt>Project</dt><dd>${esc(summary.borough.project)}</dd>
            <dt>DAG</dt><dd>${esc(summary.borough.dagLevel || '—')}</dd>
            <dt>Status</dt><dd>${esc(summary.borough.status)}</dd>
            <dt>Role</dt><dd>${esc(summary.borough.role || '—')}</dd>
          </dl>`
        : '<p class="muted">No overlay match (structure only).</p>';

    const progressBlock = summary.progress
        ? `<h3>Overlay (ALGER, read-only)</h3>
           <dl class="kv">
             <dt>Points</dt><dd>${esc(summary.progress.donePoints)} / ${esc(summary.progress.totalPoints)}</dd>
             <dt>Percent</dt><dd>${esc(summary.progress.percent)} %</dd>
             <dt>EPICs</dt><dd>${esc(summary.progress.doneEpics)} / ${esc(summary.progress.totalEpics)}</dd>
           </dl>`
        : '';

    const relationsBlock = neighbors.length
        ? `<h3>Relations (${neighbors.length}${neighbors.length >= 20 ? '+' : ''})</h3>
           <ul class="relations">${neighbors
               .map((neighbor) => {
                   const target = neighborById.get(neighbor.id);
                   const label = target ? target.label : neighbor.id;
                   return `<li><span class="muted">${esc(neighbor.direction)} · ${esc(neighbor.type)}</span> ${esc(label)}</li>`;
               })
               .join('')}</ul>`
        : '<p class="muted">No relation.</p>';

    dom.panel.innerHTML = `
        <h3>${esc(summary.label)}</h3>
        <p class="muted">${esc(summary.id)}</p>
        <dl class="kv">
          <dt>Type</dt><dd>${esc(summary.type)}</dd>
          <dt>Community</dt><dd>${esc(summary.community || '—')}</dd>
          <dt>Matched by</dt><dd>${esc(summary.matchedBy || '—')}</dd>
        </dl>
        ${boroughBlock}
        ${progressBlock}
        ${relationsBlock}`;
}

function renderGraph() {
    const nodes = filterNodes(state.graph.nodes, state.filters, state.overlayIndex);
    const shown = nodes.slice(0, maxNodes);
    const groups = groupByLayer(shown, state.overlayIndex);
    const layers = [...groups.keys()].sort();

    if (shown.length === 0) {
        showState('No node matches the current filters.');
        dom.statusLine.textContent = `0 / ${state.graph.nodes.length} nodes`;
        return;
    }

    dom.columns.innerHTML = layers
        .map((layer) => {
            const group = groups.get(layer);
            return `<div class="graph-column">
                <h4>${esc(layer)} <span class="muted">${group.length}</span></h4>
                ${group
                    .map((node) => {
                        const match = joinNodeToBorough(node, state.overlayIndex);
                        const status = match ? match.borough.status : 'UNMATCHED';
                        const selected = node.id === state.selectedId ? ' selected' : '';
                        return `<button class="node${selected}" data-id="${esc(node.id)}" data-status="${esc(status)}" title="${esc(node.id)}">
                            <span class="node-label">${esc(node.label || node.id)}</span>
                            <span class="node-type">${esc(node.type)}</span>
                        </button>`;
                    })
                    .join('')}
            </div>`;
        })
        .join('');

    const truncated = nodes.length > shown.length;
    dom.statusLine.textContent = `${shown.length} shown / ${nodes.length} filtered / ${state.graph.nodes.length} total${
        truncated ? ` (capped at ${maxNodes})` : ''
    }`;
}

function bindEvents() {
    dom.layer.addEventListener('change', () => {
        state.filters.layer = dom.layer.value;
        renderGraph();
    });
    dom.borough.addEventListener('change', () => {
        state.filters.borough = dom.borough.value;
        renderGraph();
    });
    dom.status.addEventListener('change', () => {
        state.filters.status = dom.status.value;
        renderGraph();
    });
    dom.query.addEventListener('input', () => {
        state.filters.query = dom.query.value;
        renderGraph();
    });
    dom.columns.addEventListener('click', (event) => {
        const button = event.target.closest('.node');
        if (!button) return;
        state.selectedId = button.dataset.id;
        renderGraph();
        const node = state.graph.nodes.find((candidate) => candidate.id === state.selectedId);
        renderPanel(node, joinNodeToBorough(node, state.overlayIndex));
    });
}

async function fetchJson(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    return response.json();
}

async function boot() {
    try {
        const [graphRaw, overlayRaw] = await Promise.all([fetchJson(graphUrl), fetchJson(overlayUrl)]);
        state.graph = normalizeGraph(graphRaw);
        state.overlayIndex = buildOverlayIndex(normalizeOverlay(overlayRaw));
        populateFilters();
        bindEvents();
        renderGraph();
        dom.panel.innerHTML =
            '<h3>Node summary</h3><p class="muted">Click a node to inspect its overlay summary.</p>';
    } catch (error) {
        showState(`Data unavailable (${error.message}). Serve this directory over HTTP.`);
        dom.statusLine.textContent = 'error';
    }
}

boot();
