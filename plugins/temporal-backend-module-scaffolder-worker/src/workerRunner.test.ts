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

import { mockServices } from '@backstage/backend-test-utils';
import {
  ScaffolderWorkerRunner,
  SHUTDOWN_FORCE_BUFFER_MS,
} from './workerRunner';
import type { ScaffolderWorkerConfig } from './config';
import type { WorkerCreateOptions } from './temporalWorkerBinding';

function makeConfig(): ScaffolderWorkerConfig {
  return {
    enabled: true,
    taskQueue: 'backstage-scaffolder-worker',
    namespace: 'default',
    allowedActions: new Set(['fetch:template']),
    maxConcurrentActivityTaskExecutions: 4,
    heartbeatIntervalMs: 15_000,
    shutdownGraceTimeMs: 30_000,
    requireScmUserCredentials: false,
    temporal: {
      address: '127.0.0.1:7233',
      tls: false,
      auth: { type: 'none' },
      defaultNamespace: 'default',
      namespaces: ['default'],
      searchAttributes: {},
    },
  };
}

describe('ScaffolderWorkerRunner', () => {
  it('does not block start() when Temporal is unreachable, retries with backoff, and shuts down cleanly', async () => {
    let connectAttempts = 0;
    let workerResolve!: () => void;
    let receivedWorkerOpts: WorkerCreateOptions | undefined;
    const workerShutdown = jest.fn(() => {
      workerResolve();
    });
    const connectionClose = jest.fn(async () => undefined);
    let workerCreatedResolve!: () => void;
    const workerCreated = new Promise<void>(resolve => {
      workerCreatedResolve = resolve;
    });

    const runner = new ScaffolderWorkerRunner({
      config: makeConfig(),
      logger: mockServices.logger.mock(),
      executeScaffolderBlock: async () => ({}),
      initialBackoffMs: 15,
      maxBackoffMs: 30,
      connect: async () => {
        connectAttempts += 1;
        if (connectAttempts < 3) {
          throw new Error('Temporal unavailable');
        }
        return { close: connectionClose };
      },
      createWorker: async opts => {
        receivedWorkerOpts = opts;
        workerCreatedResolve();
        return {
          run: () =>
            new Promise<void>(resolve => {
              workerResolve = resolve;
            }),
          shutdown: workerShutdown,
        };
      },
    });

    // start() returns synchronously without awaiting connection or worker.run().
    runner.start();
    await workerCreated;
    expect(connectAttempts).toBe(3);
    expect(receivedWorkerOpts?.shutdownGraceTime).toBe(30_000);
    expect(receivedWorkerOpts?.shutdownForceTime).toBe(
      30_000 + SHUTDOWN_FORCE_BUFFER_MS,
    );

    await runner.stop();
    expect(workerShutdown).toHaveBeenCalledTimes(1);
    expect(connectionClose).toHaveBeenCalledTimes(1);
  });
});
