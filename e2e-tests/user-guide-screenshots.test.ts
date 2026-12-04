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

import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, Locator, Page, test } from '@playwright/test';

/**
 * Deterministic 1920 x 1080 light-theme screenshot capture for the user guide.
 *
 * Run against the same Temporal + Backstage + example-worker environment used
 * by the Playwright smoke tests:
 *
 *   APP_CONFIG_temporal_control_pauseEnabled=true \
 *   CAPTURE_USER_GUIDE_SCREENSHOTS=1 SMOKE_APP=app yarn test:e2e e2e-tests/user-guide-screenshots.test.ts
 *
 * `temporal.control.pauseEnabled` shows the Pause button (tasks 3 and 11).
 * Screens whose data the example worker does not make (a schedule, an Event
 * Groups run, a payload the plugin cannot decode, a run decoded by a Codec
 * Server) are skipped when that data is not there;
 * `scripts/update-user-guide-overlays.mjs` then reports the missing images.
 * The decoded step panel (task 17) needs `yarn workspace example-worker codec`
 * and `APP_CONFIG_temporal_codec_endpoint=http://localhost:8888`. The ticket
 * workflow the script starts is terminated at the end of the run.
 *
 * Output directory defaults to `docs/images/user-guide` (override with
 * `USER_GUIDE_SHOT_DIR`). Numbered callouts are layered as separate SVG
 * overlays rather than baked into the PNGs.
 *
 * When `USER_GUIDE_BOXES=1`, bounding boxes of the controls each step refers
 * to are written to `USER_GUIDE_BOXES_PATH` (default `/tmp/user-guide-boxes.json`).
 */

const enabled = Boolean(process.env.CAPTURE_USER_GUIDE_SCREENSHOTS);
const outDir =
  process.env.USER_GUIDE_SHOT_DIR ?? join('docs', 'images', 'user-guide');
// High enough that small UI text stays sharp in the overlays.
const JPEG_QUALITY = 85;
const boxesEnabled = Boolean(process.env.USER_GUIDE_BOXES);
const boxesPath =
  process.env.USER_GUIDE_BOXES_PATH ?? '/tmp/user-guide-boxes.json';

test.skip(!enabled, 'CAPTURE_USER_GUIDE_SCREENSHOTS is not set');

// Remove screenshots of an earlier run, so that a slot this run skips (its
// data is missing) is reported as missing by the overlay script instead of
// keeping an old image.
test.beforeAll(() => {
  if (!enabled) return;
  mkdirSync(outDir, { recursive: true });
  for (const file of readdirSync(outDir)) {
    if (/^ug-.*\.jpg$/.test(file)) rmSync(join(outDir, file));
  }
});

test.use({
  viewport: { width: 1920, height: 1080 },
  colorScheme: 'light',
  reducedMotion: 'reduce',
});

const DISABLE_MOTION_CSS = `
*, *::before, *::after {
  transition: none !important;
  animation: none !important;
  caret-color: transparent !important;
}
`;

type BoxMap = Record<
  string,
  { x: number; y: number; width: number; height: number }
>;
const slotBoxes: Record<string, BoxMap> = {};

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

function table(page: Page, name: string) {
  return page
    .getByRole('grid', { name, exact: true })
    .or(page.getByRole('table', { name, exact: true }))
    .first();
}

function dialog(page: Page) {
  return page.getByRole('dialog');
}

function temporalNav(page: Page) {
  return page
    .getByRole('link', { name: 'Temporal', exact: true })
    .and(page.locator(':not([href*="/catalog/"])'))
    .first();
}

async function signIn(page: Page) {
  await page.addInitScript(() => {
    document.documentElement.style.setProperty(
      '--webkit-font-smoothing',
      'none',
    );
  });
  await page.goto('/');
  const enter = page.getByRole('button', { name: 'Enter' });
  await expect(enter).toBeVisible();
  await enter.click();
  await page.waitForURL(/\/catalog|\/$/);
  await page.addStyleTag({ content: DISABLE_MOTION_CSS });
}

