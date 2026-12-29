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
import { DiscoveryApi, FetchApi } from '@backstage/core-plugin-api';
import { ResponseError } from '@backstage/errors';
import type { JsonObject, JsonValue } from '@backstage/types';
import {
  buildWorkflowMessageDefinitionsPath,
  buildWorkflowOperationPath,
  WorkflowMessageDefinitionsResponse,
  WorkflowMessageResponse,
  WorkflowUpdateRequest,
  buildEntityWorkflowsPath,
  buildWorkflowPath,
  buildWorkflowRunPath,
  WORKFLOWS_PATH,
  SCHEDULES_PATH,
  buildEntitySchedulesPath,
  TemporalScheduleListResponse,
  WorkflowDetail,
  WorkflowEventPayloadsResponse,
  WorkflowGraphResponse,
  WorkflowHistoryResponse,
  WorkflowProgressResponse,
  WorkflowListResponse,
  WorkflowRef,
  WorkflowRunRef,
  WorkflowStatusFilter,
  WORKFLOW_TYPE_OVERVIEW_PATH,
  WorkflowTypeOverviewResponse,
  WorkflowStartRequest,
  WorkflowStartResponse,
  buildWorkflowActionPath,
  buildScheduleOperationPath,
  TemporalScheduleNoteRequest,
  TemporalScheduleOperation,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import { hasErrorBody } from '@kwkevinchan/backstage-plugin-temporal-common/alpha';
import type { TemporalApi } from '@kwkevinchan/backstage-plugin-temporal-react';

function queryString(params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

/** The error when the backend has no route under `/api/temporal`. */
export const BACKEND_MISSING_MESSAGE =
  'The Backstage backend does not serve the Temporal plugin: install @kwkevinchan/backstage-plugin-temporal-backend in the backend (or check that this app reaches the backend that runs it)';

/**
 * The error when an operation that changes workflows finds no route: the
 * backend does not serve them with `temporal.control.enabled: false`, and
 * answers as it does without the plugin.
 */
export const OPERATION_NOT_SERVED_MESSAGE =
  'The Temporal backend does not serve this operation: either temporal.control.enabled is false in the backend, or @kwkevinchan/backstage-plugin-temporal-backend is not installed in it';

/**
 * The error of a response that is not ok. A 404 without a Backstage error
 * body (`{ error }`) means the route does not exist: the backend plugin is
 * not installed. The plugin's own 404s (an unknown workflow or entity) have
 * an error body and stay a `ResponseError`.
 */
async function responseError(
  response: Response,
  operation = false,
): Promise<Error> {
  if (response.status === 404) {
    if (!(await hasErrorBody(response.clone()))) {
      return Object.assign(
        new Error(
          operation ? OPERATION_NOT_SERVED_MESSAGE : BACKEND_MISSING_MESSAGE,
        ),
        {
          statusCode: 404,
          // The page finds the translation by it.
          code: operation ? 'operation_not_served' : 'backend_missing',
        },
      );
    }
  }
  return ResponseError.fromResponse(response);
}

/**
 * Default implementation of `TemporalApi`, calling the backend plugin.
 *
 * @public
 */
export class TemporalClient implements TemporalApi {
  private readonly discoveryApi: DiscoveryApi;
  private readonly fetchApi: FetchApi;

  constructor(options: { discoveryApi: DiscoveryApi; fetchApi: FetchApi }) {
    this.discoveryApi = options.discoveryApi;
    this.fetchApi = options.fetchApi;
  }

  private async get<T>(path: string): Promise<T> {
    const baseUrl = await this.discoveryApi.getBaseUrl('temporal');
    const response = await this.fetchApi.fetch(`${baseUrl}${path}`);
    if (!response.ok) {
      throw await responseError(response);
    }
    return (await response.json()) as T;
  }

  private operate<T>(path: string, body?: unknown): Promise<T> {
    return this.post(path, body, true);
  }

  private async post<T>(
    path: string,
    body?: unknown,
    operation = false,
  ): Promise<T> {
    const baseUrl = await this.discoveryApi.getBaseUrl('temporal');
    const response = await this.fetchApi.fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body ?? {}),
    });
    if (!response.ok) {
      throw await responseError(response, operation);
    }
    return (await response.json()) as T;
  }

  async listEntityWorkflows(
    entityRef: string,
    options?: {
      status?: WorkflowStatusFilter;
      allRuns?: boolean;
      searchAttribute?: string;
      pageSize?: number;
      pageToken?: string;
    },
  ): Promise<WorkflowListResponse> {
    // `async` so a malformed entity ref rejects the promise. A synchronous
    // throw would skip the caller's `.catch()`.
    return await this.get(
      buildEntityWorkflowsPath(parseEntityRef(entityRef)) +
        queryString({
          status: options?.status,
          allRuns: options?.allRuns ? 'true' : undefined,
          searchAttribute: options?.searchAttribute,
          pageSize: options?.pageSize,
          pageToken: options?.pageToken,
        }),
    );
  }

  listSchedules(): Promise<TemporalScheduleListResponse> {
    return this.get(SCHEDULES_PATH);
  }

  async listEntitySchedules(
    entityRef: string,
  ): Promise<TemporalScheduleListResponse> {
    return await this.get(buildEntitySchedulesPath(parseEntityRef(entityRef)));
  }

  listWorkflows(options?: {
    namespace?: string;
    status?: WorkflowStatusFilter;
    allRuns?: boolean;
    workflowType?: string;
    workflowIdPrefix?: string;
    searchAttribute?: string;
    pageSize?: number;
    pageToken?: string;
  }): Promise<WorkflowListResponse> {
    return this.get(
      WORKFLOWS_PATH +
        queryString({
          namespace: options?.namespace,
          status: options?.status,
          allRuns: options?.allRuns ? 'true' : undefined,
          workflowType: options?.workflowType,
          workflowIdPrefix: options?.workflowIdPrefix,
          searchAttribute: options?.searchAttribute,
          pageSize: options?.pageSize,
          pageToken: options?.pageToken,
        }),
    );
  }

  getWorkflowTypeOverview(
    entityRefs: string[],
    options?: { refresh?: boolean },
  ): Promise<WorkflowTypeOverviewResponse> {
    return this.post(WORKFLOW_TYPE_OVERVIEW_PATH, {
      entityRefs,
      ...(options?.refresh ? { refresh: true } : {}),
    });
  }

  listWorkflowRuns(
    ref: Pick<WorkflowRef, 'namespace' | 'workflowId'>,
    options?: { entityRef?: string; pageSize?: number; pageToken?: string },
  ): Promise<WorkflowListResponse> {
    return this.get(
      buildWorkflowPath(ref) +
        queryString({
          entityRef: options?.entityRef,
          pageSize: options?.pageSize,
          pageToken: options?.pageToken,
        }),
    );
  }

  getWorkflow(
    ref: WorkflowRunRef,
    options?: { entityRef?: string },
  ): Promise<WorkflowDetail> {
    return this.get(
      buildWorkflowRunPath(ref) +
        queryString({ entityRef: options?.entityRef }),
    );
  }

  getWorkflowHistory(
    ref: WorkflowRunRef,
    options?: { entityRef?: string; pageSize?: number; pageToken?: string },
  ): Promise<WorkflowHistoryResponse> {
    return this.get(
      `${buildWorkflowRunPath(ref)}/history${queryString({
        entityRef: options?.entityRef,
        pageSize: options?.pageSize,
        pageToken: options?.pageToken,
      })}`,
    );
  }

  getEventPayloads(
    ref: WorkflowRunRef,
    eventId: string,
    options?: { entityRef?: string },
  ): Promise<WorkflowEventPayloadsResponse> {
    return this.get(
      `${buildWorkflowRunPath(ref)}/events/${encodeURIComponent(
        eventId,
      )}/payloads${queryString({
        entityRef: options?.entityRef,
      })}`,
    );
  }

  getWorkflowGraph(
    ref: WorkflowRunRef,
    options?: { entityRef?: string },
  ): Promise<WorkflowGraphResponse> {
    return this.get(
      `${buildWorkflowRunPath(ref)}/graph${queryString({
        entityRef: options?.entityRef,
      })}`,
    );
  }

  getWorkflowProgress(
    ref: WorkflowRunRef,
    options?: { entityRef?: string },
  ): Promise<WorkflowProgressResponse> {
    return this.get(
      `${buildWorkflowRunPath(ref)}/progress${queryString({
        entityRef: options?.entityRef,
      })}`,
    );
  }

  queryWorkflow(
    ref: WorkflowRunRef,
    request: { name: string; args?: JsonValue[] },
    options?: { entityRef?: string },
  ): Promise<WorkflowMessageResponse> {
    return this.post(
      `${buildWorkflowRunPath(ref)}/query${queryString({
        entityRef: options?.entityRef,
      })}`,
      request,
    );
  }

  getWorkflowMessageDefinitions(
    ref: WorkflowRunRef,
    options?: { entityRef?: string },
  ): Promise<WorkflowMessageDefinitionsResponse> {
    return this.get(
      buildWorkflowMessageDefinitionsPath(ref) +
        queryString({ entityRef: options?.entityRef }),
    );
  }

  async startWorkflow(
    request: WorkflowStartRequest,
    options?: { entityRef?: string },
  ): Promise<WorkflowStartResponse> {
    return await this.operate(
      options?.entityRef
        ? buildEntityWorkflowsPath(parseEntityRef(options.entityRef))
        : WORKFLOWS_PATH,
      request,
    );
  }

  async signalWorkflow(
    ref: WorkflowRunRef,
    request: { name: string; args?: JsonValue[] },
    options?: { entityRef?: string },
  ): Promise<void> {
    await this.operate(
      buildWorkflowOperationPath(ref, 'signal') +
        queryString({ entityRef: options?.entityRef }),
      request,
    );
  }

  updateWorkflow(
    ref: WorkflowRunRef,
    request: WorkflowUpdateRequest,
    options?: { entityRef?: string },
  ): Promise<WorkflowMessageResponse> {
    return this.operate(
      buildWorkflowOperationPath(ref, 'update') +
        queryString({ entityRef: options?.entityRef }),
      request,
    );
  }

  async cancelWorkflow(
    ref: WorkflowRunRef,
    options?: { entityRef?: string },
  ): Promise<void> {
    await this.operate(
      buildWorkflowOperationPath(ref, 'cancel') +
        queryString({ entityRef: options?.entityRef }),
    );
  }

  async terminateWorkflow(
    ref: WorkflowRunRef,
    request: { reason?: string },
    options?: { entityRef?: string },
  ): Promise<void> {
    await this.operate(
      buildWorkflowOperationPath(ref, 'terminate') +
        queryString({ entityRef: options?.entityRef }),
      request,
    );
  }

  async pauseWorkflow(
    ref: WorkflowRunRef,
    request?: { reason?: string },
    options?: { entityRef?: string },
  ): Promise<void> {
    await this.operate(
      buildWorkflowOperationPath(ref, 'pause') +
        queryString({ entityRef: options?.entityRef }),
      request ?? {},
    );
  }

  async unpauseWorkflow(
    ref: WorkflowRunRef,
    request?: { reason?: string },
    options?: { entityRef?: string },
  ): Promise<void> {
    await this.operate(
      buildWorkflowOperationPath(ref, 'unpause') +
        queryString({ entityRef: options?.entityRef }),
      request ?? {},
    );
  }

  rerunWorkflow(
    ref: WorkflowRunRef,
    request?: { workflowId?: string },
    options?: { entityRef?: string },
  ): Promise<WorkflowStartResponse> {
    return this.operate(
      buildWorkflowOperationPath(ref, 'rerun') +
        queryString({ entityRef: options?.entityRef }),
      request,
    );
  }

  runWorkflowAction(
    ref: WorkflowRunRef,
    actionId: string,
    body?: JsonObject | JsonValue[],
    options?: { entityRef?: string },
  ): Promise<WorkflowMessageResponse> {
    return this.operate(
      buildWorkflowActionPath(ref, actionId) +
        queryString({ entityRef: options?.entityRef }),
      body,
    );
  }

  async runScheduleOperation(
    ref: { namespace: string; scheduleId: string },
    operation: TemporalScheduleOperation,
    request?: TemporalScheduleNoteRequest,
    options?: { entityRef?: string },
  ): Promise<void> {
    await this.operate(
      buildScheduleOperationPath(ref, operation) +
        queryString({ entityRef: options?.entityRef }),
      request,
    );
  }
}
