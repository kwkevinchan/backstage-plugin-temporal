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
  createBackendModule,
  createServiceFactory,
} from '@backstage/backend-plugin-api';
import { actionsServiceRef } from '@backstage/backend-plugin-api/alpha';
import { mockServices, startTestBackend } from '@backstage/backend-test-utils';
import { catalogServiceMock } from '@backstage/plugin-catalog-node/testUtils';
import { createTemplateAction } from '@backstage/plugin-scaffolder-node';
import { temporalScaffolderWorkerActionsExtensionPoint } from './extensionPoint';
import { temporalScaffolderWorkerModule } from './module';
import { loadTemporalWorkerRuntime } from './temporalWorkerBinding';

describe('temporalScaffolderWorkerModule', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('does not connect to Temporal or create a worker when disabled (default)', async () => {
    const runtime = loadTemporalWorkerRuntime();
    const connectSpy = jest.spyOn(runtime.NativeConnection, 'connect');
    const createWorkerSpy = jest.spyOn(runtime.Worker, 'create');

    const backend = await startTestBackend({
      features: [
        temporalScaffolderWorkerModule,
        catalogServiceMock.factory({ entities: [] }),
        createServiceFactory({
          service: actionsServiceRef,
          deps: {},
          factory: () => ({
            list: async () => ({ actions: [] }),
            invoke: async () => ({ output: {} }),
          }),
        }),
        mockServices.rootConfig.factory({
          data: {
            temporal: {
              connection: { address: '127.0.0.1:7233' },
            },
          },
        }),
      ],
    });
    await backend.stop();

    expect(connectSpy).not.toHaveBeenCalled();
    expect(createWorkerSpy).not.toHaveBeenCalled();
  });

  it('rejects startup when scaffolderWorker.namespace is outside temporal.connection.namespaces', async () => {
    await expect(
      startTestBackend({
        features: [
          temporalScaffolderWorkerModule,
          catalogServiceMock.factory({ entities: [] }),
          createServiceFactory({
            service: actionsServiceRef,
            deps: {},
            factory: () => ({
              list: async () => ({ actions: [] }),
              invoke: async () => ({ output: {} }),
            }),
          }),
          mockServices.rootConfig.factory({
            data: {
              temporal: {
                connection: {
                  address: '127.0.0.1:7233',
                  namespaces: ['default'],
                },
                scaffolderWorker: {
                  enabled: true,
                  namespace: 'forbidden-ns',
                },
              },
            },
          }),
        ],
      }),
    ).rejects.toThrow(/forbidden-ns/);
  });

  it('starts the backend cleanly even when Temporal is unreachable and registers extension-point actions', async () => {
    const runtime = loadTemporalWorkerRuntime();
    const connectSpy = jest
      .spyOn(runtime.NativeConnection, 'connect')
      .mockRejectedValue(new Error('ECONNREFUSED'));

    const customAction = createTemplateAction({
      id: 'acme:custom-step',
      handler: async () => undefined,
    });
    const customModule = createBackendModule({
      pluginId: 'temporal',
      moduleId: 'custom-scaffolder-actions',
      register(reg) {
        reg.registerInit({
          deps: {
            workerActions: temporalScaffolderWorkerActionsExtensionPoint,
          },
          async init({ workerActions }) {
            workerActions.addActions(customAction);
          },
        });
      },
    });

    const backend = await startTestBackend({
      features: [
        temporalScaffolderWorkerModule,
        customModule,
        catalogServiceMock.factory({ entities: [] }),
        createServiceFactory({
          service: actionsServiceRef,
          deps: {},
          factory: () => ({
            list: async () => ({ actions: [] }),
            invoke: async () => ({ output: {} }),
          }),
        }),
        mockServices.rootConfig.factory({
          data: {
            temporal: {
              connection: {
                address: '127.0.0.1:19999',
                namespaces: ['default'],
              },
              scaffolderWorker: {
                enabled: true,
                taskQueue: 'backstage-scaffolder-worker',
                allowedActions: ['acme:custom-step'],
              },
            },
          },
        }),
      ],
    });

    // Give the background startup hook one tick to attempt connecting.
    await new Promise(r => setTimeout(r, 20));
    expect(connectSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        address: '127.0.0.1:19999',
        tls: false,
      }),
    );

    await backend.stop();
  });
});
