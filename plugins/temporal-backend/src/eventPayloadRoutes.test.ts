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

import { mockServices, startTestBackend } from '@backstage/backend-test-utils';
import { catalogServiceMock } from '@backstage/plugin-catalog-node/testUtils';
import { AuthorizeResult } from '@backstage/plugin-permission-common';
import request from 'supertest';
import { temporalAccessServiceFactory } from './access/temporalAccessServiceFactory';
import { temporalPlugin } from './plugin';
import {
  createFakeWorkflowService,
  executionInfo,
  fakeTemporalServiceFactory,
  ordersEntity,
} from './testUtils';
import { withOpenApiValidation } from './__testUtils__/openapi';

const ref = 'component:default/orders';

async function start(options: {
  events: any[];
  permissionResult?: AuthorizeResult;
}) {
  const workflowService = createFakeWorkflowService();
  workflowService.describeWorkflowExecution.mockImplementation(
    async (req: any) =>
      ({
        workflowExecutionInfo: executionInfo({
          workflowId: req.execution.workflowId,
        }),
        pendingActivities: [],
      } as any),
  );
  workflowService.getWorkflowExecutionHistory.mockImplementation(
    async () =>
      ({
        history: { events: structuredClone(options.events) },
        nextPageToken: new Uint8Array(),
      } as any),
  );
  const permissions = mockServices.permissions.mock({
    authorize: jest.fn(async requests =>
      requests.map(() => ({
        result: options.permissionResult ?? AuthorizeResult.ALLOW,
      })),
    ) as any,
  });
  const { server } = await startTestBackend({
    features: [
      temporalPlugin,
      temporalAccessServiceFactory,
      catalogServiceMock.factory({ entities: [ordersEntity] }),
      fakeTemporalServiceFactory(workflowService),
      permissions.factory,
      mockServices.rootConfig.factory({ data: { temporal: {} } }),
    ],
  });
  return withOpenApiValidation(server);
}

describe('GET /events/:eventId/payloads', () => {
  const encryptedPayload = {
    metadata: {
      encoding: Buffer.from('binary/encrypted', 'utf8'),
      'encryption-key-id': Buffer.from('k1', 'utf8'),
    },
    data: Buffer.from('secret-ciphertext', 'utf8'),
  };

  const events = [
    {
      eventId: '1',
      eventType: 1,
      workflowExecutionStartedEventAttributes: {
        input: { payloads: [encryptedPayload] },
      },
    },
    {
      eventId: '5',
      eventType: 10,
      activityTaskScheduledEventAttributes: {
        input: { payloads: [encryptedPayload] },
      },
    },
  ];

  it('returns raw base64 payloads for a matching event and validates against OpenAPI', async () => {
    const server = await start({ events });
    const res = await request(server).get(
      `/api/temporal/namespaces/default/workflows/wf-1/runs/wf-1-run/events/5/payloads?entityRef=${ref}`,
    );
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      eventId: '5',
      eventType: '10',
      payloads: {
        input: [
          {
            metadata: {
              encoding: Buffer.from('binary/encrypted', 'utf8').toString(
                'base64',
              ),
              'encryption-key-id': Buffer.from('k1', 'utf8').toString('base64'),
            },
            data: Buffer.from('secret-ciphertext', 'utf8').toString('base64'),
          },
        ],
      },
    });
  });

  it('returns 400 for a non-positive-integer eventId', async () => {
    const server = await start({ events });
    const res = await request(server).get(
      `/api/temporal/namespaces/default/workflows/wf-1/runs/wf-1-run/events/abc/payloads?entityRef=${ref}`,
    );
    expect(res.status).toBe(400);
  });

  it('returns 404 when the eventId does not exist in history', async () => {
    const server = await start({ events });
    const res = await request(server).get(
      `/api/temporal/namespaces/default/workflows/wf-1/runs/wf-1-run/events/99/payloads?entityRef=${ref}`,
    );
    expect(res.status).toBe(404);
  });

  it('enforces read permission on the workflow', async () => {
    const server = await start({
      events,
      permissionResult: AuthorizeResult.DENY,
    });
    const res = await request(server).get(
      `/api/temporal/namespaces/default/workflows/wf-1/runs/wf-1-run/events/5/payloads?entityRef=${ref}`,
    );
    expect(res.status).toBe(403);
  });
});