async function graphSettled(page: Page) {
  let last = '';
  try {
    await expect
      .poll(
        async () => {
          const now = await page.evaluate(() => {
            const viewport = document.querySelector('.react-flow__viewport');
            const nodes = [
              ...document.querySelectorAll('.react-flow__node'),
            ].map(n => (n as HTMLElement).style.transform);
            return `${
              viewport ? getComputedStyle(viewport).transform : ''
            }|${nodes}`;
          });
          const same = now === last;
          last = now;
          return same;
        },
        { timeout: 20_000 },
      )
      .toBe(true);
  } catch {
    // Capture even if the graph is still easing.
  }
}

async function waitForNoProgress(page: Page) {
  await expect(page.locator('.MuiSkeleton-root')).toHaveCount(0);
}

async function isSoonVisible(locator: Locator, timeout = 15_000) {
  try {
    await expect(locator).toBeVisible({ timeout });
    return true;
  } catch {
    return false;
  }
}

async function recordBoxes(slot: string, named: Record<string, Locator>) {
  if (!boxesEnabled) return;
  mkdirSync(join(boxesPath, '..'), { recursive: true });
  const boxes: BoxMap = {};
  for (const [name, locator] of Object.entries(named)) {
    if ((await locator.count()) === 0) continue;
    const box = await locator.first().boundingBox();
    if (box) boxes[name] = box;
  }
  slotBoxes[slot] = boxes;
  writeFileSync(boxesPath, JSON.stringify(slotBoxes, null, 2));
}

async function capture(page: Page, name: string) {
  mkdirSync(outDir, { recursive: true });
  await page.screenshot({
    path: join(outDir, `${name}.jpg`),
    type: 'jpeg',
    quality: JPEG_QUALITY,
    fullPage: false,
    animations: 'disabled',
    caret: 'hide',
  });
}

async function openEntityTemporal(page: Page, name: string) {
  await page.goto(`/catalog/default/component/${name}`);
  await entityTab(page, 'Temporal').click();
  await expect(
    page.getByRole('heading', { name: 'Workflow executions' }),
  ).toBeVisible({ timeout: 120_000 });
  await waitForNoProgress(page);
  return table(page, 'Workflow executions');
}

async function openRunByType(page: Page, workflowType: string) {
  const runs = table(page, 'Workflow executions');
  const row = runs.getByRole('row').filter({ hasText: workflowType }).first();
  await expect(row).toBeVisible({ timeout: 120_000 });
  await row.scrollIntoViewIfNeeded();
  await row.getByRole('link').first().click();
  await expect(page.getByTestId('workflow-graph')).toBeVisible({
    timeout: 60_000,
  });
  await graphSettled(page);
}

async function openExecutionsTab(page: Page) {
  await page.getByRole('tab', { name: 'Executions', exact: true }).click();
}

async function closeDialog(page: Page) {
  const box = dialog(page);
  const close = box.getByRole('button', { name: 'Close', exact: true }).last();
  const keep = box.getByRole('button', { name: 'Keep running', exact: true });
  if (await close.isVisible()) {
    await close.click();
  } else if (await keep.isVisible()) {
    await keep.click();
  } else {
    await page.keyboard.press('Escape');
  }
  await expect(box).toHaveCount(0);
}

async function fillMessage(
  page: Page,
  button: string,
  field: string,
  name: string,
  args: string | { field: string; value: string },
) {
  await page.getByRole('button', { name: button, exact: true }).click();
  const nameField = dialog(page).getByRole('combobox', { name: field });
  await expect(nameField).toBeVisible();
  await expect(nameField).not.toHaveValue('');
  await nameField.fill(name);
  await nameField.press('Tab');
  if (typeof args === 'string') {
    await dialog(page)
      .getByRole('textbox', { name: 'Arguments (JSON)' })
      .fill(args);
  } else {
    await dialog(page)
      .getByTestId('message-form')
      .getByRole('textbox', { name: args.field })
      .fill(args.value);
  }
}

