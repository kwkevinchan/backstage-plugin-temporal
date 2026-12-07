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
  mockCredentials,
  mockServices,
  startTestBackend,
} from '@backstage/backend-test-utils';
import { createServiceFactory } from '@backstage/backend-plugin-api';
import { actionsRegistryServiceRef } from '@backstage/backend-plugin-api/alpha';
import { actionsRegistryServiceMock } from '@backstage/backend-test-utils/alpha';
import { catalogServiceMock } from '@backstage/plugin-catalog-node/testUtils';
import { temporalActionsModule } from './module';

describe('temporalActionsModule', () => {
  it('fails to start when app.baseUrl is missing from config', async () => {
    await expect(
      startTestBackend({
        features: [
          temporalActionsModule,
          catalogServiceMock.factory({ entities: [] }),
          mockServices.rootConfig.factory({ data: {} }),
        ],
      }),
    ).rejects.toThrow(/app\.baseUrl/);
  });

  it('registers the actions, and they call the plugin as the user in its default namespace', async () => {
    const registry = actionsRegistryServiceMock();
    await startTestBackend({
      features: [
        temporalActionsModule,
        createServiceFactory({
          service: actionsRegistryServiceRef,
          deps: {},
          factory: () => registry,
        }),
        catalogServiceMock.factory({ entities: [] }),
        mockServices.rootConfig.factory({
          data: {
            app: { baseUrl: 'http://backstage' },
            temporal: { connection: { defaultNamespace: 'team-a' } },
          },
        }),
      ],
    });
    expect([...registry.actions.keys()]).toEqual([
      'test:list-workflows',
      'test:get-workflow',
      'test:start-workflow',
      'test:signal-workflow',
      'test:update-workflow',
    ]);
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(new Response('{}', { status: 202 }));
    try {
      await registry.invoke({
        id: 'test:signal-workflow',
        input: { workflowId: 'release-1', runId: 'run-1', name: 'approve' },
        credentials: mockCredentials.user('user:default/alice'),
      });
      expect(String(fetchMock.mock.calls[0][0])).toMatch(
        /\/api\/temporal\/namespaces\/team-a\/workflows\/release-1\/runs\/run-1\/signal$/,
      );
      const headers = (fetchMock.mock.calls[0][1] as any).headers;
      expect(headers.Authorization).toMatch(/^Bearer /);
    } finally {
      fetchMock.mockRestore();
    }
  });

  it('blocks service writes by default while keeping reads open, and honors temporal.actions.allowServiceWrites', async () => {
    const service = mockCredentials.service('external:mcp-bot');

    const defaultRegistry = actionsRegistryServiceMock();
    await startTestBackend({
      features: [
        temporalActionsModule,
        createServiceFactory({
          service: actionsRegistryServiceRef,
          deps: {},
          factory: () => defaultRegistry,
        }),
        catalogServiceMock.factory({ entities: [] }),
        mockServices.rootConfig.factory({
          data: { app: { baseUrl: 'http://backstage' } },
        }),
      ],
    });

    const fetchDefault = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(
        new Response(JSON.stringify({ items: [] }), { status: 200 }),
      );
    try {
      await expect(
        defaultRegistry.invoke({
          id: 'test:list-workflows',
          input: { entityRef: 'component:default/orders' },
          credentials: service,
        }),
      ).resolves.toMatchObject({ output: { items: [], hasMore: false } });
      expect(fetchDefault).toHaveBeenCalledTimes(1);

      for (const [id, input] of [
        ['test:start-workflow', { workflowType: 'wf', taskQueue: 'q' }],
        [
          'test:signal-workflow',
          { workflowId: 'release-1', runId: 'run-1', name: 'approve' },
        ],
        [
          'test:update-workflow',
          { workflowId: 'release-1', runId: 'run-1', name: 'setPriority' },
        ],
      ] as const) {
        await expect(
          defaultRegistry.invoke({
            id,
            input: { ...input },
            credentials: service,
          }),
        ).rejects.toMatchObject({
          name: 'NotAllowedError',
          message: expect.stringMatching(/temporal.actions.allowServiceWrites/),
        });
      }
      expect(fetchDefault).toHaveBeenCalledTimes(1);
    } finally {
      fetchDefault.mockRestore();
    }

    const optInRegistry = actionsRegistryServiceMock();
    await startTestBackend({
      features: [
        temporalActionsModule,
        createServiceFactory({
          service: actionsRegistryServiceRef,
          deps: {},
          factory: () => optInRegistry,
        }),
        catalogServiceMock.factory({ entities: [] }),
        mockServices.rootConfig.factory({
          data: {
            app: { baseUrl: 'http://backstage' },
            temporal: { actions: { allowServiceWrites: true } },
          },
        }),
      ],
    });
    const fetchOptIn = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(new Response('{}', { status: 202 }));
    try {
      await optInRegistry.invoke({
        id: 'test:signal-workflow',
        input: { workflowId: 'release-1', runId: 'run-1', name: 'approve' },
        credentials: service,
      });
      expect(fetchOptIn).toHaveBeenCalledTimes(1);
    } finally {
      fetchOptIn.mockRestore();
    }
  });

  describe('get-workflow configuration', () => {
    async function run(actions: object | undefined, detail: object) {
      const registry = actionsRegistryServiceMock();
      await startTestBackend({
        features: [
          temporalActionsModule,
          createServiceFactory({
            service: actionsRegistryServiceRef,
            deps: {},
            factory: () => registry,
          }),
          catalogServiceMock.factory({ entities: [] }),
          mockServices.rootConfig.factory({
            data: {
              app: { baseUrl: 'http://backstage' },
              ...(actions ? { temporal: { actions } } : {}),
            },
          }),
        ],
      });
      const urls: string[] = [];
      const fetchMock = jest
        .spyOn(global, 'fetch')
        .mockImplementation(async input => {
          const url = String(input);
          urls.push(url);
          const json = (body: unknown) =>
            new Response(JSON.stringify(body), { status: 200 });
          if (url.endsWith('/graph')) {
            return json({
              status: 'Running',
              nodes: [],
              edges: [],
              completedSteps: 0,
              totalSteps: 0,
              truncated: false,
            });
          }
          if (url.endsWith('/result')) {
            return json({
              status: 'Completed',
              result: {
                encoding: 'json/plain',
                value: { report: { summary: 'All done' } },
              },
            });
          }
          return json({
            namespace: 'default',
            workflowId: 'wf-1',
            runId: 'run-1',
            workflowType: 'investigate',
            pendingActivities: [],
            ...detail,
          });
        });
      try {
        const { output } = await registry.invoke({
          id: 'test:get-workflow',
          input: { workflowId: 'wf-1', runId: 'run-1' },
          credentials: mockCredentials.user('user:default/alice'),
        });
        return { output: output as any, urls };
      } finally {
        fetchMock.mockRestore();
      }
    }

    const waiting = {
      status: 'Running',
      searchAttributes: { ApprovalPending: true, ApprovalGroups: ['sre'] },
    };

    it('reads no result and tells the approval wait with the default attribute names', async () => {
      const { output } = await run(undefined, waiting);
      expect(output).toMatchObject({ inputRequired: true, awaited: 'sre' });
      const completed = await run(undefined, { status: 'Completed' });
      expect(completed.urls.some(u => u.endsWith('/result'))).toBe(false);
      expect(completed.output).not.toHaveProperty('summary');
    });

    it('reads the result of the workflow types in temporal.actions.resultSummary.workflowTypes', async () => {
      const allowed = await run(
        { resultSummary: { workflowTypes: ['investigate'] } },
        { status: 'Completed' },
      );
      expect(allowed.output.summary).toBe('All done');
      const other = await run(
        { resultSummary: { workflowTypes: ['other'] } },
        { status: 'Completed' },
      );
      expect(other.urls.some(u => u.endsWith('/result'))).toBe(false);
    });

    it('reads the attribute names from temporal.actions.approvalSignal', async () => {
      const { output } = await run(
        {
          approvalSignal: {
            pendingAttribute: 'Waiting',
            groupsAttribute: 'Who',
          },
        },
        {
          status: 'Running',
          searchAttributes: { Waiting: true, Who: ['team-b'] },
        },
      );
      expect(output).toMatchObject({ inputRequired: true, awaited: 'team-b' });
      const ignored = await run(
        { approvalSignal: { pendingAttribute: 'Waiting' } },
        waiting,
      );
      expect(ignored.output).not.toHaveProperty('inputRequired');
    });
  });
});
