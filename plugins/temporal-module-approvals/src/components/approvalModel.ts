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

import {
  type Entity,
  parseEntityRef,
  stringifyEntityRef,
} from '@backstage/catalog-model';
import type { JsonObject, JsonValue } from '@backstage/types';
import {
  DEFAULT_APPROVAL_SEARCH_ATTRIBUTE,
  getTemporalWorkflowApproval,
  isTemporalWorkflowEntity,
  parseTemporalWorkflowSpec,
  type TemporalWorkflowApprovalAction,
  type TemporalWorkflowApprovalSpec,
  type TemporalWorkflowEntityV1alpha1,
  type TemporalWorkflowMessageSpec,
  type WorkflowMessageDefinition,
  type WorkflowSummary,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import { matchingTypeSources } from '@kwkevinchan/backstage-plugin-temporal-common/alpha';

export type ApprovalFilterTab = 'all' | 'awaiting' | 'initiated';

export interface ApprovalEntityInfo {
  entity: TemporalWorkflowEntityV1alpha1;
  entityRef: string;
  namespace: string;
  title: string;
  workflowTypes: string[];
  taskQueue?: string;
  approval?: TemporalWorkflowApprovalSpec;
}

export interface PendingApprovalItem {
  workflow: WorkflowSummary;
  entityInfo?: ApprovalEntityInfo;
  /** Present only when a matching `TemporalWorkflow` entity configures `spec.approval`. */
  approval?: TemporalWorkflowApprovalSpec;
  /** The search attribute query that surfaced this workflow. */
  matchedSearchAttribute: string;
  /** More than one entity describes the workflow, so none is used. */
  ambiguous?: boolean;
}

/**
 * Indexes `TemporalWorkflow` catalog entities by entity reference, each with
 * the namespace its runs are in. Entities with an invalid spec are left out.
 */
export function buildApprovalEntityIndex(
  entities: Entity[],
  defaultNamespace: string = 'default',
): Map<string, ApprovalEntityInfo> {
  const index = new Map<string, ApprovalEntityInfo>();
  for (const entity of entities) {
    if (!isTemporalWorkflowEntity(entity)) continue;
    let spec;
    try {
      spec = parseTemporalWorkflowSpec(entity);
    } catch {
      continue;
    }
    const entityRef = stringifyEntityRef(entity);
    index.set(entityRef, {
      entity,
      entityRef,
      namespace: spec.namespace ?? defaultNamespace,
      title: entity.metadata.title || entity.metadata.name,
      workflowTypes: spec.workflowTypes,
      taskQueue: spec.taskQueue,
      approval: getTemporalWorkflowApproval(entity),
    });
  }
  return index;
}

/**
 * The entity that describes a run: the `TemporalWorkflow` entity the run
 * records (`entityRef`) when it is one of the run's workflow type, else the
 * only one of the run's namespace, workflow type and task queue. With more
 * than one, the run is `ambiguous` and has none.
 */
export function findApprovalEntity(
  index: Map<string, ApprovalEntityInfo>,
  run: Pick<
    WorkflowSummary,
    'namespace' | 'workflowType' | 'taskQueue' | 'entityRef'
  >,
): { entityInfo?: ApprovalEntityInfo; ambiguous?: boolean } {
  let recordedRef: string | undefined;
  try {
    recordedRef = run.entityRef
      ? stringifyEntityRef(parseEntityRef(run.entityRef))
      : undefined;
  } catch {
    recordedRef = undefined;
  }
  const recorded = recordedRef ? index.get(recordedRef) : undefined;
  if (
    recorded &&
    recorded.namespace === run.namespace &&
    recorded.workflowTypes.includes(run.workflowType)
  ) {
    return { entityInfo: recorded };
  }
  const matches = matchingTypeSources(
    [...index.values()].filter(info => info.namespace === run.namespace),
    run,
  );
  return matches.length > 1 ? { ambiguous: true } : { entityInfo: matches[0] };
}

/**
 * Collects the distinct `Bool` search attributes to query for `namespace`:
 * always includes `fallbackSearchAttribute` plus every `spec.approval.searchAttribute`
 * configured by `TemporalWorkflow` entities in that namespace.
 */
export function collectNamespaceSearchAttributes(
  entityIndex: Map<string, ApprovalEntityInfo>,
  namespace: string,
  fallbackSearchAttribute: string = DEFAULT_APPROVAL_SEARCH_ATTRIBUTE,
): string[] {
  const attrs = new Set<string>([fallbackSearchAttribute]);
  for (const info of entityIndex.values()) {
    if (info.namespace !== namespace) continue;
    if (info.approval?.searchAttribute) {
      attrs.add(info.approval.searchAttribute);
    }
  }
  return [...attrs];
}

/**
 * Merges workflows fetched per search attribute against the namespace-scoped
 * `TemporalWorkflow` index, deduplicating runs and discarding runs whose
 * matched entity declares a different `spec.approval.searchAttribute`.
 */
/** Workflows listed for one approval search attribute. */
export interface ApprovalAttributeListing {
  searchAttribute: string;
  workflows: WorkflowSummary[];
  hasMore: boolean;
}

/** A search attribute whose listing failed. */
export interface ApprovalAttributeFailure {
  searchAttribute: string;
  error: Error;
}

/**
 * Lists running workflows for each search attribute. One failed listing (for
 * example an attribute that is not registered in the namespace) does not hide
 * the others; it is returned in `failures`. Throws only when every listing
 * fails.
 */
export async function listApprovalCandidates(
  searchAttributes: string[],
  list: (
    searchAttribute: string,
  ) => Promise<{ items: WorkflowSummary[]; nextPageToken?: string }>,
): Promise<{
  listings: ApprovalAttributeListing[];
  failures: ApprovalAttributeFailure[];
}> {
  const settled = await Promise.allSettled(
    searchAttributes.map(attr => list(attr)),
  );
  const listings: ApprovalAttributeListing[] = [];
  const failures: ApprovalAttributeFailure[] = [];
  settled.forEach((result, i) => {
    const searchAttribute = searchAttributes[i];
    if (result.status === 'fulfilled') {
      listings.push({
        searchAttribute,
        workflows: result.value.items,
        hasMore: Boolean(result.value.nextPageToken),
      });
    } else {
      const reason = result.reason;
      failures.push({
        searchAttribute,
        error: reason instanceof Error ? reason : new Error(String(reason)),
      });
    }
  });
  if (listings.length === 0 && failures.length > 0) {
    throw failures[0].error;
  }
  return { listings, failures };
}

/** Text for a warning that names the search attributes that failed. */
export function describeAttributeFailures(
  failures: ApprovalAttributeFailure[],
): string {
  return failures
    .map(f => `${f.searchAttribute}: ${f.error.message}`)
    .join('; ');
}

export function matchApprovalItemsByAttribute(
  resultsByAttr: Array<{
    searchAttribute: string;
    workflows: WorkflowSummary[];
  }>,
  entityIndex: Map<string, ApprovalEntityInfo>,
): PendingApprovalItem[] {
  const seen = new Set<string>();
  const out: PendingApprovalItem[] = [];
  for (const { searchAttribute, workflows } of resultsByAttr) {
    for (const workflow of workflows) {
      const { entityInfo, ambiguous } = findApprovalEntity(
        entityIndex,
        workflow,
      );
      if (
        entityInfo?.approval?.searchAttribute &&
        entityInfo.approval.searchAttribute !== searchAttribute
      ) {
        continue;
      }
      const runKey = `${workflow.namespace}:${workflow.workflowId}:${workflow.runId}`;
      if (seen.has(runKey)) continue;
      seen.add(runKey);
      out.push({
        workflow,
        entityInfo,
        approval: entityInfo?.approval,
        matchedSearchAttribute: searchAttribute,
        ...(ambiguous ? { ambiguous } : {}),
      });
    }
  }
  return out;
}

function normalizeApproverRef(
  ref: string,
  defaultNamespace: string = 'default',
): string {
  const trimmed = ref.trim();
  if (!trimmed) return '';
  try {
    const parsed = parseEntityRef(trimmed, {
      defaultKind: 'group',
      defaultNamespace,
    });
    return stringifyEntityRef(parsed).toLocaleLowerCase('en-US');
  } catch {
    return trimmed.toLocaleLowerCase('en-US');
  }
}

/**
 * Returns the explicit approver entity references (`group:...` / `user:...`)
 * for a pending run: per-run `workflow.approvers` (from the `approvers` search
 * attribute) takes precedence, falling back to static `spec.approval.approvers`
 * on the `TemporalWorkflow` entity. `spec.owner` is intentionally never used.
 */
export function resolveItemApprovers(item: PendingApprovalItem): string[] {
  if (item.workflow.approvers && item.workflow.approvers.length > 0) {
    return item.workflow.approvers;
  }
  if (item.approval?.approvers && item.approval.approvers.length > 0) {
    return item.approval.approvers;
  }
  return [];
}

export function isAwaitingMyApproval(
  item: PendingApprovalItem,
  ownershipEntityRefs: string[],
): boolean {
  const approvers = resolveItemApprovers(item);
  if (approvers.length === 0 || ownershipEntityRefs.length === 0) {
    return false;
  }
  const defaultNamespace =
    item.entityInfo?.entity.metadata.namespace || 'default';
  const normalizedClaims = new Set(
    ownershipEntityRefs
      .map(ref => ref.trim().toLocaleLowerCase('en-US'))
      .filter(Boolean),
  );
  return approvers.some(ref =>
    normalizedClaims.has(normalizeApproverRef(ref, defaultNamespace)),
  );
}

export function isInitiatedByUser(
  item: PendingApprovalItem,
  userEntityRef: string | undefined,
): boolean {
  if (!userEntityRef || !item.workflow.initiator) return false;
  return (
    item.workflow.initiator.trim().toLocaleLowerCase('en-US') ===
    userEntityRef.trim().toLocaleLowerCase('en-US')
  );
}

export function filterPendingApprovals(
  items: PendingApprovalItem[],
  options: {
    tab: ApprovalFilterTab;
    search: string;
    userEntityRef?: string;
    ownershipEntityRefs?: string[];
  },
): PendingApprovalItem[] {
  const ownership = options.ownershipEntityRefs ?? [];
  const q = options.search.trim().toLocaleLowerCase('en-US');

  return items.filter(item => {
    if (options.tab === 'awaiting' && !isAwaitingMyApproval(item, ownership)) {
      return false;
    }
    if (
      options.tab === 'initiated' &&
      !isInitiatedByUser(item, options.userEntityRef)
    ) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      item.workflow.workflowId,
      item.workflow.workflowType,
      item.workflow.initiator ?? '',
      item.entityInfo?.title ?? '',
      item.workflow.entityRef ?? '',
      ...resolveItemApprovers(item),
    ]
      .join(' ')
      .toLocaleLowerCase('en-US');
    return haystack.includes(q);
  });
}

