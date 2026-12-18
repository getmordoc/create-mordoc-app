/*
 * Tests that every page of a site created from the template works in a
 * browser: it shows its content and images without an error, and the side
 * navigation opens the pages.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test as base, expect } from '@playwright/test';
import { contentPages, repositoryRoot } from '../sites.ts';

const test = base.extend<{ failOnBrowserErrors: undefined }>({
  // A page can look right in its HTML, which was rendered at build time, and
  // still be broken in the browser.
  failOnBrowserErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(`JavaScript error: ${error.message}`));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(`Console error: ${message.text()}`);
      });
      page.on('requestfailed', (request) =>
        errors.push(`Request failed: ${request.url()} (${request.failure()?.errorText})`),
      );
      page.on('response', (response) => {
        if (response.status() >= 400) errors.push(`${response.status()}: ${response.url()}`);
      });
      await use(undefined);
      expect(errors, 'Errors in the browser').toEqual([]);
    },
    { auto: true },
  ],
});

/** The `title` in the front matter of the template's Markdown file of a page. */
function titleOf(page: string): string {
  const file = page === '/' ? 'index.md' : `${page.slice(1)}.md`;
  const markdown = readFileSync(path.join(repositoryRoot, 'template', 'content', 'en', file), 'utf-8');
  const title = markdown.match(/^title:\s*(.+)$/m)?.[1]?.trim();
  if (!title) throw new Error(`template/content/en/${file} has no title`);
  return title;
}

for (const address of contentPages()) {
  test(`the page ${address} shows its content and images without an error`, async ({ page }) => {
    await page.goto(address);

    await expect(page).toHaveTitle(new RegExp(`^${RegExp.escape(titleOf(address))}\\b`));
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('article').first()).not.toBeEmpty();
    // Every image, such as the logo and the icons, has loaded. Background
    // images, such as the hero image, are checked by their responses above.
    await expect
      .poll(() =>
        page
          .locator('img')
          .evaluateAll((images) =>
            (images as HTMLImageElement[])
              .filter((image) => !(image.complete && image.naturalWidth > 0))
              .map((image) => image.src),
          ),
      )
      .toEqual([]);
  });
}

test('each link in the side navigation opens its page', async ({ page }) => {
  // The landing page has no side navigation, so the test starts on the first other page.
  const start = contentPages().find((address) => address !== '/') ?? '/';
  await page.goto(start);
  const sideNavigation = page.getByRole('navigation', { name: 'Side navigation' });
  const links = sideNavigation.getByRole('link');
  await expect(links.first()).toBeVisible();

  const addresses = await links.evaluateAll((elements) =>
    elements.map((link) => new URL((link as HTMLAnchorElement).href).pathname),
  );
  for (const address of addresses) {
    await sideNavigation.locator(`a[href="${address}"]`).click();
    await expect(page).toHaveURL(address);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
});
