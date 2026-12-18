/*
 * Creates and builds sites with the `create-mordoc-app` command, as a user
 * does, for the tests of the command, the build and the browser.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** The root folder of this repository. */
export const repositoryRoot = fileURLToPath(new URL('..', import.meta.url));

/** The name of the site that the tests create. */
export const SITE_NAME = 'my-docs';

/**
 * A reported problem, as Mordoc prints it: `file:line  level  message`, or
 * `level  message` for a problem that isn't about one file. The same pattern
 * as in the build tests of the mordoc repository.
 */
const PROBLEM_LINE = /^(?:\S+ {2})?(?:debug|info|warning|error|critical) {2}.+$/;

export interface CommandResult {
  exitCode: number | null;
  /** What the command printed on its standard output. */
  stdout: string;
  /** What the command printed, standard output first. */
  output: string;
}

export interface BuildResult extends CommandResult {
  problems: string[];
}

/** Runs a command and collects what it printed. */
export function run(command: string, args: string[], cwd: string): CommandResult {
  const result = spawnSync(command, args, { cwd, encoding: 'utf-8' });
  // The command could not start at all, so there is no output to check.
  if (result.error) throw result.error;
  return {
    exitCode: result.status,
    stdout: result.stdout,
    output: `${result.stdout}\n${result.stderr}`,
  };
}

/**
 * Makes a new, empty folder in the temporary folder of the operating system.
 * Gives its real path: on macOS the temporary folder is a link. The caller
 * removes it with `removeFolder`.
 */
export const makeTemporaryFolder = (): string =>
  realpathSync(mkdtempSync(path.join(tmpdir(), 'create-mordoc-app-')));

/** Removes a folder and everything in it. */
export const removeFolder = (folder: string): void =>
  rmSync(folder, { recursive: true, force: true });

/**
 * Creates a site in `folder` the way a user does with `npx create-mordoc-app`:
 * from the packed package, which holds only the files that npm publishes.
 */
export function createSite(folder: string): CommandResult & { siteDir: string } {
  const pack = run('npm', ['pack', '--json', '--pack-destination', folder], repositoryRoot);
  if (pack.exitCode !== 0) throw new Error(`npm pack failed:\n${pack.output}`);
  // The name of the packed file comes from the JSON, because npm can print a notice after it.
  const packed: string = JSON.parse(pack.stdout)[0].filename;
  const result = run(
    'npm',
    ['exec', '--yes', `--package=./${packed}`, '--', 'create-mordoc-app', SITE_NAME],
    folder,
  );
  return { ...result, siteDir: path.join(folder, SITE_NAME) };
}

/** Builds the site in `siteDir` with `npm run build` and collects the reported problems. */
export function buildSite(siteDir: string): BuildResult {
  const result = run('npm', ['run', 'build'], siteDir);
  const problems = result.output
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => PROBLEM_LINE.test(line));
  return { ...result, problems };
}

/**
 * The address of the page of each Markdown file in the template, such as `/`
 * for `index.md` and `/lore` for `lore.md`.
 */
export function contentPages(): string[] {
  return readdirSync(path.join(repositoryRoot, 'template', 'content', 'en'))
    .filter((file) => file.endsWith('.md'))
    .map((file) => path.basename(file, '.md'))
    .map((name) => (name === 'index' ? '/' : `/${name.toLowerCase()}`))
    .sort();
}

/** The built file of a page address: `index.html` for `/`, `lore/index.html` for `/lore`. */
export const builtFileOf = (page: string): string => path.join(page.slice(1), 'index.html');
