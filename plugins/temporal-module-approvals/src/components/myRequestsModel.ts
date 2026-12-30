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
import { toTemporalPagePath } from '@kwkevinchan/backstage-plugin-temporal-common/alpha';
import { workflowLink } from '@kwkevinchan/backstage-plugin-temporal/ui';
import type { ApprovalEntityInfo } from './approvalModel';

export type MyRequestsTab = 'requests' | 'awaiting';
export type MyRequestsStatusFilter = 'all' | 'running';

export type ScaffolderTaskWithOutput = ScaffolderTask & {
  output?: ScaffolderTaskOutput;
};

export interface TaskWorkflowLinkHint {
  namespace?: string;
  workflowId?: string;
  runId?: string;
  workflowUrl?: string;
  stepId?: string;
  isTemporalStartTask: boolean;
}

export interface MyRequestRow {
  id: string;
  kind: 'temporal' | 'scaffolder';
  title: string;
  subtitle: string;
  status: string;
  isActive: boolean;
  isAwaitingApproval: boolean;
  stage: string;
  startedAt?: string;
  endedAt?: string;
  href: string;
  workflow?: WorkflowSummary;
  scaffolderTask?: ScaffolderTaskWithOutput;
}

const TEMPORAL_URL_RE =
  /\/namespaces\/([^/?#]+)\/workflows\/([^/?#]+)(?:\/(?:runs\/)?([^/?#]+))?/;

const SCAFFOLDER_STATUS_LABEL: Record<ScaffolderTaskStatus, string> = {
  open: 'Queued',
  processing: 'Running',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
  skipped: 'Skipped',
};

const SCAFFOLDER_STAGE_LABEL: Record<ScaffolderTaskStatus, string> = {
  ...SCAFFOLDER_STATUS_LABEL,
  processing: 'Running task',
};

const decodeSeg = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

const nonEmptyLiteral = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed && !trimmed.includes('${{') ? trimmed : undefined;
};

const toTimestampMs = (iso?: string) => {
  const ms = iso ? Date.parse(iso) : Number.NaN;
  return Number.isNaN(ms) ? 0 : ms;
};

export function workflowRunKey(wf: {
  namespace: string;
  workflowId: string;
  runId: string;
}): string {
  return `${wf.namespace}:${wf.workflowId}:${wf.runId}`;
}

/** Extracts `{ namespace, workflowId, runId }` from a Temporal workflow URL. */
export function parseTemporalWorkflowUrl(
  rawUrl: string | undefined,
): { namespace: string; workflowId: string; runId?: string } | undefined {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return undefined;
  let pathname = trimmed;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      pathname = new URL(trimmed).pathname;
    } catch {
      return undefined;
    }
  }
  const m = TEMPORAL_URL_RE.exec(pathname);
  if (!m) return undefined;
  return {
    namespace: decodeSeg(m[1]),
    workflowId: decodeSeg(m[2]),
    ...(m[3] ? { runId: decodeSeg(m[3]) } : {}),
  };
}

/** Where the links of task outputs may point to. */
export interface AppLocation {
  /** Origin of the app, `window.location.origin` by default. */
  origin?: string;
  /** Path the app is served under. */
  basename?: string;
  /** Path of the Temporal page, `/temporal` by default. */
  pagePath?: string;
}

function toInAppPath(rawUrl: string, app: AppLocation): string | undefined {
  return toTemporalPagePath(rawUrl, {
    ...app,
    origin:
      app.origin ??
      (typeof window !== 'undefined' ? window.location.origin : ''),
  });
}

/**
 * Extracts Temporal workflow linkage from a Scaffolder task's runtime `output`
 * (`temporalWorkflowUrl`, `workflowUrl`, `links`) or `temporal:workflow:start` step.
 */
