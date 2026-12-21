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
import { catalogProcessingExtensionPoint } from '@backstage/plugin-catalog-node';
import { TemporalTemplateEntityProcessor } from './TemporalTemplateEntityProcessor';
import { TemporalWorkflowEntityProcessor } from './TemporalWorkflowEntityProcessor';

/**
 * Catalog module that adds the `TemporalWorkflow` kind and (when
 * `temporal.templates.enabled: true`) processes `TemporalTemplate` entities.
 *
 * @public
 */
export const catalogModuleTemporalWorkflowKind = createBackendModule({
  pluginId: 'catalog',
  moduleId: 'temporal-workflow-kind',
  register(reg) {
    reg.registerInit({
      deps: {
        catalog: catalogProcessingExtensionPoint,
        config: coreServices.rootConfig,
        logger: coreServices.logger,
      },
      async init({ catalog, config, logger }) {
        catalog.addProcessor(new TemporalWorkflowEntityProcessor());
        const templatesEnabled =
          config.getOptionalBoolean('temporal.templates.enabled') ?? false;
        const defaultActivityTaskQueue = config.getOptionalString(
          'temporal.scaffolderWorker.taskQueue',
        );
        if (templatesEnabled) {
          logger.warn(
            "TemporalTemplate processing is enabled (temporal.templates.enabled: true). For templates using the deprecated external-task mode (default), ensure your Backstage Permission Policy restricts 'temporal.io/internal-execution-template: true' entities to service principals (for example using restrictInternalTemporalTemplates from '@kwkevinchan/backstage-plugin-temporal-backend/alpha'). Templates with spec.scaffolderExecution: in-process emit no hidden execution templates.",
          );
        }
        catalog.addProcessor(
          new TemporalTemplateEntityProcessor({
            enabled: templatesEnabled,
            defaultActivityTaskQueue,
          }),
        );
      },
    });
  },
});
