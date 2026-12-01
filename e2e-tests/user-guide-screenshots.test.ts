/*
 * Copyright 2026 The backstage-plugin-temporal Authors
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, Page, test } from '@playwright/test';

/**
 * Deterministic 1920 x 1080 light-theme screenshot capture for the user guide.
 *
 * Run against the same Temporal + Backstage + example-worker environment used
 * by the Playwright smoke tests:
 *
 *   CAPTURE_USER_GUIDE_SCREENSHOTS=1 SMOKE_APP=app yarn test:e2e e2e-tests/user-guide-screenshots.test.ts
 *
 * Output directory defaults to `docs/images/user-guide` (override with
 * `USER_GUIDE_SHOT_DIR`). Numbered callouts are layered as separate SVG
 * overlays rather than baked into the PNGs.
 */

const enabled = Boolean(process.env.CAPTURE_USER_GUIDE_SCREENSHOTS);
const outDir =
  process.env.USER_GUIDE_SHOT_DIR ?? join('docs', 'images', 'user-guide');

test.skip(!enabled, 'CAPTURE_USER_GUIDE_SCREENSHOTS is not set');

test.use({
  viewport: { width: 1920, height: 1080 },
  colorScheme: 'light',
});

function entityTab(page: Page, name: string) {
  return page
    .getByRole('tab', { name, exact: true })
    .or(
      page
        .getByRole('link', { name, exact: true })
        .and(page.locator('[href*="/catalog/"]')),
    )
    .first();
}

async function signIn(page: Page) {
  await page.goto('/');
  const enter = page.getByRole('button', { name: 'Enter' });
  await expect(enter).toBeVisible();
  await enter.click();
  await page.waitForURL(/\/catalog|\/$/);
}

async function graphSettled(page: Page) {
  let last = '';
  await expect
    .poll(async () => {
      const now = await page.evaluate(() => {
        const viewport = document.querySelector('.react-flow__viewport');
        const nodes = [...document.querySelectorAll('.react-flow__node')].map(
          n => (n as HTMLElement).style.transform,
        );
        return `${
          viewport ? getComputedStyle(viewport).transform : ''
        }|${nodes}`;
      });
      const same = now === last;
      last = now;
      return same;
    })
    .toBe(true);
}

async function capture(page: Page, name: string) {
  mkdirSync(outDir, { recursive: true });
  await page.screenshot({
    path: join(outDir, `${name}.png`),
    fullPage: false,
  });
}

test('captures core user guide screens at 1920x1080 light theme', async ({
  page,
}) => {
  await signIn(page);

  // Task 01 / 05: Standalone Temporal page
  await page.goto('/temporal');
  await expect(page.getByRole('heading', { name: 'Temporal' })).toBeVisible();
  await capture(page, 'ug-01-temporal-page');

  // Task 00 / 05 / 06: Entity Temporal tab (example-orders)
  await page.goto('/catalog/default/component/example-orders');
  await entityTab(page, 'Temporal').click();
  await expect(page.getByText('Workflow executions')).toBeVisible();
  await capture(page, 'ug-00-entity-tab');

  // Task 02 / 05: TemporalWorkflow entity Overview
  await page.goto('/catalog/default/temporalworkflow/example-order-workflow');
  await expect(page.getByText('Workflow type')).toBeVisible();
  await capture(page, 'ug-05-workflow-entity');

  // Task 07: Failed payment workflow graph + step drawer
  await page.goto('/catalog/default/component/example-orders/temporal');
  const failedLink = page
    .getByRole('link', { name: /example-payment-/ })
    .first();
  await expect(failedLink).toBeVisible();
  await failedLink.click();
  await expect(page.getByTestId('workflow-graph')).toBeVisible();
  await graphSettled(page);
  await page
    .getByTestId('workflow-graph')
    .getByRole('button', { name: /chargeCard/ })
    .first()
    .click();
  await capture(page, 'ug-07-details-graph');

  // Task 08: Timeline tab
  await page.getByRole('tab', { name: 'Timeline' }).click();
  await expect(page.getByTestId('workflow-timeline')).toBeVisible();
  await capture(page, 'ug-08-timeline');

  // Task 13: Agent workflow LLM graph + panel
  await page.goto('/catalog/default/component/example-orders/temporal');
  const agentLink = page.getByRole('link', { name: /example-agent-/ }).first();
  if (await agentLink.isVisible()) {
    await agentLink.click();
    await expect(page.getByTestId('workflow-graph')).toBeVisible();
    await graphSettled(page);
    await capture(page, 'ug-13-llm-graph');

    await page
      .getByTestId('workflow-graph')
      .getByRole('button', { name: /^Model call/ })
      .first()
      .click();
    await expect(page.getByText('Usage')).toBeVisible();
    await capture(page, 'ug-13-llm-panel');
  }

  // Task 15: Zigflow YAML Definition tab (when Zigflow run exists)
  await page.goto(
    '/catalog/default/temporalworkflow/example-yaml-order-workflow/definition',
  );
  const definitionHeading = page.getByText(/order-fulfillment\.yaml/);
  if (await definitionHeading.isVisible()) {
    await graphSettled(page);
    await capture(page, 'ug-15-definition');
  }
});
