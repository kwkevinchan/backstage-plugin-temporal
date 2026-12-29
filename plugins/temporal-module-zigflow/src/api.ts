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
import type { DiscoveryApi, FetchApi } from '@backstage/core-plugin-api';
import { ResponseError } from '@backstage/errors';
import {
  buildEntityDefinitionPath,
  hasErrorBody,
  WorkflowDefinitionResponse,
} from '@kwkevinchan/backstage-plugin-temporal-common/alpha';

/** The error when the backend has no definition route. */
export const MODULE_MISSING_MESSAGE =
  'The Temporal backend serves no workflow definitions: add @kwkevinchan/backstage-plugin-temporal-backend-module-zigflow to the backend';

/** Has a class of its own, so that the tab can translate it. */
export class ModuleMissingError extends Error {
  constructor() {
    super(MODULE_MISSING_MESSAGE);
  }
}

/**
 * Where the Definition tab reads the definition file of a `TemporalWorkflow`
 * entity from. The tab is given one, so that a test can give it another.
 */
export interface DefinitionSource {
  getEntityDefinition(entityRef: string): Promise<WorkflowDefinitionResponse>;
}

/**
 * Reads the definition file of a `TemporalWorkflow` entity from the
 * Temporal backend plugin (the route of
 * `@kwkevinchan/backstage-plugin-temporal-backend-module-zigflow`).
 */
export class DefinitionClient implements DefinitionSource {
  constructor(
    private readonly apis: { discoveryApi: DiscoveryApi; fetchApi: FetchApi },
  ) {}

  async getEntityDefinition(
    entityRef: string,
  ): Promise<WorkflowDefinitionResponse> {
    const baseUrl = await this.apis.discoveryApi.getBaseUrl('temporal');
    const response = await this.apis.fetchApi.fetch(
      `${baseUrl}${buildEntityDefinitionPath(parseEntityRef(entityRef))}`,
    );
    if (response.status === 404 && !(await hasErrorBody(response.clone()))) {
      // No such route: the backend module is not installed.
      throw new ModuleMissingError();
    }
    if (!response.ok) throw await ResponseError.fromResponse(response);
    return (await response.json()) as WorkflowDefinitionResponse;
  }
}