export function findMessageSpec(
  entity: TemporalWorkflowEntityV1alpha1 | undefined,
  action: TemporalWorkflowApprovalAction,
): TemporalWorkflowMessageSpec | undefined {
  const list =
    action.kind === 'update'
      ? entity?.spec.messages?.updates
      : entity?.spec.messages?.signals;
  return list?.find(m => m.name === action.name);
}

/**
 * Converts a `TemporalWorkflowMessageSpec` into a `WorkflowMessageDefinition`
 * for `SchemaArgsField`, stripping fixed `action.args` keys from `properties`
 * and `required` so the approver only enters dynamic fields.
 */
export function toApprovalMessageDefinition(
  action: TemporalWorkflowApprovalAction,
  messageSpec: TemporalWorkflowMessageSpec | undefined,
): WorkflowMessageDefinition | undefined {
  if (!messageSpec) return undefined;
  const fixedKeys = new Set(Object.keys(action.args ?? {}));
  let inputSchema = messageSpec.inputSchema;
  if (
    inputSchema &&
    typeof inputSchema === 'object' &&
    !Array.isArray(inputSchema) &&
    fixedKeys.size > 0
  ) {
    const schemaObj = { ...(inputSchema as JsonObject) };
    if (
      schemaObj.properties &&
      typeof schemaObj.properties === 'object' &&
      !Array.isArray(schemaObj.properties)
    ) {
      const nextProps: JsonObject = {};
      for (const [k, v] of Object.entries(schemaObj.properties)) {
        if (!fixedKeys.has(k) && v !== undefined) {
          nextProps[k] = v;
        }
      }
      schemaObj.properties = nextProps;
    }
    if (Array.isArray(schemaObj.required)) {
      schemaObj.required = schemaObj.required.filter(
        k => typeof k !== 'string' || !fixedKeys.has(k),
      );
    }
    inputSchema = schemaObj;
  }
  return {
    name: messageSpec.name,
    ...(messageSpec.description
      ? { description: messageSpec.description }
      : {}),
    ...(inputSchema ? { inputSchema } : {}),
    ...(messageSpec.example !== undefined
      ? { example: messageSpec.example }
      : {}),
    ...(messageSpec.userField ? { userField: messageSpec.userField } : {}),
  };
}

