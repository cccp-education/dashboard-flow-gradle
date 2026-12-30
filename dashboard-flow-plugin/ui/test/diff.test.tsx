import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import DiffApp from '../src/app/DiffApp';

const fixtureUrl = (name: string) => resolve(process.cwd(), 'fixtures', name);

const before = JSON.parse(readFileSync(fixtureUrl('graph-before.sample.json'), 'utf8'));
const after = JSON.parse(readFileSync(fixtureUrl('graph-after.sample.json'), 'utf8'));

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe('DiffApp (structural diff view)', () => {
    test('renders counts and sections for sample fixtures', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string) => ({
                ok: true,
                json: async () => (String(url).includes('after') ? after : before),
            })),
        );

        render(<DiffApp />);

        await screen.findByTestId('diff-summary');
        const summary = screen.getByTestId('diff-summary').textContent ?? '';
        expect(summary).toContain('1');
        expect(screen.getByTestId('diff-status').textContent).toBe('diff ready');
        expect(screen.getByText(/Nodes added/)).toBeTruthy();
        expect(screen.getByText(/Nodes changed/)).toBeTruthy();
    });

    test('renders the identical empty state', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => ({ ok: true, json: async () => before })),
        );

        render(<DiffApp />);

        await screen.findByText(/No structural change between the two snapshots/);
        expect(screen.getByTestId('diff-status').textContent).toBe('identical');
    });
});
