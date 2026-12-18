/*
 * Tests that the `create-mordoc-app` command creates a complete site from the
 * packed package, and that the site builds without reporting a problem.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import {
  type BuildResult,
  buildSite,
  builtFileOf,
  type CommandResult,
  contentPages,
  createSite,
  makeTemporaryFolder,
  removeFolder,
} from '../sites.ts';

// Creating and building a site installs mordoc from npm, so all tests share one site.
const folder = makeTemporaryFolder();
after(() => removeFolder(folder));

let created: CommandResult & { siteDir: string };
let built: BuildResult;

before(() => {
  created = createSite(folder);
  // Without a created site there is nothing to build; the first test reports why.
  if (created.exitCode === 0) built = buildSite(created.siteDir);
});

test('the command creates the site without an error', () => {
  assert.equal(created.exitCode, 0, `The command printed:\n${created.output}`);
});

test('the site has its settings, the template folders and mordoc', () => {
  for (const file of [
    'package.json',
    '.gitignore',
    '.nvmrc',
    'config',
    'content',
    'public',
    'node_modules/mordoc',
  ]) {
    assert.ok(existsSync(path.join(created.siteDir, file)), `The site has no ${file}`);
  }
});

test('the site builds without reporting a problem', () => {
  assert.ok(built, 'The site was not built, because the command failed');
  assert.deepEqual(built.problems, [], `The build printed:\n${built.output}`);
  assert.equal(built.exitCode, 0, `The build printed:\n${built.output}`);
});

test('the built site has a page for each page in the template', () => {
  for (const page of contentPages()) {
    const file = path.join(created.siteDir, 'dist', builtFileOf(page));
    assert.ok(existsSync(file), `The built site has no page for ${page}`);
  }
});
