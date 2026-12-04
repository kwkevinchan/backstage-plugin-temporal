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

/**
 * Alpha API of the Temporal backend plugin: the default factory of the access
 * service (`temporalAccessServiceFactory`) and the permission rules and
 * conditions of the `temporal-workflow` resource type for permission policies.
 * Service refs, extension points and visibility query helpers live in
 * `@kwkevinchan/backstage-plugin-temporal-node`. This entry point does not
 * load the plugin itself.
 *
 * @packageDocumentation
 */

// The first statement after `@packageDocumentation` has to be an export that
// declaration emit keeps. An import here is erased from the `.d.ts` and
// takes the package comment with it.
export { temporalAccessServiceFactory } from './access/temporalAccessServiceFactory';
export { temporalHistoryStepsServiceFactory } from './temporalHistoryStepsServiceFactory';

import { createConditionExports } from '@backstage/plugin-permission-node';
import { temporalWorkflowPermissionResourceRef } from '@kwkevinchan/backstage-plugin-temporal-node/alpha';
import { temporalWorkflowPermissionRules } from './access/rules';

export { temporalWorkflowPermissionRules };

const { conditions, createConditionalDecision } = createConditionExports({
  resourceRef: temporalWorkflowPermissionResourceRef,
  rules: temporalWorkflowPermissionRules,
});

/**
 * Conditions of the `temporal-workflow` resource type, for permission
 * policies: `hasWorkflowType`, `hasTaskQueue`, `inNamespace` and
 * `isInitiator`.
 *
 * @alpha
 */
export const temporalWorkflowConditions = conditions;

/**
 * Makes a conditional decision for `temporal.workflow.list` from
 * {@link temporalWorkflowConditions}.
 *
 * @alpha
 */
export const createTemporalWorkflowConditionalDecision =
  createConditionalDecision;

export {
  excludeInternalTemporalTemplatesCondition,
  restrictInternalTemporalTemplates,
} from './access/internalTemplates';
