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

import { createSpecializedBackend } from '@backstage/backend-app-api';
import {
  coreServices,
  createServiceFactory,
} from '@backstage/backend-plugin-api';
import { metricsServiceRef } from '@backstage/backend-plugin-api/alpha';
import { connectionsServiceFactory } from '@backstage/backend-defaults/alpha';
import {
  createHealthRouter,
  createHttpServer,
  DefaultRootHttpRouter,
  MiddlewareFactory,
} from '@backstage/backend-defaults/rootHttpRouter';
import { HostDiscovery } from '@backstage/backend-defaults/discovery';
import { mockServices, startTestBackend } from '@backstage/backend-test-utils';
import { metricsServiceMock } from '@backstage/backend-test-utils/alpha';
import { catalogServiceMock } from '@backstage/plugin-catalog-node/testUtils';
import { AuthorizeResult } from '@backstage/plugin-permission-common';
import { ConfigReader } from '@backstage/config';
import express from 'express';
import request from 'supertest';
import type { MetricsService } from '@backstage/backend-plugin-api/alpha';
import { temporalAccessServiceFactory } from './access/temporalAccessServiceFactory';
import { temporalPlugin } from './plugin';
import {
  createFakeConnection,
  createFakeWorkflowService,
  deadlineExceeded,
  fakeTemporalServiceFactory,
  ordersEntity,
} from './testUtils';

const list = '/api/temporal/entities/component/default/orders/workflows';

function allowAllPermissions() {
  return mockServices.permissions.mock({
    authorize: jest.fn(async requests =>
      requests.map(() => ({ result: AuthorizeResult.ALLOW })),
    ) as any,
    authorizeConditional: jest.fn(async requests =>
      requests.map(() => ({ result: AuthorizeResult.ALLOW })),
    ) as any,
  });
}

function pluginFeatures(options?: {
  metrics?: unknown;
  connectionError?: unknown;
  workflowService?: ReturnType<typeof createFakeWorkflowService>;
}) {
  const workflowService =
    options?.workflowService ?? createFakeWorkflowService();
  const connection = createFakeConnection(workflowService);
  const permissions = allowAllPermissions();
  const features: any[] = [
    temporalPlugin,
    temporalAccessServiceFactory,
    catalogServiceMock.factory({ entities: [ordersEntity] }),
    fakeTemporalServiceFactory(workflowService, {
      connection,
      connectionError: options?.connectionError,
    }),
    permissions.factory,
  ];
  if (options?.metrics) features.push(options.metrics);
  return { features, workflowService, permissions, connection };
}

describe('temporal plugin metrics', () => {
  it('records temporal.call.duration when metricsServiceRef is provided', async () => {
    const duration = { record: jest.fn() };
    const rejected = { add: jest.fn() };
    const metrics = metricsServiceMock.mock({
      createHistogram: jest.fn(() => duration),
      createCounter: jest.fn(() => rejected),
    });
    const { features } = pluginFeatures({ metrics: metrics.factory });
    const { server } = await startTestBackend({ features });
    const res = await request(server).get(list);
    expect(res.status).toBe(200);
    expect(duration.record).toHaveBeenCalled();
    const attributes = duration.record.mock.calls.map(call => call[1]);
    expect(
      attributes.some(
        (attrs: { operation?: string; 'error.type'?: string }) =>
          attrs.operation === 'listWorkflowExecutions' &&
          attrs['error.type'] === 'none',
      ),
    ).toBe(true);
  });

  it('records a failed Temporal RPC and still returns 503', async () => {
    const duration = { record: jest.fn() };
    const metrics = metricsServiceMock.mock({
      createHistogram: jest.fn(() => duration),
      createCounter: jest.fn(() => ({ add: jest.fn() })),
    });
    const workflowService = createFakeWorkflowService();
    workflowService.listWorkflowExecutions.mockRejectedValue(
      deadlineExceeded(),
    );
    const { features } = pluginFeatures({
      metrics: metrics.factory,
      workflowService,
    });
    const { server } = await startTestBackend({ features });
    const res = await request(server).get(list);
    expect(res.status).toBe(503);
    expect(
      duration.record.mock.calls.some(
        ([, attrs]) =>
          attrs.operation === 'listWorkflowExecutions' &&
          attrs['error.type'] === 'DEADLINE_EXCEEDED',
      ),
    ).toBe(true);
  });

  it('does not change the route when the metrics implementation throws', async () => {
    const throwing: MetricsService = {
      createHistogram: () => ({
        record: () => {
          throw new Error('metrics down');
        },
      }),
      createCounter: () => ({
        add: () => {
          throw new Error('metrics down');
        },
      }),
      createUpDownCounter: () => ({ add: jest.fn() }),
      createGauge: () => ({ record: jest.fn() }),
      createObservableCounter: () => ({
        addCallback: jest.fn(),
        removeCallback: jest.fn(),
      }),
      createObservableUpDownCounter: () => ({
        addCallback: jest.fn(),
        removeCallback: jest.fn(),
      }),
      createObservableGauge: () => ({
        addCallback: jest.fn(),
        removeCallback: jest.fn(),
      }),
    };
    const metrics = createServiceFactory({
      service: metricsServiceRef,
      deps: {},
      factory: () => throwing,
    });
    const { features } = pluginFeatures({ metrics });
    const { server } = await startTestBackend({ features });
    const res = await request(server).get(list);
    expect(res.status).toBe(200);
  });

  it('starts and serves RPCs when metricsServiceRef is not registered', async () => {
    const workflowService = createFakeWorkflowService();
    const connection = createFakeConnection(workflowService);
    const permissions = allowAllPermissions();
    const { server, stop } = await startBackendWithoutMetrics([
      temporalPlugin,
      temporalAccessServiceFactory,
      catalogServiceMock.factory({ entities: [ordersEntity] }),
      fakeTemporalServiceFactory(workflowService, { connection }),
      permissions.factory,
    ]);
    try {
      const res = await request(server).get(list);
      expect(res.status).toBe(200);
    } finally {
      await stop();
    }
  });
});

