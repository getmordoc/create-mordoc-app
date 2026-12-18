/*
 * Serves a built Mordoc site the way a static host does, for the browser
 * tests.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

// Mordoc writes each page to its own `index.html` (`/lore` →
// `lore/index.html`), which a static host serves with or without a slash at
// the end. `vite preview` serves the home page for an address without one, so
// it can't be used here. The same server as in the browser tests of the
// mordoc repository, as a function, so the setup can stop it.

import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import path from 'node:path';

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.wasm': 'application/wasm',
};

function isFile(filePath: string): boolean {
  return statSync(filePath, { throwIfNoEntry: false })?.isFile() ?? false;
}

/** Decodes a URL path, or returns null when it is malformed, such as `/%E0%A4%A`. */
function decodePath(urlPath: string): string | null {
  try {
    return decodeURIComponent(urlPath);
  } catch {
    return null;
  }
}

/** The file in `root` a static host serves for a URL path, or null when there is none. */
function fileFor(root: string, urlPath: string): string | null {
  const decoded = decodePath(urlPath);
  if (decoded === null) return null;
  const filePath = path.join(root, decoded);
  // A path such as `/../secret` must not leave the site's folder.
  if (filePath !== root && !filePath.startsWith(root + path.sep)) return null;
  if (isFile(filePath)) return filePath;
  const pageIndex = path.join(filePath, 'index.html');
  return isFile(pageIndex) ? pageIndex : null;
}

/**
 * Serves the folder `root` at `host` and `port`, and gives a function that
 * stops the server. With `127.0.0.1` as the host, only this machine can reach
 * the server, not others on the same network.
 */
export function serve(root: string, host: string, port: number): Promise<() => Promise<void>> {
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url ?? '/', 'http://localhost');
    const filePath = fileFor(root, pathname);
    if (!filePath) {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
      return;
    }
    const contentType =
      CONTENT_TYPES[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream';
    response.writeHead(200, { 'Content-Type': contentType });
    createReadStream(filePath).pipe(response);
  });
  const stop = () =>
    new Promise<void>((resolve, reject) => {
      // The browser keeps connections open, which would keep the server from stopping.
      server.closeAllConnections();
      server.close((error) => (error ? reject(error) : resolve()));
    });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve(stop));
  });
}
