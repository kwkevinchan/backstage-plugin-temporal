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

import { useEffect, useState } from 'react';
import { configApiRef, useApiHolder } from '@backstage/core-plugin-api';
import {
  catalogApiRef,
  type CatalogApi,
} from '@backstage/plugin-catalog-react';
import {
  getTemporalWorkflowApproval,
  isTemporalWorkflowEntity,
  TEMPORAL_WORKFLOW_KIND,
  type TemporalWorkflowApprovalSpec,
  type WorkflowGraphNode,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import type {
  TemporalStepContext,
  TemporalStepExtensionDef,
  TemporalStepStatusOverride,
} from '@kwkevinchan/backstage-plugin-temporal-react';
import { buildApprovalEntityIndex } from './approvalModel';

// Per-CatalogApi cache so repeated runs of the same workflow type avoid
// redundant catalog queries while isolated test instances never share state.
const specCacheByCatalog = new WeakMap<
  CatalogApi,
  Map<string, Promise<TemporalWorkflowApprovalSpec | undefined>>
>();

function getCache(
  catalogApi: CatalogApi,
): Map<string, Promise<TemporalWorkflowApprovalSpec | undefined>> {
  let cache = specCacheByCatalog.get(catalogApi);
  if (!cache) {
    cache = new Map();
    specCacheByCatalog.set(catalogApi, cache);
  }
  return cache;
}

async function fetchApprovalSpec(
  catalogApi: CatalogApi,
  namespace: string,
  workflowType: string,
  defaultNamespace: string,
  directEntityRefs: string[],
): Promise<TemporalWorkflowApprovalSpec | undefined> {
  for (const ref of directEntityRefs) {
    try {
      const entity = await catalogApi.getEntityByRef(ref);
      if (entity && isTemporalWorkflowEntity(entity)) {
        const approval = getTemporalWorkflowApproval(entity);
        if (approval) return approval;
      }
    } catch {
      // Fall through to catalog index lookup.
    }
  }
  try {
    const res = await catalogApi.getEntities({
      filter: { kind: TEMPORAL_WORKFLOW_KIND },
    });
    const index = buildApprovalEntityIndex(res.items, defaultNamespace);
    return index.get(`${namespace}:${workflowType}`)?.approval;
  } catch {
    return undefined;
  }
}

/**
 * Pure semantic status mapper for approval signal/update steps based on
 * `spec.approval.approve` and `spec.approval.reject`.
 */
export function resolveApprovalStepStatus(
  step: WorkflowGraphNode,
  approval: TemporalWorkflowApprovalSpec | undefined,
): TemporalStepStatusOverride | undefined {
  if (!approval) return undefined;
  if (step.kind !== 'signal' && step.kind !== 'update') return undefined;
  if (step.status !== 'Completed') return undefined;

  if (
    approval.reject &&
    step.kind === approval.reject.kind &&
    step.name === approval.reject.name
  ) {
    return { tone: 'danger', label: 'Rejected' };
  }
  if (
    step.kind === approval.approve.kind &&
    step.name === approval.approve.name
  ) {
    const label = approval.reject
      ? 'Approved'
      : approval.approve.label ?? 'Submitted';
    return { tone: 'success', label };
  }
  return undefined;
}

function useApprovalSpec(
  context: TemporalStepContext,
): TemporalWorkflowApprovalSpec | undefined {
  const apiHolder = useApiHolder();
  const catalogApi = apiHolder.get(catalogApiRef);
  const configApi = apiHolder.get(configApiRef);
  const defaultNamespace =
    configApi?.getOptionalString('temporal.connection.defaultNamespace') ||
    'default';

  const wf = context.workflow;
  const namespace = wf?.namespace;
  const workflowType = wf?.workflowType;
  const workflowEntityRef = wf?.workflowEntityRef;
  const workflowTypeEntityRef = wf?.workflowTypeEntityRef;

  const [approval, setApproval] = useState<
    TemporalWorkflowApprovalSpec | undefined
  >(undefined);

  useEffect(() => {
    if (!catalogApi || !namespace || !workflowType) {
      setApproval(undefined);
      return undefined;
    }

    const directRefs = [workflowEntityRef, workflowTypeEntityRef].filter(
      (r): r is string => Boolean(r),
    );
    const cacheKey = `${namespace}:${workflowType}:${directRefs.join(',')}`;
    const cache = getCache(catalogApi);
    let pending = cache.get(cacheKey);
    if (!pending) {
      pending = fetchApprovalSpec(
        catalogApi,
        namespace,
        workflowType,
        defaultNamespace,
        directRefs,
      );
      cache.set(cacheKey, pending);
    }

    let cancelled = false;
    pending.then(
      spec => {
        if (!cancelled) setApproval(spec);
      },
      () => {
        if (!cancelled) setApproval(undefined);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [
    catalogApi,
    namespace,
    workflowType,
    workflowEntityRef,
    workflowTypeEntityRef,
    defaultNamespace,
  ]);

  return approval;
}

/**
 * Step extension that styles completed approval and rejection signals/updates
 * according to the workflow's `TemporalWorkflow` `spec.approval` definition.
 *
 * @public
 */
export const temporalApprovalStepExtension: TemporalStepExtensionDef = {
  id: 'temporal-approvals',
  matches(step) {
    return step.kind === 'signal' || step.kind === 'update';
  },
  useWorkflowData: useApprovalSpec,
  stepStatus(step, context) {
    return resolveApprovalStepStatus(
      step,
      context?.data as TemporalWorkflowApprovalSpec | undefined,
    );
  },
};
