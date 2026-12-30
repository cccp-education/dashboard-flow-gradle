import type { Filters } from './types';

interface FiltersBarProps {
    layers: string[];
    boroughs: string[];
    statuses: string[];
    filters: Filters;
    statusLine: string;
    onChange: (patch: Partial<Filters>) => void;
}

export function FiltersBar({ layers, boroughs, statuses, filters, statusLine, onChange }: FiltersBarProps) {
    return (
        <section className="controls" aria-label="Filters">
            <label>
                Layer
                <select
                    id="filter-layer"
                    value={filters.layer}
                    onChange={(event) => onChange({ layer: event.target.value })}
                >
                    <option value="all">all</option>
                    {layers.map((layer) => (
                        <option key={layer} value={layer}>
                            {layer}
                        </option>
                    ))}
                </select>
            </label>
            <label>
                Borough
                <select
                    id="filter-borough"
                    value={filters.borough}
                    onChange={(event) => onChange({ borough: event.target.value })}
                >
                    <option value="all">all</option>
                    {boroughs.map((borough) => (
                        <option key={borough} value={borough}>
                            {borough}
                        </option>
                    ))}
                </select>
            </label>
            <label>
                Status
                <select
                    id="filter-status"
                    value={filters.status}
                    onChange={(event) => onChange({ status: event.target.value })}
                >
                    <option value="all">all</option>
                    {statuses.map((status) => (
                        <option key={status} value={status}>
                            {status}
                        </option>
                    ))}
                </select>
            </label>
            <label>
                Search
                <input
                    id="filter-query"
                    type="search"
                    placeholder="id, label, borough…"
                    autoComplete="off"
                    value={filters.query}
                    onChange={(event) => onChange({ query: event.target.value })}
                />
            </label>
            <span id="status-line" className="status-line" data-testid="status-line">
                {statusLine}
            </span>
        </section>
    );
}
