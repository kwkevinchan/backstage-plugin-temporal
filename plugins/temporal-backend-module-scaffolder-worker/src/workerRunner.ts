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
import { TEMPORAL_SCAFFOLDER_BLOCK_ACTIVITY_NAME } from '@kwkevinchan/backstage-plugin-temporal-common';
import type { ScaffolderWorkerConfig } from './config';
import type { ExecuteScaffolderBlockInput } from './executeScaffolderBlock';
import type { JsonObject } from '@backstage/types';
import {
  loadTemporalWorkerRuntime,
  type WorkerConnectionLike,
  type WorkerConnectionOptions,
  type WorkerCreateOptions,
  type WorkerLike,
} from './temporalWorkerBinding';

export type { WorkerConnectionLike, WorkerLike };

export interface ScaffolderWorkerRunnerOptions {
  config: ScaffolderWorkerConfig;
  logger: LoggerService;
  executeScaffolderBlock: (
    input: ExecuteScaffolderBlockInput,
  ) => Promise<JsonObject>;
  initialBackoffMs?: number;
  maxBackoffMs?: number;
  connect?: (options: WorkerConnectionOptions) => Promise<WorkerConnectionLike>;
  createWorker?: (options: WorkerCreateOptions) => Promise<WorkerLike>;
}

const DEFAULT_INITIAL_BACKOFF_MS = 1_000;
const DEFAULT_MAX_BACKOFF_MS = 30_000;
/** Extra buffer after `shutdownGraceTimeMs` before the Temporal SDK force-exits the worker. */
export const SHUTDOWN_FORCE_BUFFER_MS = 5_000;

/**
 * Manages the lifecycle of the single-queue, single-namespace Temporal
 * activity worker. `start()` returns immediately so Backstage startup is never
 * blocked when Temporal is unreachable; connection failures retry with
 * exponential backoff until `stop()` is called.
 */
export class ScaffolderWorkerRunner {
  readonly #config: ScaffolderWorkerConfig;
  readonly #logger: LoggerService;
  readonly #executeScaffolderBlock: (
    input: ExecuteScaffolderBlockInput,
  ) => Promise<JsonObject>;
  readonly #initialBackoffMs: number;
  readonly #maxBackoffMs: number;
  readonly #connect: (
    options: WorkerConnectionOptions,
  ) => Promise<WorkerConnectionLike>;
  readonly #createWorker: (options: WorkerCreateOptions) => Promise<WorkerLike>;

  #stopped = false;
  #loopPromise?: Promise<void>;
  #activeWorker?: WorkerLike;
  #activeConnection?: WorkerConnectionLike;
  #sleepAbortController?: AbortController;

  constructor(options: ScaffolderWorkerRunnerOptions) {
    this.#config = options.config;
    this.#logger = options.logger.child({
      component: 'temporal-scaffolder-worker',
      namespace: options.config.namespace,
      taskQueue: options.config.taskQueue,
    });
    this.#executeScaffolderBlock = options.executeScaffolderBlock;
    this.#initialBackoffMs =
      options.initialBackoffMs ?? DEFAULT_INITIAL_BACKOFF_MS;
    this.#maxBackoffMs = options.maxBackoffMs ?? DEFAULT_MAX_BACKOFF_MS;
    this.#connect =
      options.connect ??
      (opts => loadTemporalWorkerRuntime().NativeConnection.connect(opts));
    this.#createWorker =
      options.createWorker ??
      (opts => loadTemporalWorkerRuntime().Worker.create(opts));
  }

  /**
   * Starts the background connect/run loop without blocking the caller.
   */
  start(): void {
    if (this.#loopPromise || this.#stopped) {
      return;
    }
    this.#loopPromise = this.#runLoop();
  }

  /**
   * Stops polling for new tasks, waits for in-flight activities up to
   * `shutdownGraceTimeMs`, and closes the Temporal connection.
   */
  async stop(): Promise<void> {
    this.#stopped = true;
    this.#sleepAbortController?.abort();

    if (this.#activeWorker) {
      try {
        this.#activeWorker.shutdown();
      } catch (err) {
        this.#logger.warn(
          'Failed to initiate Temporal scaffolder worker shutdown',
          err instanceof Error ? err : undefined,
        );
      }
    }

    if (this.#loopPromise) {
      await this.#loopPromise;
    }

    if (this.#activeConnection) {
      const conn = this.#activeConnection;
      this.#activeConnection = undefined;
      await conn.close().catch(() => undefined);
    }
  }

  async #runLoop(): Promise<void> {
    let backoffMs = this.#initialBackoffMs;
    const { temporal } = this.#config;
    const bearer = temporal.auth?.type === 'bearer';
    const connectionOptions: WorkerConnectionOptions = {
      address: temporal.address,
      tls: temporal.tls === true,
      ...(bearer && temporal.auth?.type === 'bearer'
        ? { apiKey: temporal.auth.token }
        : {}),
    };

    while (!this.#stopped) {
      let connection: WorkerConnectionLike | undefined;
      try {
        this.#logger.info('Connecting Temporal scaffolder activity worker', {
          address: temporal.address,
          tls: temporal.tls === true,
        });
        connection = await this.#connect(connectionOptions);
        this.#activeConnection = connection;

        if (this.#stopped) {
          break;
        }

        const worker = await this.#createWorker({
          connection,
          namespace: this.#config.namespace,
          taskQueue: this.#config.taskQueue,
          activities: {
            [TEMPORAL_SCAFFOLDER_BLOCK_ACTIVITY_NAME]:
              this.#executeScaffolderBlock,
          },
          maxConcurrentActivityTaskExecutions:
            this.#config.maxConcurrentActivityTaskExecutions,
          shutdownGraceTime: this.#config.shutdownGraceTimeMs,
          shutdownForceTime:
            this.#config.shutdownGraceTimeMs + SHUTDOWN_FORCE_BUFFER_MS,
        });
        this.#activeWorker = worker;

        if (this.#stopped) {
          worker.shutdown();
        }

        backoffMs = this.#initialBackoffMs;
        this.#logger.info('Temporal scaffolder activity worker started');
        await worker.run();
        this.#logger.info('Temporal scaffolder activity worker stopped');
      } catch (err) {
        if (!this.#stopped) {
          this.#logger.warn(
            `Temporal scaffolder activity worker failed; retrying in ${backoffMs}ms`,
            err instanceof Error ? err : { error: String(err) },
          );
        }
      } finally {
        this.#activeWorker = undefined;
        if (connection) {
          this.#activeConnection = undefined;
          await connection.close().catch(() => undefined);
        }
      }

      if (this.#stopped) {
        break;
      }

      await this.#sleep(backoffMs);
      backoffMs = Math.min(backoffMs * 2, this.#maxBackoffMs);
    }
  }

  #sleep(ms: number): Promise<void> {
    if (this.#stopped) {
      return Promise.resolve();
    }
    const controller = new AbortController();
    this.#sleepAbortController = controller;
    return new Promise<void>(resolve => {
      const cleanup = () => {
        if (this.#sleepAbortController === controller) {
          this.#sleepAbortController = undefined;
        }
        resolve();
      };
      const timer = setTimeout(() => {
        controller.signal.removeEventListener('abort', onAbort);
        cleanup();
      }, ms);
      function onAbort() {
        clearTimeout(timer);
        cleanup();
      }
      if (typeof timer.unref === 'function') {
        timer.unref();
      }
      controller.signal.addEventListener('abort', onAbort, { once: true });
    });
  }
}
