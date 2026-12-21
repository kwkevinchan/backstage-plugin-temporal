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
  coreServices,
  createBackendModule,
} from '@backstage/backend-plugin-api';
import { actionsServiceRef } from '@backstage/backend-plugin-api/alpha';
import { ScmIntegrations } from '@backstage/integration';
import { catalogServiceRef } from '@backstage/plugin-catalog-node';
import {
  createCatalogRegisterAction,
  createFetchTemplateAction,
} from '@backstage/plugin-scaffolder-backend';
import { createPublishGithubAction } from '@backstage/plugin-scaffolder-backend-module-github';
import type { TemplateAction } from '@backstage/plugin-scaffolder-node';
import { readScaffolderWorkerConfig } from './config';
import { createExecuteScaffolderBlockActivity } from './executeScaffolderBlock';
import { temporalScaffolderWorkerActionsExtensionPoint } from './extensionPoint';
import { ScaffolderWorkerRunner } from './workerRunner';

/**
 * Backend module of the Temporal plugin that runs an in-process Temporal
 * activity worker for `TemporalTemplate` entities opting into
 * `spec.scaffolderExecution: in-process`.
 *
 * Disabled by default (`temporal.scaffolderWorker.enabled: false`). When
 * enabled, registers built-in `fetch:template`, `publish:github`, and
 * `catalog:register` actions alongside actions added through
 * {@link temporalScaffolderWorkerActionsExtensionPoint} and Backstage's
 * actions registry, enforcing the explicit `allowedActions` allowlist.
 *
 * @public
 */
export const temporalScaffolderWorkerModule = createBackendModule({
  pluginId: 'temporal',
  moduleId: 'scaffolder-worker',
  register(reg) {
    const extraActions: TemplateAction<any, any, any>[] = [];
    reg.registerExtensionPoint(temporalScaffolderWorkerActionsExtensionPoint, {
      addActions(...actions) {
        extraActions.push(...actions);
      },
    });

    reg.registerInit({
      deps: {
        config: coreServices.rootConfig,
        logger: coreServices.logger,
        lifecycle: coreServices.lifecycle,
        auth: coreServices.auth,
        urlReader: coreServices.urlReader,
        catalog: catalogServiceRef,
        actionsService: actionsServiceRef,
      },
      async init({
        config,
        logger,
        lifecycle,
        auth,
        urlReader,
        catalog,
        actionsService,
      }) {
        const workerConfig = readScaffolderWorkerConfig(config, logger);
        if (!workerConfig) {
          logger.debug(
            'Temporal scaffolder worker is disabled (temporal.scaffolderWorker.enabled is not true).',
          );
          return;
        }

        const integrations = ScmIntegrations.fromConfig(config);
        const actionsById = new Map<string, TemplateAction<any, any, any>>();
        const builtInActions: TemplateAction<any, any, any>[] = [
          createFetchTemplateAction({
            reader: urlReader,
            integrations,
            requireScmUserCredentials: workerConfig.requireScmUserCredentials,
          }),
          createPublishGithubAction({
            integrations,
            config,
            requireScmUserCredentials: workerConfig.requireScmUserCredentials,
          }),
          createCatalogRegisterAction({
            catalog,
            integrations,
          }),
        ];
        for (const action of builtInActions) {
          actionsById.set(action.id, action);
        }
        for (const action of extraActions) {
          actionsById.set(action.id, action);
        }

        const executeScaffolderBlock = createExecuteScaffolderBlockActivity({
          catalog,
          auth,
          logger,
          actionsService,
          actionsById,
          allowedActions: workerConfig.allowedActions,
          defaultNamespace: workerConfig.temporal.defaultNamespace,
          heartbeatIntervalMs: workerConfig.heartbeatIntervalMs,
          shutdownGraceTimeMs: workerConfig.shutdownGraceTimeMs,
          workingDirectory: workerConfig.workingDirectory,
        });

        const runner = new ScaffolderWorkerRunner({
          config: workerConfig,
          logger,
          executeScaffolderBlock,
        });

        lifecycle.addStartupHook(() => {
          runner.start();
        });
        lifecycle.addShutdownHook(async () => {
          await runner.stop();
        });
      },
    });
  },
});
