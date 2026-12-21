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

import type { LoggerService } from '@backstage/backend-plugin-api';
import type { Config } from '@backstage/config';
import { InputError } from '@backstage/errors';
import { isValidNamespaceName } from '@kwkevinchan/backstage-plugin-temporal-common';
import { NAME_PATTERN_SOURCES } from '@kwkevinchan/backstage-plugin-temporal-common/alpha';
import {
  readTemporalServiceOptions,
  type TemporalServiceOptions,
} from '@kwkevinchan/backstage-plugin-temporal-node';

/**
 * Default Temporal task queue polled by the in-process scaffolder worker.
 *
 * @public
 */
export const DEFAULT_SCAFFOLDER_WORKER_TASK_QUEUE =
  'backstage-scaffolder-worker';

export const DEFAULT_MAX_CONCURRENT_ACTIVITIES = 4;
export const DEFAULT_HEARTBEAT_INTERVAL_MS = 15_000;
export const DEFAULT_SHUTDOWN_GRACE_TIME_MS = 30_000;

const TASK_QUEUE_PATTERN = new RegExp(NAME_PATTERN_SOURCES.taskQueue);

export interface ScaffolderWorkerConfig {
  enabled: boolean;
  taskQueue: string;
  namespace: string;
  allowedActions: Set<string>;
  maxConcurrentActivityTaskExecutions: number;
  heartbeatIntervalMs: number;
  shutdownGraceTimeMs: number;
  requireScmUserCredentials: boolean;
  workingDirectory?: string;
  temporal: TemporalServiceOptions;
}

function readPositiveInt(
  config: Config,
  key: string,
  defaultValue: number,
): number {
  const value = config.getOptionalNumber(key);
  if (value === undefined) return defaultValue;
  if (!Number.isInteger(value) || value <= 0) {
    throw new InputError(`${key} must be a positive integer, got ${value}`);
  }
  return value;
}

/**
 * Reads and validates `temporal.scaffolderWorker` configuration.
 * Returns `undefined` when `temporal.scaffolderWorker.enabled` is not `true`.
 */
export function readScaffolderWorkerConfig(
  config: Config,
  logger?: LoggerService,
): ScaffolderWorkerConfig | undefined {
  const enabled =
    config.getOptionalBoolean('temporal.scaffolderWorker.enabled') ?? false;
  if (!enabled) {
    return undefined;
  }

  const temporal = readTemporalServiceOptions(config, logger);
  const namespace =
    config.getOptionalString('temporal.scaffolderWorker.namespace')?.trim() ||
    temporal.defaultNamespace;
  if (!isValidNamespaceName(namespace)) {
    throw new InputError(
      `Invalid temporal.scaffolderWorker.namespace: ${namespace}`,
    );
  }
  if (!temporal.namespaces.includes(namespace)) {
    throw new InputError(
      `temporal.scaffolderWorker.namespace "${namespace}" is not in temporal.connection.namespaces (${temporal.namespaces.join(
        ', ',
      )})`,
    );
  }

  const taskQueue =
    config.getOptionalString('temporal.scaffolderWorker.taskQueue')?.trim() ||
    DEFAULT_SCAFFOLDER_WORKER_TASK_QUEUE;
  if (!TASK_QUEUE_PATTERN.test(taskQueue)) {
    throw new InputError(
      `Invalid temporal.scaffolderWorker.taskQueue: ${taskQueue}`,
    );
  }

  const rawAllowedActions =
    config.getOptionalStringArray('temporal.scaffolderWorker.allowedActions') ??
    [];
  const allowedActions = new Set(
    rawAllowedActions.map(id => id.trim()).filter(Boolean),
  );

  return {
    enabled: true,
    taskQueue,
    namespace,
    allowedActions,
    maxConcurrentActivityTaskExecutions: readPositiveInt(
      config,
      'temporal.scaffolderWorker.maxConcurrentActivityTaskExecutions',
      DEFAULT_MAX_CONCURRENT_ACTIVITIES,
    ),
    heartbeatIntervalMs: readPositiveInt(
      config,
      'temporal.scaffolderWorker.heartbeatIntervalMs',
      DEFAULT_HEARTBEAT_INTERVAL_MS,
    ),
    shutdownGraceTimeMs: readPositiveInt(
      config,
      'temporal.scaffolderWorker.shutdownGraceTimeMs',
      DEFAULT_SHUTDOWN_GRACE_TIME_MS,
    ),
    requireScmUserCredentials:
      config.getOptionalBoolean('scaffolder.requireScmUserCredentials') ??
      false,
    workingDirectory: config.getOptionalString('backend.workingDirectory'),
    temporal,
  };
}
