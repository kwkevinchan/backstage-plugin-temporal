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

import type { CompoundEntityRef } from '@backstage/catalog-model';
import { encodePathSegment } from './pathSegment';
import type { WorkflowRef, WorkflowRunRef } from './types';

/**
 * Builds the path of the run list of one workflow ID, relative to the
 * backend plugin root: `/namespaces/:namespace/workflows/:workflowId`. A
 * `runId` of the reference is ignored. Every segment is URI encoded. An
 * empty segment, `.`, or `..` is rejected.
 *
 * @public
 */
export function buildWorkflowPath(
  ref: Pick<WorkflowRef, 'namespace' | 'workflowId'>,
): string {
  return `/namespaces/${encodePathSegment(
    ref.namespace,
    'namespace',
  )}/workflows/${encodePathSegment(ref.workflowId, 'workflowId')}`;
}

/**
 * Builds the path of one run, relative to the backend plugin root:
 * `/namespaces/:namespace/workflows/:workflowId/runs/:runId`. The paths of
 * the run's history, graph, operations and the others are under it. Every
 * segment is URI encoded. An empty segment, `.`, or `..` is rejected.
 *
 * @public
 */
export function buildWorkflowRunPath(ref: WorkflowRunRef): string {
  return `${buildWorkflowPath(ref)}/runs/${encodePathSegment(
    ref.runId,
    'runId',
  )}`;
}

/**
 * Builds the path of an entity's workflow list, relative to the backend
 * plugin root: `/entities/:kind/:namespace/:name/workflows`. Kind, namespace
 * and name are lowercased. An empty segment, `.`, or `..` is rejected.
 *
 * @public
 */
export function buildEntityWorkflowsPath(entity: CompoundEntityRef): string {
  return `/entities/${encodePathSegment(
    entity.kind.toLocaleLowerCase('en-US'),
    'kind',
  )}/${encodePathSegment(
    entity.namespace.toLocaleLowerCase('en-US'),
    'namespace',
  )}/${encodePathSegment(
    entity.name.toLocaleLowerCase('en-US'),
    'name',
  )}/workflows`;
}

/**
 * Path of the list of every workflow in a namespace, relative to the backend
 * plugin root.
 *
 * @public
 */
export const WORKFLOWS_PATH = '/workflows';

/**
 * Path of the workflow type overview (`POST`), relative to the backend
 * plugin root: the numbers of several `TemporalWorkflow` entities.
 *
 * @public
 */
export const WORKFLOW_TYPE_OVERVIEW_PATH = '/workflow-types/overview';
