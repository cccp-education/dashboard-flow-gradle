#!/usr/bin/env node
/**
 * Zero-dependency static server for local visual inspection of the UI shell.
 * Usage: node serve.js [port]
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';

const root = resolve(new URL('.', import.meta.url).pathname);
const port = Number(process.argv[2]) || 8830;

const types = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.adoc': 'text/plain; charset=utf-8',
};

const server = createServer(async (request, response) => {
    const url = new URL(request.url, `http://127.0.0.1:${port}`);
    const relative = normalize(decodeURIComponent(url.pathname)).replace(/^\/+/, '') || 'index.html';
    const file = resolve(join(root, relative));
    if (!file.startsWith(root)) {
        response.writeHead(403).end('Forbidden');
        return;
    }
    try {
        const body = await readFile(file);
        response.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' });
        response.end(body);
    } catch {
        response.writeHead(404).end('Not found');
    }
});

server.listen(port, '127.0.0.1', () => {
    process.stdout.write(`Brooklin Flow UI: http://127.0.0.1:${port}/?graph=fixtures/graph.sample.json&overlay=fixtures/dashboard-data.sample.json\n`);
});
