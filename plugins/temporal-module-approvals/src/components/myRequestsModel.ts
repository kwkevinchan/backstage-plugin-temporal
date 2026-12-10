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

import { parseEntityRef } from '@backstage/catalog-model';
import type {
  ScaffolderTask,
  ScaffolderTaskOutput,
  ScaffolderTaskStatus,
} from '@backstage/plugin-scaffolder-common';
import type {
  WorkflowProgressResponse,
  WorkflowSummary,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import { workflowLink } from '@kwkevinchan/backstage-plugin-temporal/ui';
import type { ApprovalEntityInfo } from './approvalModel';

export type MyRequestsTab = 'requests' | 'awaiting';
export type MyRequestsStatusFilter = 'all' | 'running';
export type MyRequestRowKind = 'temporal' | 'scaffolder';

/**
 * A Scaffolder task that may also carry evaluated runtime `output` fields
 * (such as `workflowUrl` or `temporalWorkflowUrl`).
 */
export type ScaffolderTaskWithOutput = ScaffolderTask & {
  output?: ScaffolderTaskOutput;
};

export interface ParsedWorkflowUrlRef {
  namespace: string;
  workflowId: string;
  runId?: string;
}

export interface TaskWorkflowLinkHint {
  namespace?: string;
  workflowId?: string;
  runId?: string;
  workflowUrl?: string;
  stepId?: string;
  isTemporalStartTask: boolean;
}

export interface MyRequestRow {
  /** Stable unique row key. */
  id: string;
  /** Whether the row opens a Temporal workflow detail page or a Scaffolder task page. */
  kind: MyRequestRowKind;
  /** Human-readable request name (entity/template title or workflow type). */
  title: string;
  /** Secondary identifier line (workflow ID / type or task ID / template ref). */
  subtitle: string;
  /** Display status label (`Running`, `Completed`, `processing`, etc.). */
  status: string;
  /** True while the underlying workflow or task is still in progress. */
  isActive: boolean;
  /** True when the workflow is currently waiting for an approval decision. */
  isAwaitingApproval: boolean;
  /** Initial stage text before optional live progress is fetched. */
  stage: string;
  /** ISO 8601 start timestamp used for sorting and elapsed duration. */
  startedAt?: string;
  /** ISO 8601 close timestamp when known. */
  endedAt?: string;
  /** Relative or absolute link target opened when the user selects the row. */
  href: string;
  /** Underlying Temporal run when present (including deduplicated TemporalTemplate runs). */
  workflow?: WorkflowSummary;
  /** Underlying Scaffolder task when present (standalone or merged into a Temporal run). */
  scaffolderTask?: ScaffolderTaskWithOutput;
}

const TEMPORAL_WORKFLOW_URL_RE =
  /\/namespaces\/([^/?#]+)\/workflows\/([^/?#]+)(?:\/(?:runs\/)?([^/?#]+))?/;

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/**
 * Extracts `{ namespace, workflowId, runId }` from a Temporal workflow detail
 * URL (relative path or full `http(s)://` URL).
 */
export function parseTemporalWorkflowUrl(
  rawUrl: string | undefined,
): ParsedWorkflowUrlRef | undefined {
  if (!rawUrl || typeof rawUrl !== 'string') return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;
  let pathname = trimmed;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      pathname = new URL(trimmed).pathname;
    } catch {
      return undefined;
    }
  }
  const match = TEMPORAL_WORKFLOW_URL_RE.exec(pathname);
  if (!match) return undefined;
  return {
    namespace: safeDecode(match[1]),
    workflowId: safeDecode(match[2]),
    ...(match[3] ? { runId: safeDecode(match[3]) } : {}),
  };
}

/**
 * Converts a full same-origin or relative workflow URL into a safe in-app
 * path, returning undefined for non-HTTP(S) / unexpected URLs.
 */
function toSafeInAppWorkflowPath(
  rawUrl: string | undefined,
): string | undefined {
  if (!rawUrl || typeof rawUrl !== 'string') return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/')) {
    return trimmed;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function readStringField(
  record: Record<string, unknown> | undefined,
  key: string,
): string | undefined {
  const value = record?.[key];
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function isTemplateExpression(value: string): boolean {
  return value.includes('${{');
}

/**
 * Inspects a Scaffolder task's runtime `output` and `spec.steps` to determine
 * whether it launched a Temporal workflow and how to match it against the
 * Temporal workflow list.
 */
export function extractTaskWorkflowRef(
  task: ScaffolderTaskWithOutput,
): TaskWorkflowLinkHint | undefined {
  const output = task.output as Record<string, unknown> | undefined;

  // 1. Check evaluated runtime output (`temporalWorkflowUrl`, `workflowUrl`, `links`).
  const candidateUrls: string[] = [];
  const directTemporalUrl = readStringField(output, 'temporalWorkflowUrl');
  if (directTemporalUrl && !isTemplateExpression(directTemporalUrl)) {
    candidateUrls.push(directTemporalUrl);
  }
  const directWorkflowUrl = readStringField(output, 'workflowUrl');
  if (directWorkflowUrl && !isTemplateExpression(directWorkflowUrl)) {
    candidateUrls.push(directWorkflowUrl);
  }
  if (Array.isArray(output?.links)) {
    for (const link of output.links) {
      if (link && typeof link === 'object') {
        const url = readStringField(link as Record<string, unknown>, 'url');
        if (url && !isTemplateExpression(url)) {
          candidateUrls.push(url);
        }
      }
    }
  }

  for (const url of candidateUrls) {
    const parsed = parseTemporalWorkflowUrl(url);
    if (parsed) {
      return {
        namespace: parsed.namespace,
        workflowId: parsed.workflowId,
        runId: parsed.runId,
        workflowUrl: toSafeInAppWorkflowPath(url),
        isTemporalStartTask: true,
      };
    }
  }

  // 2. Inspect `spec.steps` for `temporal:workflow:start` (used by TemporalTemplate).
  const steps = Array.isArray(task.spec?.steps) ? task.spec.steps : [];
  const startStep = steps.find(s => s.action === 'temporal:workflow:start');
  if (!startStep) {
    return undefined;
  }

  const input = (startStep.input ?? {}) as Record<string, unknown>;
  const explicitWorkflowId = readStringField(input, 'workflowId');
  const workflowType = readStringField(input, 'workflowType');
  const entityRef = readStringField(input, 'entityRef');
  const namespace = readStringField(input, 'namespace');

  let inferredWorkflowId: string | undefined;
  if (explicitWorkflowId && !isTemplateExpression(explicitWorkflowId)) {
    inferredWorkflowId = explicitWorkflowId;
  } else {
    let prefix: string | undefined;
    if (workflowType && !isTemplateExpression(workflowType)) {
      prefix = workflowType;
    } else if (entityRef && !isTemplateExpression(entityRef)) {
      try {
        prefix = parseEntityRef(entityRef).name;
      } catch {
        prefix = undefined;
      }
    }
    if (prefix) {
      inferredWorkflowId = `${prefix}-${task.id}${
        startStep.id ? `-${startStep.id}` : ''
      }`;
    }
  }

  return {
    namespace:
      namespace && !isTemplateExpression(namespace) ? namespace : undefined,
    workflowId: inferredWorkflowId,
    stepId: startStep.id,
    isTemporalStartTask: true,
  };
}

export function workflowRunKey(workflow: {
  namespace: string;
  workflowId: string;
  runId: string;
}): string {
  return `${workflow.namespace}:${workflow.workflowId}:${workflow.runId}`;
}

export function isInitiatedByCurrentUser(
  workflow: WorkflowSummary,
  userEntityRef: string | undefined,
): boolean {
  if (!userEntityRef || !workflow.initiator) return false;
  return (
    workflow.initiator.trim().toLocaleLowerCase('en-US') ===
    userEntityRef.trim().toLocaleLowerCase('en-US')
  );
}

export function isTemporalStatusActive(status: string): boolean {
  return status === 'Running' || status === 'Paused';
}

export function isScaffolderStatusActive(
  status: ScaffolderTaskStatus,
): boolean {
  return status === 'open' || status === 'processing';
}

function getTaskTitle(task: ScaffolderTask): string {
  const info = task.spec?.templateInfo;
  const entityTitle = info?.entity?.metadata?.title;
  if (entityTitle && entityTitle.trim()) return entityTitle.trim();
  const entityName = info?.entity?.metadata?.name;
  if (entityName && entityName.trim()) return entityName.trim();
  if (info?.entityRef && info.entityRef.trim()) return info.entityRef.trim();
  return task.id;
}

function formatScaffolderStatus(status: ScaffolderTaskStatus): string {
  switch (status) {
    case 'open':
      return 'Queued';
    case 'processing':
      return 'Running';
    case 'completed':
      return 'Completed';
    case 'failed':
      return 'Failed';
    case 'cancelled':
      return 'Cancelled';
    case 'skipped':
      return 'Skipped';
    default:
      return status;
  }
}

function initialScaffolderStage(status: ScaffolderTaskStatus): string {
  switch (status) {
    case 'open':
      return 'Queued';
    case 'processing':
      return 'Running task';
    case 'completed':
      return 'Completed';
    case 'failed':
      return 'Failed';
    case 'cancelled':
      return 'Cancelled';
    case 'skipped':
      return 'Skipped';
    default:
      return status;
  }
}

function parseTimestampMs(iso: string | undefined): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}

/**
 * Merges Temporal workflows initiated by the signed-in user and owned
 * Scaffolder tasks into a single newest-first list, deduplicating
 * `TemporalTemplate` / `temporal:workflow:start` tasks against their
 * corresponding Temporal workflow runs.
 */
export function mergeMyRequests(options: {
  workflows: WorkflowSummary[];
  tasks: ScaffolderTaskWithOutput[];
  pendingApprovalRunKeys: Set<string>;
  entityIndex: Map<string, ApprovalEntityInfo>;
  temporalRootPath?: string;
  scaffolderRootPath?: string;
}): MyRequestRow[] {
  const temporalRoot = (options.temporalRootPath || '/temporal').replace(
    /\/+$/,
    '',
  );
  const scaffolderRoot = (options.scaffolderRootPath || '/create').replace(
    /\/+$/,
    '',
  );

  // Index Temporal workflows by exact run key and by workflowId (newest first).
  const byRunKey = new Map<string, WorkflowSummary>();
  const byWorkflowId = new Map<string, WorkflowSummary>();
  const sortedWorkflows = [...options.workflows].sort(
    (a, b) => parseTimestampMs(b.startTime) - parseTimestampMs(a.startTime),
  );
  for (const wf of sortedWorkflows) {
    const key = workflowRunKey(wf);
    if (!byRunKey.has(key)) {
      byRunKey.set(key, wf);
    }
    if (!byWorkflowId.has(wf.workflowId)) {
      byWorkflowId.set(wf.workflowId, wf);
    }
  }

  const matchedTaskByRunKey = new Map<string, ScaffolderTaskWithOutput>();
  const standaloneTasks: Array<{
    task: ScaffolderTaskWithOutput;
    hint?: TaskWorkflowLinkHint;
  }> = [];

  for (const task of options.tasks) {
    const hint = extractTaskWorkflowRef(task);
    let matched: WorkflowSummary | undefined;

    if (hint) {
      if (hint.namespace && hint.workflowId && hint.runId) {
        matched = byRunKey.get(
          workflowRunKey({
            namespace: hint.namespace,
            workflowId: hint.workflowId,
            runId: hint.runId,
          }),
        );
      }
      if (!matched && hint.workflowId) {
        matched = byWorkflowId.get(hint.workflowId);
      }
      if (!matched && hint.isTemporalStartTask) {
        const suffixWithStep = hint.stepId
          ? `-${task.id}-${hint.stepId}`
          : undefined;
        const suffixTaskOnly = `-${task.id}`;
        matched = sortedWorkflows.find(
          wf =>
            (suffixWithStep && wf.workflowId.endsWith(suffixWithStep)) ||
            wf.workflowId.endsWith(suffixTaskOnly),
        );
      }
    }

    if (matched) {
      const key = workflowRunKey(matched);
      if (!matchedTaskByRunKey.has(key)) {
        matchedTaskByRunKey.set(key, task);
      }
    } else {
      standaloneTasks.push({ task, hint });
    }
  }

  const rows: MyRequestRow[] = [];

  for (const wf of sortedWorkflows) {
    const key = workflowRunKey(wf);
    const mergedTask = matchedTaskByRunKey.get(key);
    const entityInfo = options.entityIndex.get(
      `${wf.namespace}:${wf.workflowType}`,
    );
    const isAwaitingApproval = options.pendingApprovalRunKeys.has(key);
    const isActive = isTemporalStatusActive(wf.status);
    const title =
      entityInfo?.title ??
      (mergedTask ? getTaskTitle(mergedTask) : undefined) ??
      wf.workflowType;

    rows.push({
      id: `temporal:${key}`,
      kind: 'temporal',
      title,
      subtitle: `${wf.workflowId} · ${wf.workflowType}`,
      status: wf.status,
      isActive,
      isAwaitingApproval,
      stage: isAwaitingApproval ? 'Awaiting approval' : wf.status,
      startedAt: wf.startTime ?? mergedTask?.createdAt,
      endedAt: wf.closeTime,
      href: `${temporalRoot}/${workflowLink({
        namespace: wf.namespace,
        workflowId: wf.workflowId,
        runId: wf.runId,
      })}`,
      workflow: wf,
      ...(mergedTask ? { scaffolderTask: mergedTask } : {}),
    });
  }

  for (const { task, hint } of standaloneTasks) {
    const title = getTaskTitle(task);
    const templateRef = task.spec?.templateInfo?.entityRef;
    const isActive = isScaffolderStatusActive(task.status);
    const useWorkflowHref =
      task.status === 'completed' && Boolean(hint?.workflowUrl);

    rows.push({
      id: `scaffolder:${task.id}`,
      kind: useWorkflowHref ? 'temporal' : 'scaffolder',
      title,
      subtitle: templateRef ? `${task.id} · ${templateRef}` : task.id,
      status: formatScaffolderStatus(task.status),
      isActive,
      isAwaitingApproval: false,
      stage: initialScaffolderStage(task.status),
      startedAt: task.createdAt,
      endedAt: !isActive ? task.lastHeartbeatAt : undefined,
      href:
        useWorkflowHref && hint?.workflowUrl
          ? hint.workflowUrl
          : `${scaffolderRoot}/tasks/${encodeURIComponent(task.id)}`,
      scaffolderTask: task,
    });
  }

  rows.sort(
    (a, b) => parseTimestampMs(b.startedAt) - parseTimestampMs(a.startedAt),
  );
  return rows;
}

/**
 * Resolves the human-readable current stage label for a row, incorporating
 * optional live `WorkflowProgressResponse` data for active Temporal runs.
 */
export function resolveRowStage(
  row: MyRequestRow,
  progress?: WorkflowProgressResponse,
): string {
  if (row.isAwaitingApproval) {
    return 'Awaiting approval';
  }
  if (row.workflow && progress) {
    if (progress.current && progress.current.trim()) {
      return progress.current.trim();
    }
    if (row.isActive) {
      const done = progress.completedSteps;
      return done === 1 ? '1 step done' : `${done} steps done`;
    }
  }
  return row.stage;
}

/**
 * Formats the elapsed duration from `startTime` to `endTime` (or `nowMs` while
 * active).
 */
export function formatElapsedDuration(
  startTime: string | undefined,
  endTime?: string | undefined,
  nowMs: number = Date.now(),
): string {
  if (!startTime) return '—';
  const started = Date.parse(startTime);
  if (Number.isNaN(started)) return '—';
  const parsedEnd = endTime ? Date.parse(endTime) : Number.NaN;
  const end = Number.isNaN(parsedEnd) ? nowMs : parsedEnd;
  const diffSec = Math.max(0, Math.floor((end - started) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

/**
 * Filters merged request rows by active/all status and free-text search.
 */
export function filterMyRequests(
  rows: MyRequestRow[],
  options: {
    statusFilter: MyRequestsStatusFilter;
    search: string;
    progressByRowId?: Record<string, WorkflowProgressResponse>;
  },
): MyRequestRow[] {
  const q = options.search.trim().toLocaleLowerCase('en-US');
  return rows.filter(row => {
    if (options.statusFilter === 'running' && !row.isActive) {
      return false;
    }
    if (!q) return true;
    const stage = resolveRowStage(row, options.progressByRowId?.[row.id]);
    const haystack = [row.title, row.subtitle, row.status, stage]
      .join(' ')
      .toLocaleLowerCase('en-US');
    return haystack.includes(q);
  });
}