/**
 * Merges form arguments with optional fixed `action.args` and optional
 * `messageSpec.userField` in strict precedence order:
 * `form -> action.args -> userField` so neither fixed decision fields nor
 * `userField` can be forged through the form.
 */
export function buildDecisionArgs(options: {
  action: TemporalWorkflowApprovalAction;
  formArgs: JsonValue[];
  messageSpec?: TemporalWorkflowMessageSpec;
  userEntityRef?: string;
}): JsonValue[] {
  const hasOverrides =
    Boolean(
      options.action.args && Object.keys(options.action.args).length > 0,
    ) || Boolean(options.messageSpec?.userField && options.userEntityRef);

  if (!hasOverrides) {
    return options.formArgs;
  }

  const first = options.formArgs[0];
  const base: JsonObject =
    first && typeof first === 'object' && !Array.isArray(first)
      ? { ...(first as JsonObject) }
      : {};

  if (options.action.args) {
    Object.assign(base, options.action.args);
  }
  if (options.messageSpec?.userField && options.userEntityRef) {
    base[options.messageSpec.userField] = options.userEntityRef;
  }

  return [base, ...options.formArgs.slice(1)];
}

export function formatWaitingDuration(
  startTime: string | undefined,
  nowMs: number = Date.now(),
): string {
  if (!startTime) return '—';
  const started = Date.parse(startTime);
  if (Number.isNaN(started)) return '—';
  const diffSec = Math.max(0, Math.floor((nowMs - started) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}
