/*
 * The settings of the browser tests in `test/e2e/`.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'test/e2e',
  testMatch: '**/*.spec.ts',
  // Creates, builds and serves a site from the packed package, as a user gets
  // it, at the `baseURL` below. This file imports nothing from `test/`,
  // because Playwright loads it as CommonJS and the tests are ES modules.
  globalSetup: './test/e2e/global-setup.ts',
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://127.0.0.1:4173',
  },
});
