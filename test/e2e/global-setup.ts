/*
 * Creates and builds a site before the browser tests, and serves it. The
 * function it returns stops the server and removes the site when the tests
 * have run.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import path from 'node:path';
import type { FullConfig } from '@playwright/test';
import { buildSite, createSite, makeTemporaryFolder, removeFolder } from '../sites.ts';
import { serve } from './serve.ts';

export default async function globalSetup(config: FullConfig): Promise<() => Promise<void>> {
  // The server listens at the address that `playwright.config.ts` gives the browser.
  const baseURL = config.projects[0]?.use.baseURL;
  if (!baseURL) throw new Error('playwright.config.ts has no baseURL');
  const { hostname, port } = new URL(baseURL);
  const folder = makeTemporaryFolder();
  try {
    const created = createSite(folder);
    if (created.exitCode !== 0) {
      throw new Error(`create-mordoc-app failed, so there is no site to test:\n${created.output}`);
    }
    // Problems that don't stop the build are the build tests' to report; the
    // browser tests need only the built site.
    const built = buildSite(created.siteDir);
    if (built.exitCode !== 0) {
      throw new Error(`The build failed, so there is no site to test:\n${built.output}`);
    }
    const stop = await serve(path.join(created.siteDir, 'dist'), hostname, Number(port));
    return async () => {
      try {
        await stop();
      } finally {
        removeFolder(folder);
      }
    };
  } catch (error) {
    removeFolder(folder);
    throw error;
  }
}
