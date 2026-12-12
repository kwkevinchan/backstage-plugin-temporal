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

import { InputError } from '@backstage/errors';
import {
  coreServices,
  createBackendModule,
} from '@backstage/backend-plugin-api';
import { actionsRegistryServiceRef } from '@backstage/backend-plugin-api/alpha';
import { catalogServiceRef } from '@backstage/plugin-catalog-node';
import type { WorkflowIdReusePolicy } from '@kwkevinchan/backstage-plugin-temporal-common';
import { TemporalPluginClient } from '@kwkevinchan/backstage-plugin-temporal-node';
import { registerTemporalActions, WORKFLOW_ID_REUSE_POLICIES } from './actions';

/**
 * Module of the Temporal plugin that registers the actions
 * `temporal:list-workflows`, `temporal:get-workflow`,
 * `temporal:start-workflow`, `temporal:signal-workflow` and
 * `temporal:update-workflow` in the actions registry. They call the Temporal
 * backend plugin as the user who invokes the action, so its permission
 * checks and audit records apply; the actions that change workflows need
 * its operations (`temporal.control.enabled`, on by default). A principal
 * that is not a signed-in user can invoke the actions that change workflows
 * only with `temporal.actions.allowServiceWrites`. A service principal is
 * then recorded as `plugin:temporal`, and the Temporal backend does not
 * apply permission policies to it. `get-workflow` also tells when a run waits
 * for approval (`inputRequired`, `awaited`) and, for the workflow types in
 * `temporal.actions.resultSummary.workflowTypes`, returns a bounded `summary`
 * and `artifacts` of a completed run.
 *
 * @public
 */
export const temporalActionsModule = createBackendModule({
  pluginId: 'temporal',
  moduleId: 'actions',
  register(reg) {
    reg.registerInit({
      deps: {
        actionsRegistry: actionsRegistryServiceRef,
        discovery: coreServices.discovery,
        auth: coreServices.auth,
        config: coreServices.rootConfig,
        catalog: catalogServiceRef,
      },
      async init({ actionsRegistry, discovery, auth, config, catalog }) {
        const rawReusePolicy = config.getOptionalString(
          'temporal.actions.defaultWorkflowIdReusePolicy',
        );
        let defaultWorkflowIdReusePolicy: WorkflowIdReusePolicy | undefined;
        if (rawReusePolicy !== undefined) {
          if (
            !(WORKFLOW_ID_REUSE_POLICIES as readonly string[]).includes(
              rawReusePolicy,
            )
          ) {
            throw new InputError(
              `Invalid temporal.actions.defaultWorkflowIdReusePolicy "${rawReusePolicy}". Expected one of: ${WORKFLOW_ID_REUSE_POLICIES.join(
                ', ',
              )}`,
            );
          }
          defaultWorkflowIdReusePolicy =
            rawReusePolicy as WorkflowIdReusePolicy;
        }
        registerTemporalActions(actionsRegistry, {
          client: new TemporalPluginClient(discovery, auth),
          auth,
          catalog,
          appBaseUrl: config.getString('app.baseUrl'),
          pagePath: config.getOptionalString('temporal.pagePath'),
          allowServiceWrites:
            config.getOptionalBoolean('temporal.actions.allowServiceWrites') ??
            false,
          defaultWorkflowIdReusePolicy,
          resultSummaryWorkflowTypes:
            config.getOptionalStringArray(
              'temporal.actions.resultSummary.workflowTypes',
            ) ?? [],
          // As the Temporal backend plugin reads it.
          defaultNamespace:
            config.getOptionalString('temporal.connection.defaultNamespace') ??
            'default',
        });
      },
    });
  },
});