async function startTicket(page: Page, workflowId: string) {
  await page.goto('/catalog/default/temporalworkflow/example-ticket-workflow');
  const tab = entityTab(page, 'Temporal');
  await expect(tab).toBeVisible({ timeout: 120_000 });
  await tab.click();
  await page.getByRole('button', { name: 'Start workflow' }).click();
  const input = dialog(page).getByRole('textbox', { name: 'Input (JSON)' });
  await expect(input).toHaveValue(/Printer is out of paper/);
  await dialog(page)
    .getByRole('textbox', { name: 'Workflow ID' })
    .fill(workflowId);
  await dialog(page)
    .getByRole('button', { name: 'Start', exact: true })
    .click();
  await expect(page).toHaveURL(new RegExp(`/workflows/${workflowId}/runs/`));
  await expect(page.getByTestId('workflow-summary')).toContainText('Running');
}

test('captures every user guide screen at 1920x1080 light theme', async ({
  page,
}) => {
  test.setTimeout(600_000);
  await signIn(page);

  // ug-01 / ug-05-temporal-page: standalone Temporal page
  await page.goto('/temporal');
  await expect(page.getByRole('heading', { name: 'Temporal' })).toBeVisible({
    timeout: 120_000,
  });
  await expect(page.getByTestId('overview-counts').first()).toBeVisible({
    timeout: 60_000,
  });
  await waitForNoProgress(page);
  await recordBoxes('ug-01-temporal-page', {
    nav: temporalNav(page),
    heading: page.getByRole('heading', { name: 'Temporal' }),
    workflowsTab: page.getByRole('tab', { name: 'Workflows', exact: true }),
    executionsTab: page.getByRole('tab', { name: 'Executions', exact: true }),
  });
  await capture(page, 'ug-01-temporal-page');

  await openExecutionsTab(page);
  await expect(table(page, 'Workflow executions')).toBeVisible();
  await expect(page.getByTestId('workflow-progress').first()).toBeVisible({
    timeout: 30_000,
  });
  await waitForNoProgress(page);
  await recordBoxes('ug-05-temporal-page', {
    nav: temporalNav(page),
    workflowsTab: page.getByRole('tab', { name: 'Workflows', exact: true }),
    executionsTab: page.getByRole('tab', { name: 'Executions', exact: true }),
    executions: table(page, 'Workflow executions'),
  });
  await capture(page, 'ug-05-temporal-page');

  // ug-06: find a workflow with filters on the Executions tab
  await page
    .getByRole('textbox', { name: 'Workflow ID starts with' })
    .fill('example-payment-');
  await page
    .getByRole('textbox', { name: 'Workflow type' })
    .fill('paymentWorkflow');
  await page.getByRole('button', { name: 'Search' }).click();
  const filtered = table(page, 'Workflow executions');
  await expect(
    filtered.getByRole('row').filter({ hasText: 'paymentWorkflow' }).first(),
  ).toBeVisible();
  await waitForNoProgress(page);
  await recordBoxes('ug-06-find-workflow', {
    idPrefix: page.getByRole('textbox', { name: 'Workflow ID starts with' }),
    workflowType: page.getByRole('textbox', { name: 'Workflow type' }),
    status: page.getByLabel('Status', { exact: true }),
    allRuns: page.getByRole('switch', { name: 'Show all runs' }),
    search: page.getByRole('button', { name: 'Search' }),
    row: filtered
      .getByRole('row')
      .filter({ hasText: 'paymentWorkflow' })
      .first(),
  });
  await capture(page, 'ug-06-find-workflow');

  // ug-00 / ug-05-entity-tab: Example orders Temporal tab
  const orders = await openEntityTemporal(page, 'example-orders');
  await expect(orders.getByText('paymentWorkflow').first()).toBeVisible();
  await expect(page.getByTestId('workflow-progress').first()).toContainText(
    /Failed|Completed|Running|Waiting/,
    { timeout: 30_000 },
  );
  await recordBoxes('ug-00-entity-tab', {
    temporalTab: entityTab(page, 'Temporal'),
    heading: page.getByRole('heading', { name: 'Workflow executions' }),
    executions: orders,
  });
  await capture(page, 'ug-00-entity-tab');
  await recordBoxes('ug-05-entity-tab', {
    temporalTab: entityTab(page, 'Temporal'),
    heading: page.getByRole('heading', { name: 'Workflow executions' }),
    executions: orders,
    schedules: page.getByRole('heading', { name: 'Schedules' }),
  });
  await capture(page, 'ug-05-entity-tab');

  // ug-02: mapping result — checkout merges TemporalWorkflow dependsOn
  await openEntityTemporal(page, 'example-checkout');
  const types = table(page, 'Workflow types');
  await expect(types).toBeVisible();
  await recordBoxes('ug-02-entity-mapping', {
    temporalTab: entityTab(page, 'Temporal'),
    workflowTypes: types,
    executions: table(page, 'Workflow executions'),
  });
  await capture(page, 'ug-02-entity-mapping');

  // ug-05-workflow-entity: TemporalWorkflow overview
  await page.goto('/catalog/default/temporalworkflow/example-order-workflow');
  await expect(
    page.getByRole('heading', { name: 'Workflow type', exact: true }),
  ).toBeVisible({
    timeout: 60_000,
  });
  await waitForNoProgress(page);
  await recordBoxes('ug-05-workflow-entity', {
    heading: page.getByRole('heading', { name: 'Workflow type', exact: true }),
    openUi: page.getByRole('link', { name: /Open in Temporal UI/ }).first(),
  });
  await capture(page, 'ug-05-workflow-entity');

  // ug-07 / ug-05-workflow-detail: failed payment graph + step panel
  await openEntityTemporal(page, 'example-orders');
  await openRunByType(page, 'paymentWorkflow');
  await expect(page.getByTestId('workflow-current')).toContainText(
    'chargeCard',
  );
  await page
    .getByTestId('workflow-graph')
    .getByRole('button', { name: /chargeCard/ })
    .first()
    .click();
  const drawer = page.getByTestId('step-drawer');
  await expect(drawer).toBeVisible();
  await graphSettled(page);
  await recordBoxes('ug-05-workflow-detail', {
    summary: page.getByTestId('workflow-summary'),
    graph: page.getByTestId('workflow-graph'),
    drawer,
    stepsTab: page.getByRole('tab', { name: 'Steps' }),
    timelineTab: page.getByRole('tab', { name: 'Timeline' }),
    eventsTab: page.getByRole('tab', { name: 'Events' }),
    detailsTab: page.getByRole('tab', { name: 'Details' }),
  });
  await capture(page, 'ug-05-workflow-detail');
  await recordBoxes('ug-07-details-graph', {
    summary: page.getByTestId('workflow-summary'),
    failedStep: page
      .getByTestId('workflow-graph')
      .getByRole('button', { name: /chargeCard/ })
      .first(),
    drawer,
    error: drawer.getByTestId('step-error'),
  });
  await capture(page, 'ug-07-details-graph');

  // ug-08: Timeline
  await page.getByRole('tab', { name: 'Timeline' }).click();
  const timeline = page.getByTestId('workflow-timeline');
  await expect(timeline).toBeVisible();
  await timeline.scrollIntoViewIfNeeded();
  await waitForNoProgress(page);
  await recordBoxes('ug-08-timeline', {
    timelineTab: page.getByRole('tab', { name: 'Timeline' }),
    timeline: page.getByTestId('workflow-timeline'),
    expand: page.getByRole('button', { name: /Expand groups/ }),
    collapse: page.getByRole('button', { name: /Collapse groups/ }),
  });
  await capture(page, 'ug-08-timeline');

  // ug-03: control buttons on a running workflow
  await openEntityTemporal(page, 'example-orders');
  await openRunByType(page, 'approvalWorkflow');
  await expect(page.getByRole('button', { name: 'Signal…' })).toBeVisible();
  await recordBoxes('ug-03-controls-permissions', {
    signal: page.getByRole('button', { name: 'Signal…' }),
    update: page.getByRole('button', { name: 'Update…' }),
    query: page.getByRole('button', { name: 'Query…' }),
    cancel: page.getByRole('button', { name: 'Cancel', exact: true }),
    terminate: page.getByRole('button', { name: 'Terminate', exact: true }),
    pause: page.getByRole('button', { name: 'Pause', exact: true }),
  });
  await capture(page, 'ug-03-controls-permissions');

  // ug-13: agent workflow LLM graph + panel
  await openEntityTemporal(page, 'example-orders');
  await openRunByType(page, 'agentWorkflow');
  const model = page
    .getByTestId('workflow-graph')
    .getByRole('button', { name: /^Model call fake-reasoner/ })
    .nth(1);
  await expect(model).toBeVisible();
  await recordBoxes('ug-13-llm-graph', {
    graph: page.getByTestId('workflow-graph'),
    model,
    tool: page
      .getByTestId('workflow-graph')
      .getByRole('button', { name: /^Tool call/ })
      .first(),
  });
  await capture(page, 'ug-13-llm-graph');
  await model.click();
  const llmPanel = page.getByTestId('llm-panel');
  await expect(llmPanel).toBeVisible();
  const thinking = page.getByTestId('llm-thinking-details');
  if (await thinking.count()) {
    await thinking.locator('summary').click();
  }
  await expect(page.getByText('Usage')).toBeVisible();
  await graphSettled(page);
  await recordBoxes('ug-13-llm-panel', {
    model,
    panel: llmPanel,
    input: page.getByTestId('llm-input'),
    thinking,
    usage: page.getByTestId('llm-usage'),
  });
  await capture(page, 'ug-13-llm-panel');

  // ug-16-external-storage: reportWorkflow buildReport output
  await openEntityTemporal(page, 'example-orders');
  await openRunByType(page, 'reportWorkflow');
  await page
    .getByTestId('workflow-graph')
    .getByRole('button', { name: /^buildReport/ })
    .click();
  const stored = page.getByTestId('external-payload');
  await expect(stored).toContainText('Stored in External Storage');
  await graphSettled(page);
  await recordBoxes('ug-16-external-storage', {
    step: page
      .getByTestId('workflow-graph')
      .getByRole('button', { name: /^buildReport/ }),
    drawer: page.getByTestId('step-drawer'),
    stored,
    location: stored.getByTestId('external-location'),
    open: stored.getByRole('link', { name: 'Open' }),
  });
  await capture(page, 'ug-16-external-storage');

  // ug-16-undecodable-payload
  await page.goto('/temporal?tab=executions');
  await page
    .getByRole('textbox', { name: 'Workflow ID starts with' })
    .fill('example-encrypted-payload');
  await page.getByRole('button', { name: 'Search' }).click();
  const encRow = table(page, 'Workflow executions')
    .getByRole('row')
    .filter({ hasText: 'example-encrypted-payload' })
    .first();
  if (await isSoonVisible(encRow)) {
    await encRow.getByRole('link').first().click();
    await expect(page.getByTestId('workflow-graph')).toBeVisible();
    await graphSettled(page);
    const start = page
      .getByTestId('workflow-graph')
      .getByRole('button', { name: /^Start/ })
      .first();
    await start.click();
    await expect(page.getByTestId('step-drawer')).toBeVisible();
    await expect(page.getByTestId('step-drawer')).toContainText(
      /Encrypted|undecodable|binary\/encrypted/i,
    );
    await graphSettled(page);
    await recordBoxes('ug-16-undecodable-payload', {
      start,
      drawer: page.getByTestId('step-drawer'),
    });
    await capture(page, 'ug-16-undecodable-payload');
  }

  // ug-17: a step of an encrypted run, decoded by the example Codec Server
  await page.goto('/temporal?tab=executions');
  await page
    .getByRole('textbox', { name: 'Workflow ID starts with' })
    .fill('example-codec-');
  await page.getByRole('button', { name: 'Search' }).click();
  const codecRow = table(page, 'Workflow executions')
    .getByRole('row')
    .filter({ hasText: 'example-codec-' })
    .first();
  if (await isSoonVisible(codecRow)) {
    await codecRow.getByRole('link').first().click();
    await expect(page.getByTestId('workflow-graph')).toBeVisible();
    await graphSettled(page);
    const reserve = page
      .getByTestId('workflow-graph')
      .getByRole('button', { name: /^reserveStock/ })
      .first();
    await reserve.click();
    const codecDrawer = page.getByTestId('step-drawer');
    await expect(codecDrawer).toBeVisible();
    // Without temporal.codec.endpoint the payloads stay encrypted: skip.
    if (await isSoonVisible(codecDrawer.getByText('BOOK-1').first())) {
      await expect(
        codecDrawer.getByText('Decoding payload with codec server...'),
      ).toHaveCount(0);
      await graphSettled(page);
      await recordBoxes('ug-17-codec-decoded', {
        step: reserve,
        drawer: codecDrawer,
        input: codecDrawer.getByTestId('step-input'),
        output: codecDrawer.getByTestId('step-output'),
      });
      await capture(page, 'ug-17-codec-decoded');
    }
  }

  // ug-18: the Approvals page and its drawer, on the example approval run
  await page.goto('/temporal-approvals');
  await expect(page.getByRole('heading', { name: 'Approvals' })).toBeVisible({
    timeout: 120_000,
  });
  const approvalRow = page
    .locator('[data-testid^="approval-row-example-approval-"]')
    .first();
  if (await isSoonVisible(approvalRow, 60_000)) {
    const awaiting = page.getByRole('button', {
      name: /^Awaiting my approval/,
    });
    await awaiting.click();
    await expect(approvalRow).toBeVisible();
    await waitForNoProgress(page);
    await recordBoxes('ug-18-approvals-list', {
      nav: page.getByRole('link', { name: 'Approvals', exact: true }),
      all: page.getByRole('button', { name: /^All pending/ }),
      awaiting,
      initiated: page.getByRole('button', { name: /^Initiated by me/ }),
      search: page.getByRole('searchbox', { name: 'Search approvals' }),
      row: approvalRow,
      review: approvalRow.getByRole('button', { name: 'Review' }),
    });
    await capture(page, 'ug-18-approvals-list');

    await approvalRow.getByRole('button', { name: 'Review' }).click();
    const approvalDrawer = page.getByTestId('approval-drawer');
    await expect(approvalDrawer).toBeVisible();
    // The request summary: the start input of the run.
    await expect(approvalDrawer.getByText('requestId').first()).toBeVisible({
      timeout: 30_000,
    });
    // The Reject form: Reason, and Rejected by filled with the signed-in user.
    await approvalDrawer
      .getByRole('button', { name: 'Reject', exact: true })
      .click();
    await approvalDrawer
      .getByRole('textbox', { name: /Reason/ })
      .fill('The amount is over the team budget');
    await expect(
      approvalDrawer.getByRole('textbox', { name: /Rejected by/ }),
    ).toHaveValue('user:default/guest');
    await recordBoxes('ug-18-approval-drawer', {
      drawer: approvalDrawer,
      approvers: approvalDrawer.getByText('Approvers', { exact: true }),
      summary: approvalDrawer.getByText('Request summary', { exact: true }),
      approve: approvalDrawer.getByRole('button', {
        name: 'Approve',
        exact: true,
      }),
      reject: approvalDrawer.getByRole('button', {
        name: 'Reject',
        exact: true,
      }),
      form: approvalDrawer.getByTestId('message-form'),
      confirm: approvalDrawer.getByRole('button', { name: 'Confirm Reject' }),
    });
    await capture(page, 'ug-18-approval-drawer');
  }

  // ug-09: Event Groups on groupLoop
  await page.goto('/temporal?tab=executions');
  await page
    .getByRole('textbox', { name: 'Workflow ID starts with' })
    .fill('example-event-groups-loop');
  await page.getByRole('button', { name: 'Search' }).click();
  const groupRow = table(page, 'Workflow executions')
    .getByRole('row')
    .filter({ hasText: 'groupLoop' })
    .first();
  if (await isSoonVisible(groupRow)) {
    await groupRow.getByRole('link').first().click();
    await expect(page.getByTestId('workflow-graph')).toBeVisible();
    await graphSettled(page);
    await recordBoxes('ug-09-event-groups', {
      graph: page.getByTestId('workflow-graph'),
      group: page.getByRole('button', { name: /Event group/ }).first(),
    });
    await capture(page, 'ug-09-event-groups');
    await page.getByRole('tab', { name: 'Event Groups' }).click();
    await expect(page.getByTestId('workflow-event-groups')).toBeVisible();
    await recordBoxes('ug-09-event-groups-tab', {
      tab: page.getByRole('tab', { name: 'Event Groups' }),
      list: page.getByTestId('workflow-event-groups'),
    });
    await capture(page, 'ug-09-event-groups-tab');
  }

  // ug-15: Zigflow Definition
  await page.goto(
    '/catalog/default/temporalworkflow/example-yaml-order-workflow',
  );
  await entityTab(page, 'Definition').click();
  await expect(page.getByTestId('definition-yaml')).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.getByTestId('definition-graph')).toBeVisible();
  await graphSettled(page);
  await recordBoxes('ug-15-definition', {
    tab: entityTab(page, 'Definition'),
    yaml: page.getByTestId('definition-yaml'),
    graph: page.getByTestId('definition-graph'),
  });
  await capture(page, 'ug-15-definition');
  await page.getByRole('button', { name: /Show a run/ }).click();
  await page
    .getByRole('option', { name: /Completed · example-yaml-order-/ })
    .first()
    .click();
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await expect(page.getByTestId('definition-legend')).toBeVisible();
  await graphSettled(page);
  await recordBoxes('ug-15-definition-run', {
    showRun: page.getByRole('button', { name: /Show a run/ }),
    openRun: page.getByRole('link', { name: 'Open the run' }),
    graph: page.getByTestId('definition-graph'),
    legend: page.getByTestId('definition-legend'),
  });
  await capture(page, 'ug-15-definition-run');

  // ug-12: schedules
  await openEntityTemporal(page, 'example-orders');
  const schedulesHeading = page.getByRole('heading', { name: 'Schedules' });
  if (await isSoonVisible(schedulesHeading)) {
    await schedulesHeading.scrollIntoViewIfNeeded();
    await recordBoxes('ug-12-schedules-list', {
      heading: schedulesHeading,
      table: page
        .getByRole('grid', { name: /Schedules/ })
        .or(page.getByRole('table', { name: /Schedules/ }))
        .first(),
    });
    await capture(page, 'ug-12-schedules-list');
    const pauseOrResume = page
      .getByRole('button', { name: 'Pause', exact: true })
      .or(page.getByRole('button', { name: 'Resume', exact: true }))
      .first();
    const runNow = page.getByRole('button', { name: 'Run now' }).first();
    if (await isSoonVisible(pauseOrResume)) {
      await pauseOrResume.click();
      await expect(dialog(page)).toBeVisible();
      await recordBoxes('ug-12-schedule-actions', {
        pause: pauseOrResume,
        runNow,
        dialog: dialog(page),
      });
      await capture(page, 'ug-12-schedule-actions');
      await closeDialog(page);
    }
  }

  // ug-10 / ug-11: start a ticket, open dialogs, cancel them
  const ticketId = `ug-ticket-${Date.now().toString(36)}`;
  await startTicket(page, ticketId);

  await fillMessage(page, 'Signal…', 'Signal name', 'addNote', {
    field: 'Note',
    value: 'Checked the paper tray',
  });
  await expect(dialog(page)).toBeVisible();
  await recordBoxes('ug-10-signal-dialog', {
    signal: page.getByRole('button', { name: 'Signal…' }),
    dialog: dialog(page),
    submit: dialog(page).getByRole('button', { name: 'Send signal' }),
  });
  await capture(page, 'ug-10-signal-dialog');
  await closeDialog(page);

  await fillMessage(page, 'Update…', 'Update name', 'setPriority', '["high"]');
  await expect(dialog(page)).toBeVisible();
  await recordBoxes('ug-10-update-dialog', {
    update: page.getByRole('button', { name: 'Update…' }),
    dialog: dialog(page),
    submit: dialog(page).getByRole('button', { name: 'Send update' }),
  });
  await capture(page, 'ug-10-update-dialog');
  await closeDialog(page);

  await fillMessage(page, 'Query…', 'Query name', 'state', '[]');
  await expect(dialog(page)).toBeVisible();
  await recordBoxes('ug-10-query-dialog', {
    query: page.getByRole('button', { name: 'Query…' }),
    dialog: dialog(page),
    submit: dialog(page).getByRole('button', { name: 'Run query' }),
  });
  await capture(page, 'ug-10-query-dialog');
  await closeDialog(page);

  await page.getByRole('button', { name: 'Terminate', exact: true }).click();
  await expect(dialog(page)).toBeVisible();
  await dialog(page)
    .getByRole('textbox', { name: /Reason/ })
    .fill('Duplicate of another ticket');
  await recordBoxes('ug-11-terminate-dialog', {
    terminate: page.getByRole('button', { name: 'Terminate', exact: true }),
    dialog: dialog(page),
    reason: dialog(page).getByRole('textbox', { name: /Reason/ }),
  });
  await capture(page, 'ug-11-terminate-dialog');
  await closeDialog(page);

  const pauseBtn = page.getByRole('button', { name: 'Pause', exact: true });
  if (await pauseBtn.isVisible()) {
    await pauseBtn.click();
    await expect(dialog(page)).toBeVisible();
    const reason = dialog(page).getByRole('textbox', { name: /Reason/ });
    if (await reason.count()) {
      await reason.fill('Waiting for the vendor fix');
    }
    await recordBoxes('ug-11-pause-unpause', {
      pause: pauseBtn,
      dialog: dialog(page),
    });
    await capture(page, 'ug-11-pause-unpause');
    await closeDialog(page);
  }

  // End the ticket so a capture run leaves no running workflow behind.
  await page.getByRole('button', { name: 'Terminate', exact: true }).click();
  await expect(dialog(page)).toBeVisible();
  await dialog(page)
    .getByRole('textbox', { name: /Reason/ })
    .fill('User guide capture finished');
  await dialog(page)
    .getByRole('button', { name: 'Terminate', exact: true })
    .click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByTestId('workflow-summary')).toContainText(
    'Terminated',
    { timeout: 60_000 },
  );

  // ug-11-rerun: completed order workflow
  await openEntityTemporal(page, 'example-orders');
  await openRunByType(page, 'orderWorkflow');
  await page.getByRole('button', { name: 'Rerun' }).click();
  await expect(dialog(page)).toBeVisible();
  await recordBoxes('ug-11-rerun-dialog', {
    rerun: page.getByRole('button', { name: 'Rerun' }),
    dialog: dialog(page),
    confirm: dialog(page).getByRole('button', { name: 'Rerun' }),
  });
  await capture(page, 'ug-11-rerun-dialog');
  await closeDialog(page);

  // ug-14: Scaffolder, when the Create page is installed
  await page.goto('/create');
  const choose = page.getByRole('button', { name: 'Choose' }).first();
  if (await isSoonVisible(choose, 5_000)) {
    const template = page
      .getByRole('heading', { name: /release|Temporal|Start a release/i })
      .first();
    if (await template.count()) {
      await template.click();
    } else {
      await choose.click();
    }
    const picker = page.getByTestId('temporal-workflow-picker');
    if (await isSoonVisible(picker)) {
      await recordBoxes('ug-14-scaffolder-picker', { picker });
      await capture(page, 'ug-14-scaffolder-picker');
    }
  }
});
