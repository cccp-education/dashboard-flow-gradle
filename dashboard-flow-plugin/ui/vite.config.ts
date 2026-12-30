import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// DSH-BOUNDARY-5b — multi-page Vite build (graph explorer + structural diff).
// `base: './'` keeps every asset URL relative so GitHub Pages subpaths work.
export default defineConfig({
    base: './',
    plugins: [react()],
    build: {
        outDir: 'dist',
        emptyOutDir: true,
        rollupOptions: {
            input: {
                main: 'index.html',
                diff: 'diff.html',
            },
        },
    },
});
