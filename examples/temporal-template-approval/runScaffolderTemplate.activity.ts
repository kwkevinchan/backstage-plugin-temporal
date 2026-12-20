/*
 * @deprecated Prefer `spec.scaffolderExecution: in-process` with
 * `@kwkevinchan/backstage-plugin-temporal-backend-module-scaffolder-worker`,
 * which executes embedded `scaffolder:` blocks directly inside Backstage
 * without hidden execution templates or static `externalAccess` tokens.
 *
 * Reference Temporal Worker activities for invoking a hidden internal-only
 * Backstage Scaffolder execution template from a Zigflow / Temporal workflow.
 *
 * Pattern A (no deduplication table required):
 * 1. `startScaffolderTask` issues POST /api/scaffolder/v2/tasks with a
 *    Backstage static external-access service token and MUST be invoked with
 *    `retry: { maximumAttempts: 1 }` so transient timeouts never create
 *    duplicate repositories or tasks.
 * 2. `pollScaffolderTask` polls read-only GET /api/scaffolder/v2/tasks/:taskId
 *    with Temporal activity heartbeats until completion and returns
 *    `task.output` so downstream workflow steps can pass values via
 *    `export: as:`.
 */

import { Context } from '@temporalio/activity';
import { ApplicationFailure } from '@temporalio/common';

export interface RunScaffolderTemplateInput {
  templateRef: string;
  values: Record<string, unknown>;
}

export interface ScaffolderTaskResult {
  taskId: string;
  status: string;
  output?: Record<string, unknown>;
}

const BACKSTAGE_BASE_URL =
  process.env.BACKSTAGE_BACKEND_URL ?? 'http://localhost:7007';
const BACKSTAGE_SERVICE_TOKEN = process.env.BACKSTAGE_SERVICE_TOKEN ?? '';

function authHeaders(): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    ...(BACKSTAGE_SERVICE_TOKEN
      ? { Authorization: `Bearer ${BACKSTAGE_SERVICE_TOKEN}` }
      : {}),
  };
}

/**
 * Starts a hidden Scaffolder execution template and returns its `taskId`.
 * Configure this activity with `retry: { maximumAttempts: 1 }`.
 */
export async function startScaffolderTask(
  input: RunScaffolderTemplateInput,
): Promise<string> {
  const res = await fetch(`${BACKSTAGE_BASE_URL}/api/scaffolder/v2/tasks`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({
      templateRef: input.templateRef,
      values: input.values,
    }),
  });
  if (!res.ok) {
    throw new Error(
      `Failed to start Scaffolder task for ${input.templateRef}: HTTP ${res.status}`,
    );
  }
  const body = (await res.json()) as { id: string };
  return body.id;
}

/**
 * Polls read-only GET /api/scaffolder/v2/tasks/:taskId with heartbeats until
 * the task reaches a terminal status, returning its `output`.
 */
export async function pollScaffolderTask(
  taskId: string,
  pollIntervalMs: number = 3000,
): Promise<ScaffolderTaskResult> {
  const ctx = Context.current();
  for (;;) {
    ctx.heartbeat({ taskId });
    const res = await fetch(
      `${BACKSTAGE_BASE_URL}/api/scaffolder/v2/tasks/${encodeURIComponent(
        taskId,
      )}`,
      { headers: authHeaders() },
    );
    if (!res.ok) {
      throw new Error(
        `Failed to read Scaffolder task ${taskId}: HTTP ${res.status}`,
      );
    }
    const task = (await res.json()) as {
      id: string;
      status: string;
      output?: Record<string, unknown>;
    };
    if (task.status === 'completed') {
      return { taskId: task.id, status: task.status, output: task.output };
    }
    if (task.status === 'failed' || task.status === 'cancelled') {
      throw new Error(
        `Scaffolder task ${taskId} ended with status "${task.status}"`,
      );
    }
    await ctx.sleep(pollIntervalMs);
  }
}

/**
 * Convenience wrapper for Zigflow `call: activity -> runScaffolderTemplate`.
 *
 * Because Zigflow calls this single activity without a per-task retry policy,
 * every failure is wrapped in `ApplicationFailure.nonRetryable` so Temporal
 * never re-runs `startScaffolderTask` and creates duplicate Scaffolder tasks.
 * When writing custom TypeScript workflows, prefer calling
 * `startScaffolderTask` (with `maximumAttempts: 1`) followed by a retryable
 * `pollScaffolderTask`.
 */
export async function runScaffolderTemplate(
  input: RunScaffolderTemplateInput,
): Promise<Record<string, unknown>> {
  try {
    const taskId = await startScaffolderTask(input);
    const result = await pollScaffolderTask(taskId);
    return result.output ?? {};
  } catch (err) {
    if (err instanceof ApplicationFailure && err.nonRetryable) {
      throw err;
    }
    throw ApplicationFailure.nonRetryable(
      err instanceof Error ? err.message : String(err),
      'ScaffolderTemplateFailed',
    );
  }
}
