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

import type { DiscoveryApi, FetchApi } from '@backstage/core-plugin-api';
import { ResponseError } from '@backstage/errors';
import {
  buildWorkflowRunPath,
  type WorkflowRunRef,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import {
  buildLlmCallPath,
  hasErrorBody,
  type WorkflowLlmCallResponse,
} from '@kwkevinchan/backstage-plugin-temporal-common/alpha';

/** Error shown when the backend LLM module is not installed. */
export const LLM_MODULE_MISSING_MESSAGE =
  'The Temporal backend serves no LLM call records: add @kwkevinchan/backstage-plugin-temporal-backend-module-llm to the backend';

/** Has a class of its own, so that the panel can translate it. */
export class LlmModuleMissingError extends Error {
  constructor() {
    super(LLM_MODULE_MISSING_MESSAGE);
  }
}

/**
 * Fetches full model-call records from
 * `@kwkevinchan/backstage-plugin-temporal-backend-module-llm`.
 */
export interface LlmCallSource {
  getLlmCall(
    ref: WorkflowRunRef,
    nodeId: string,
    options?: { entityRef?: string },
  ): Promise<WorkflowLlmCallResponse>;
}

/**
 * Client of the `/llm-calls/:eventId` route of
 * `@kwkevinchan/backstage-plugin-temporal-backend-module-llm`.
 */
export class LlmCallClient implements LlmCallSource {
  constructor(
    private readonly apis: { discoveryApi: DiscoveryApi; fetchApi: FetchApi },
  ) {}

  async getLlmCall(
    ref: WorkflowRunRef,
    nodeId: string,
    options?: { entityRef?: string },
  ): Promise<WorkflowLlmCallResponse> {
    const baseUrl = await this.apis.discoveryApi.getBaseUrl('temporal');
    const search = new URLSearchParams();
    if (options?.entityRef) search.set('entityRef', options.entityRef);
    const qs = search.toString();
    const url = `${baseUrl}${buildWorkflowRunPath(ref)}${buildLlmCallPath(
      nodeId,
    )}${qs ? `?${qs}` : ''}`;
    const response = await this.apis.fetchApi.fetch(url);
    if (response.status === 404 && !(await hasErrorBody(response.clone()))) {
      throw new LlmModuleMissingError();
    }
    if (!response.ok) throw await ResponseError.fromResponse(response);
    return (await response.json()) as WorkflowLlmCallResponse;
  }
}