/**
 * Starts the plugin with the usual test mocks, but without a factory for
 * metricsServiceRef. Used to prove the plugin still starts when the host
 * has not registered that service.
 */
async function startBackendWithoutMetrics(features: any[]) {
  let server: any;
  const rootHttpRouterFactory = createServiceFactory({
    service: coreServices.rootHttpRouter,
    deps: {
      config: coreServices.rootConfig,
      lifecycle: coreServices.rootLifecycle,
      rootLogger: coreServices.rootLogger,
      health: coreServices.rootHealth,
    },
    async factory({ config, lifecycle, rootLogger, health }) {
      const router = DefaultRootHttpRouter.create();
      const logger = rootLogger.child({ service: 'rootHttpRouter' });
      const app = express();
      const middleware = MiddlewareFactory.create({ config, logger });
      app.use(createHealthRouter({ config, health }));
      app.use(router.handler());
      app.use(middleware.notFound());
      app.use(middleware.error());
      server = await createHttpServer(
        app,
        { listen: { host: '', port: 0 } },
        { logger },
      );
      lifecycle.addShutdownHook(() => server!.stop(), { logger });
      await server.start();
      return router;
    },
  });
  const discoveryFactory = createServiceFactory({
    service: coreServices.discovery,
    deps: { rootHttpRouter: coreServices.rootHttpRouter },
    async factory() {
      if (!server) throw new Error('Test server not started yet');
      const port = server.port();
      return HostDiscovery.fromConfig(
        new ConfigReader({
          backend: {
            baseUrl: `http://localhost:${port}`,
            listen: { port },
          },
        }),
      );
    },
  });
  const backend = createSpecializedBackend({
    defaultServiceFactories: [
      mockServices.auth.factory(),
      mockServices.auditor.factory(),
      mockServices.cache.factory(),
      mockServices.rootConfig.factory(),
      mockServices.database.factory(),
      mockServices.httpAuth.factory(),
      mockServices.httpRouter.factory(),
      mockServices.lifecycle.factory(),
      mockServices.logger.factory(),
      mockServices.permissions.factory(),
      mockServices.permissionsRegistry.factory(),
      mockServices.rootHealth.factory(),
      mockServices.rootLifecycle.factory(),
      mockServices.rootLogger.factory(),
      mockServices.scheduler.factory(),
      mockServices.userInfo.factory(),
      mockServices.urlReader.factory(),
      mockServices.events.factory(),
      connectionsServiceFactory,
      rootHttpRouterFactory,
      discoveryFactory,
    ],
  });
  for (const feature of features) {
    backend.add(feature);
  }
  await backend.start();
  if (!server) throw new Error('Test server not started');
  return {
    server: server as any,
    stop: () => backend.stop(),
  };
}