export function extractTaskWorkflowRef(
  task: ScaffolderTaskWithOutput,
  app: AppLocation = {},
): TaskWorkflowLinkHint | undefined {
  const output = task.output as Record<string, unknown> | undefined;
  const urls = [
    nonEmptyLiteral(output?.temporalWorkflowUrl),
    nonEmptyLiteral(output?.workflowUrl),
    ...(Array.isArray(output?.links)
      ? output.links.map(l =>
          l && typeof l === 'object'
            ? nonEmptyLiteral((l as Record<string, unknown>).url)
            : undefined,
        )
      : []),
  ].filter((u): u is string => Boolean(u));

  for (const url of urls) {
    const parsed = parseTemporalWorkflowUrl(url);
    if (parsed) {
      return {
        ...parsed,
        workflowUrl: toInAppPath(url, app),
        isTemporalStartTask: true,
      };
    }
  }

  const startStep = task.spec?.steps?.find(
    s => s.action === 'temporal:workflow:start',
  );
  if (!startStep) return undefined;

  const input = (startStep.input ?? {}) as Record<string, unknown>;
  let workflowId = nonEmptyLiteral(input.workflowId);
  if (!workflowId) {
    const workflowType = nonEmptyLiteral(input.workflowType);
    const entityRef = nonEmptyLiteral(input.entityRef);
    let prefix = workflowType;
    if (!prefix && entityRef) {
      try {
        prefix = parseEntityRef(entityRef).name;
      } catch {
        prefix = undefined;
      }
    }
    if (prefix) {
      workflowId = `${prefix}-${task.id}${
        startStep.id ? `-${startStep.id}` : ''
      }`;
    }
  }

  return {
    namespace: nonEmptyLiteral(input.namespace),
    workflowId,
    stepId: startStep.id,
    isTemporalStartTask: true,
  };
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

function getTaskTitle(task: ScaffolderTask): string {
  const info = task.spec?.templateInfo;
  return (
    info?.entity?.metadata?.title?.trim() ||
    info?.entity?.metadata?.name?.trim() ||
    info?.entityRef?.trim() ||
    task.id
  );
}

/**
 * Merges user-initiated Temporal workflows and owned Scaffolder tasks into a
 * newest-first list, deduplicating `TemporalTemplate` launches into one row.
 */
export function mergeMyRequests(options: {
  workflows: WorkflowSummary[];
  tasks: ScaffolderTaskWithOutput[];
  pendingApprovalRunKeys: Set<string>;
  entityIndex: Map<string, ApprovalEntityInfo>;
  temporalRootPath?: string;
  scaffolderRootPath?: string;
  /** Path the app is served under. */
  appBasename?: string;
}): MyRequestRow[] {
  const temporalRoot = (options.temporalRootPath || '/temporal').replace(
    /\/+$/,
    '',
  );
  const scaffolderRoot = (options.scaffolderRootPath || '/create').replace(
    /\/+$/,
    '',
  );

  const sortedWorkflows = [...options.workflows].sort(
    (a, b) => toTimestampMs(b.startTime) - toTimestampMs(a.startTime),
  );
  const byRunKey = new Map<string, WorkflowSummary>();
  const byWorkflowId = new Map<string, WorkflowSummary>();
  for (const wf of sortedWorkflows) {
    const key = workflowRunKey(wf);
    if (!byRunKey.has(key)) byRunKey.set(key, wf);
    if (!byWorkflowId.has(wf.workflowId)) byWorkflowId.set(wf.workflowId, wf);
  }

  const mergedTasks = new Map<string, ScaffolderTaskWithOutput>();
  const standalone: Array<{
    task: ScaffolderTaskWithOutput;
    hint?: TaskWorkflowLinkHint;
  }> = [];

  for (const task of options.tasks) {
    const hint = extractTaskWorkflowRef(task, {
      basename: options.appBasename,
      pagePath: temporalRoot,
    });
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
        const suffixWithStep = hint.stepId ? `-${task.id}-${hint.stepId}` : '';
        matched = sortedWorkflows.find(
          wf =>
            (suffixWithStep && wf.workflowId.endsWith(suffixWithStep)) ||
            wf.workflowId.endsWith(`-${task.id}`),
        );
      }
    }
    if (matched) {
      const key = workflowRunKey(matched);
      if (!mergedTasks.has(key)) mergedTasks.set(key, task);
    } else {
      standalone.push({ task, hint });
    }
  }

  const rows: MyRequestRow[] = sortedWorkflows.map(wf => {
    const key = workflowRunKey(wf);
    const mergedTask = mergedTasks.get(key);
    const entityInfo = options.entityIndex.get(
      `${wf.namespace}:${wf.workflowType}`,
    );
    const isAwaitingApproval = options.pendingApprovalRunKeys.has(key);
    return {
      id: `temporal:${key}`,
      kind: 'temporal',
      title:
        entityInfo?.title ??
        (mergedTask ? getTaskTitle(mergedTask) : undefined) ??
        wf.workflowType,
      subtitle: `${wf.workflowId} · ${wf.workflowType}`,
      status: wf.status,
      isActive: wf.status === 'Running' || wf.status === 'Paused',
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
    };
  });

  for (const { task, hint } of standalone) {
    const isActive = task.status === 'open' || task.status === 'processing';
    const useWorkflowHref =
      task.status === 'completed' && Boolean(hint?.workflowUrl);
    const templateRef = task.spec?.templateInfo?.entityRef;
    rows.push({
      id: `scaffolder:${task.id}`,
      kind: useWorkflowHref ? 'temporal' : 'scaffolder',
      title: getTaskTitle(task),
      subtitle: templateRef ? `${task.id} · ${templateRef}` : task.id,
      status: SCAFFOLDER_STATUS_LABEL[task.status] ?? task.status,
      isActive,
      isAwaitingApproval: false,
      stage: SCAFFOLDER_STAGE_LABEL[task.status] ?? task.status,
      startedAt: task.createdAt,
      endedAt: !isActive ? task.lastHeartbeatAt : undefined,
      href:
        useWorkflowHref && hint?.workflowUrl
          ? hint.workflowUrl
          : `${scaffolderRoot}/tasks/${encodeURIComponent(task.id)}`,
      scaffolderTask: task,
    });
  }

  return rows.sort(
    (a, b) => toTimestampMs(b.startedAt) - toTimestampMs(a.startedAt),
  );
}

export function resolveRowStage(
  row: MyRequestRow,
  progress?: WorkflowProgressResponse,
): string {
  if (row.isAwaitingApproval) return 'Awaiting approval';
  if (row.workflow && progress) {
    if (progress.current?.trim()) return progress.current.trim();
    if (row.isActive) {
      return progress.completedSteps === 1
        ? '1 step done'
        : `${progress.completedSteps} steps done`;
    }
  }
  return row.stage;
}

export function formatElapsedDuration(
  startTime: string | undefined,
  endTime?: string | undefined,
  nowMs: number = Date.now(),
): string {
  const started = startTime ? Date.parse(startTime) : Number.NaN;
  if (Number.isNaN(started)) return '—';
  const parsedEnd = endTime ? Date.parse(endTime) : Number.NaN;
  const diffSec = Math.max(
    0,
    Math.floor(
      ((Number.isNaN(parsedEnd) ? nowMs : parsedEnd) - started) / 1000,
    ),
  );
  if (diffSec < 60) return `${diffSec}s`;
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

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
    if (options.statusFilter === 'running' && !row.isActive) return false;
    if (!q) return true;
    const stage = resolveRowStage(row, options.progressByRowId?.[row.id]);
    return `${row.title} ${row.subtitle} ${row.status} ${stage}`
      .toLocaleLowerCase('en-US')
      .includes(q);
  });
}
