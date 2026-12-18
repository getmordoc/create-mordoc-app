/*
 * Tests that the `create-mordoc-app` command stops with an error, and creates
 * nothing, when it can't create a site.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { type TestContext, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { makeTemporaryFolder, removeFolder, repositoryRoot, run, SITE_NAME } from '../sites.ts';

// The command stops before it uses npm, so these tests run it from the
// repository instead of from the packed package.
const command = path.join(repositoryRoot, 'bin', 'create.js');

/** A temporary folder for one test, which is removed when the test ends. */
function folderForTest(t: TestContext): string {
  const folder = makeTemporaryFolder();
  t.after(() => removeFolder(folder));
  return folder;
}

test('without a project name, the command stops, shows how to use it and creates nothing', (t) => {
  const folder = folderForTest(t);

  const { exitCode, output } = run(process.execPath, [command], folder);

  assert.equal(exitCode, 1, `The command printed:\n${output}`);
  assert.match(output, /npx create-mordoc-app my-docs/);
  assert.deepEqual(readdirSync(folder), []);
});

test('with a folder that already exists, the command stops and leaves the folder unchanged', (t) => {
  const folder = folderForTest(t);
  const existing = path.join(folder, SITE_NAME);
  mkdirSync(existing);
  writeFileSync(path.join(existing, 'notes.md'), 'Notes that must stay.\n');

  const { exitCode, output } = run(process.execPath, [command, SITE_NAME], folder);

  assert.equal(exitCode, 1, `The command printed:\n${output}`);
  assert.match(output, /directory "my-docs" already exists/);
  assert.deepEqual(readdirSync(existing), ['notes.md']);
  assert.equal(readFileSync(path.join(existing, 'notes.md'), 'utf-8'), 'Notes that must stay.\n');
});
