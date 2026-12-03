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

import { type Entity, stringifyEntityRef } from '@backstage/catalog-model';
import type { JsonObject, JsonValue } from '@backstage/types';
import {
  DEFAULT_APPROVAL_SEARCH_ATTRIBUTE,
  getTemporalWorkflowApproval,
  isTemporalWorkflowEntity,
  type TemporalWorkflowApprovalAction,
  type TemporalWorkflowApprovalSpec,
  type TemporalWorkflowEntityV1alpha1,
  type TemporalWorkflowMessageSpec,
  type WorkflowSummary,
} from '@kwkevinchan/backstage-plugin-temporal-common';

export type ApprovalFilterTab = 'all' | 'owned' | 'initiated';

export interface ApprovalEntityInfo {
  entity: TemporalWorkflowEntityV1alpha1;
  entityRef: string;
  owner: string;
  title: string;
  approval?: TemporalWorkflowApprovalSpec;
}

export interface PendingApprovalItem {
  workflow: WorkflowSummary;
  entityInfo?: ApprovalEntityInfo;
  approval: TemporalWorkflowApprovalSpec;
}

const DEFAULT_APPROVAL_SPEC: TemporalWorkflowApprovalSpec = {
  searchAttribute: DEFAULT_APPROVAL_SEARCH_ATTRIBUTE,
  approve: { kind: 'signal', name: 'approve' },
  reject: { kind: 'signal', name: 'reject' },
};

/**
 * Indexes `TemporalWorkflow` catalog entities by `workflowType` (and optional
 * `namespace:workflowType`) for O(1) merging without N+1 queries.
 */
export function buildApprovalEntityIndex(
  entities: Entity[],
): Map<string, ApprovalEntityInfo> {
  const index = new Map<string, ApprovalEntityInfo>();
  for (const entity of entities) {
    if (!isTemporalWorkflowEntity(entity)) continue;
    const workflowType = entity.spec.workflowType;
    if (!workflowType) continue;
    const info: ApprovalEntityInfo = {
      entity,
      entityRef: stringifyEntityRef(entity),
      owner: entity.spec.owner,
      title: entity.metadata.title || entity.metadata.name,
      approval: getTemporalWorkflowApproval(entity),
    };
    const nsKey = entity.spec.namespace
      ? `${entity.spec.namespace}:${workflowType}`
      : undefined;
    if (nsKey) index.set(nsKey, info);
    if (!index.has(workflowType)) {
      index.set(workflowType, info);
    }
  }
  return index;
}

export function matchApprovalItems(
  workflows: WorkflowSummary[],
  entityIndex: Map<string, ApprovalEntityInfo>,
): PendingApprovalItem[] {
  return workflows.map(workflow => {
    const entityInfo =
      entityIndex.get(`${workflow.namespace}:${workflow.workflowType}`) ??
      entityIndex.get(workflow.workflowType);
    return {
      workflow,
      entityInfo,
      approval: entityInfo?.approval ?? DEFAULT_APPROVAL_SPEC,
    };
  });
}

function normalizeOwnerRef(owner: string): string {
  const trimmed = owner.trim().toLocaleLowerCase('en-US');
  if (trimmed.includes(':')) return trimmed;
  return `group:default/${trimmed}`;
}

export function isOwnedByUser(
  item: PendingApprovalItem,
  ownershipEntityRefs: string[],
): boolean {
  if (!item.entityInfo?.owner || ownershipEntityRefs.length === 0) return false;
  const owner = normalizeOwnerRef(item.entityInfo.owner);
  return ownershipEntityRefs.some(
    ref => ref.trim().toLocaleLowerCase('en-US') === owner,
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
    if (options.tab === 'owned' && !isOwnedByUser(item, ownership)) {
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
 * Merges user-entered form values, optional fixed `action.args`, and optional
 * `messageSpec.userField` into the single-argument payload sent to Temporal.
 */
export function buildDecisionArgs(options: {
  action: TemporalWorkflowApprovalAction;
  formValues: Record<string, string>;
  messageSpec?: TemporalWorkflowMessageSpec;
  userEntityRef?: string;
}): JsonValue[] {
  const payload: JsonObject = {};
  for (const [k, v] of Object.entries(options.formValues)) {
    const trimmed = v.trim();
    if (trimmed !== '') {
      payload[k] = trimmed;
    }
  }
  if (options.action.args) {
    Object.assign(payload, options.action.args);
  }
  if (options.messageSpec?.userField && options.userEntityRef) {
    payload[options.messageSpec.userField] = options.userEntityRef;
  }
  return Object.keys(payload).length > 0 ? [payload] : [];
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
