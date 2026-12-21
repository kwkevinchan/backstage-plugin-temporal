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

export interface Config {
  temporal?: {
    /**
     * In-process Temporal activity worker that executes embedded `scaffolder:`
     * blocks of `TemporalTemplate` entities opting into
     * `spec.scaffolderExecution: in-process`.
     */
    scaffolderWorker?: {
      /**
       * Enable starting the in-process Temporal activity worker.
       * Defaults to `false`.
       */
      enabled?: boolean;
      /**
       * Temporal task queue polled by the worker for `executeScaffolderBlock`
       * activities. Defaults to `'backstage-scaffolder-worker'`.
       */
      taskQueue?: string;
      /**
       * Temporal namespace the worker connects to. Defaults to
       * `temporal.connection.defaultNamespace` (or `'default'`). Must be
       * listed in `temporal.connection.namespaces`.
       */
      namespace?: string;
      /**
       * Explicit allowlist of action IDs the worker may execute (built-in
       * scaffolder actions, actions added via the extension point, and
       * Backstage actions registry actions). Defaults to an empty array
       * (every action is rejected).
       */
      allowedActions?: string[];
      /**
       * Maximum number of concurrent `executeScaffolderBlock` activities per
       * Backstage backend process. Defaults to `4`.
       */
      maxConcurrentActivityTaskExecutions?: number;
      /**
       * Interval in milliseconds between periodic Temporal activity heartbeats
       * sent while steps execute. Defaults to `15000`.
       */
      heartbeatIntervalMs?: number;
      /**
       * Graceful shutdown period in milliseconds to wait for in-flight
       * activities to finish when Backstage stops. If a step is still running
       * when it ends, the Temporal worker is forced to stop 5 seconds later
       * (`shutdownForceTime`), so a shutdown takes at most this period plus
       * 5 seconds. Defaults to `30000`.
       */
      shutdownGraceTimeMs?: number;
    };
  };
}
