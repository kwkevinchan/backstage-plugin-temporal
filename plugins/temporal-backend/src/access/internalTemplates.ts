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
  AuthorizeResult,
  type PermissionCondition,
  type PermissionCriteria,
  type PolicyDecision,
} from '@backstage/plugin-permission-common';
import type {
  PolicyQuery,
  PolicyQueryUser,
} from '@backstage/plugin-permission-node';
import { TEMPORAL_INTERNAL_EXECUTION_ANNOTATION } from '@kwkevinchan/backstage-plugin-temporal-common';

const CATALOG_ENTITY_READ_PERMISSION = 'catalog.entity.read';
const CATALOG_ENTITY_RESOURCE_TYPE = 'catalog-entity';

/**
 * Catalog permission condition excluding hidden `TemporalTemplate` execution
 * templates (`temporal.io/internal-execution-template: 'true'`).
 *
 * Use with `allOf` inside `createCatalogConditionalDecision` when your
 * Permission Policy already defines custom `catalog.entity.read` conditions.
 *
 * @alpha
 * @deprecated Prefer `spec.scaffolderExecution: in-process` with
 * `@kwkevinchan/backstage-plugin-temporal-backend-module-scaffolder-worker`,
 * which emits no hidden execution templates.
 */
export const excludeInternalTemporalTemplatesCondition: PermissionCriteria<
  PermissionCondition<'catalog-entity'>
> = {
  not: {
    rule: 'HAS_ANNOTATION',
    resourceType: CATALOG_ENTITY_RESOURCE_TYPE,
    params: {
      annotation: TEMPORAL_INTERNAL_EXECUTION_ANNOTATION,
      value: 'true',
    },
  },
};

/**
 * Permission Policy helper that hides `TemporalTemplate` execution templates
 * (`temporal.io/internal-execution-template: 'true'`) from signed-in human
 * users while leaving unauthenticated calls (`!user`) and all other permissions
 * untouched (`undefined`). Service principals (such as a Temporal Worker) do
 * not enter `PermissionPolicy` and are authorized directly by
 * `ServerPermissionClient`.
 *
 * Call in `PermissionPolicy.handle(request, user)` after any explicit `DENY`
 * checks for `catalog.entity.read` (returning `CONDITIONAL` early would
 * otherwise widen a policy that denies `catalog.entity.read` for certain users):
 * ```ts
 * const decision = restrictInternalTemporalTemplates(request, user);
 * if (decision) return decision;
 * ```
 *
 * @alpha
 * @deprecated Prefer `spec.scaffolderExecution: in-process` with
 * `@kwkevinchan/backstage-plugin-temporal-backend-module-scaffolder-worker`,
 * which emits no hidden execution templates.
 */
export function restrictInternalTemporalTemplates(
  request: PolicyQuery,
  user?: PolicyQueryUser,
): PolicyDecision | undefined {
  const permission = request.permission as {
    name?: unknown;
    resourceType?: unknown;
  };
  if (
    permission.name !== CATALOG_ENTITY_READ_PERMISSION ||
    permission.resourceType !== CATALOG_ENTITY_RESOURCE_TYPE
  ) {
    return undefined;
  }
  if (!user) {
    return undefined;
  }
  return {
    result: AuthorizeResult.CONDITIONAL,
    pluginId: 'catalog',
    resourceType: CATALOG_ENTITY_RESOURCE_TYPE,
    conditions: excludeInternalTemporalTemplatesCondition,
  };
}
