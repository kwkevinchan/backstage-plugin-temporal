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
 * In-process Temporal activity worker module for executing embedded
 * `scaffolder:` blocks of `TemporalTemplate` entities directly inside the
 * Backstage backend.
 *
 * @packageDocumentation
 */

export { temporalScaffolderWorkerModule as default } from './module';
export { temporalScaffolderWorkerModule } from './module';
export { DEFAULT_SCAFFOLDER_WORKER_TASK_QUEUE } from './config';
export {
  temporalScaffolderWorkerActionsExtensionPoint,
  type TemporalScaffolderWorkerActionsExtensionPoint,
} from './extensionPoint';
export type { ExecuteScaffolderBlockInput } from './executeScaffolderBlock';
