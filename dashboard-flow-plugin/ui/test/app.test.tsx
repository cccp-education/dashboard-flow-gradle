import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

vi.mock('@xyflow/react', () => ({
    ReactFlow: ({ nodes }: { nodes: unknown[] }) => <div data-testid="flow">{nodes.length}</div>,
    Background: () => null,
    Controls: () => null,
    MiniMap: () => null,
}));

import App from '../src/app/App';

afterEach(() => {
    cleanup();
});

const fixtureUrl = (name: string) => resolve(process.cwd(), 'fixtures', name);

function loadFixtures() {
    const graph = JSON.parse(readFileSync(fixtureUrl('graph.sample.json'), 'utf8'));
    const overlay = JSON.parse(readFileSync(fixtureUrl('dashboard-data.sample.json'), 'utf8'));
    return Promise.resolve({ graph, overlay });
}

describe('App (React Flow shell)', () => {
    test('renders filters, capped graph and filters through search', async () => {
        render(<App loadData={loadFixtures} maxNodes={2} />);

        await screen.findByTestId('graph-canvas');
        expect(screen.getByTestId('flow').textContent).toBe('2');
        expect(screen.getByTestId('status-line').textContent).toContain('2 shown / 4 filtered / 4 total');
        expect(screen.getByTestId('status-line').textContent).toContain('(capped at 2)');

        fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'app.js' } });
        await waitFor(() => {
            expect(screen.getByTestId('status-line').textContent).toContain('1 shown / 1 filtered / 4 total');
        });
        expect(screen.getByTestId('flow').textContent).toBe('1');
    });

    test('shows a readable error state when data is unavailable', async () => {
        render(<App loadData={() => Promise.reject(new Error('HTTP 404'))} maxNodes={10} />);

        await screen.findByText(/Data unavailable/);
        expect(screen.getByText(/Data unavailable/).textContent).toContain('HTTP 404');
    });
});
