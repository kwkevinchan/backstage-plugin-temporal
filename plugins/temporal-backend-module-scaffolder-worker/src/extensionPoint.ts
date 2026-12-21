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

import { createExtensionPoint } from '@backstage/backend-plugin-api';
import type { TemplateAction } from '@backstage/plugin-scaffolder-node';

/**
 * Extension point for registering additional Scaffolder `TemplateAction`
 * implementations in the in-process Temporal scaffolder worker. Registered
 * actions still must be listed in `temporal.scaffolderWorker.allowedActions`
 * before any `TemporalTemplate` block may invoke them.
 *
 * @public
 */
export interface TemporalScaffolderWorkerActionsExtensionPoint {
  addActions(...actions: TemplateAction<any, any, any>[]): void;
}

/**
 * Extension point for adding custom Scaffolder actions to
 * {@link temporalScaffolderWorkerModule}.
 *
 * @public
 */
export const temporalScaffolderWorkerActionsExtensionPoint =
  createExtensionPoint<TemporalScaffolderWorkerActionsExtensionPoint>({
    id: 'temporal.scaffolderWorker.actions',
  });
