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
 * Node library `@kwkevinchan/backstage-plugin-temporal-node` for backend
 * plugins and modules: the shared Temporal connection service
 * (`temporalServiceRef`), the HTTP client for the Temporal backend plugin
 * (`TemporalPluginClient`), and namespace resolution helpers.
 *
 * @packageDocumentation
 */

export {
  DefaultTemporalService,
  readTemporalServiceOptions,
  temporalServiceRef,
  type TemporalConnectionAuth,
  type TemporalSearchAttributeNames,
  type TemporalService,
  type TemporalServiceOptions,
} from './TemporalService';
export {
  buildWorkflowUrl,
  continuedAsNewRunIdOf,
  TemporalPluginClient,
} from './client';
export {
  resolveWorkflowNamespace,
  type WorkflowNamespaceOptions,
} from './workflowNamespace';
