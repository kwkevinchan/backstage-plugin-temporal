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

import { mockErrorHandler, mockServices } from '@backstage/backend-test-utils';
import type { WorkflowDetail } from '@kwkevinchan/backstage-plugin-temporal-common';
import type {
  TemporalAccessService,
  TemporalHistoryStepsService,
} from '@kwkevinchan/backstage-plugin-temporal-node/alpha';
import express from 'express';
import request from 'supertest';
import { createRouter } from './router';
import { LlmWorkflowQueries } from './service/LlmWorkflowQueries';
/* eslint-disable @backstage/no-relative-monorepo-imports */
import { decodePayloads } from '../../temporal-backend/src/services/convert';
import { readSteps } from '../../temporal-backend/src/services/graphSteps';
/* eslint-enable @backstage/no-relative-monorepo-imports */

const b64 = (s: string) => Buffer.from(s).toString('base64');
const payload = (value: unknown) => ({
  metadata: { encoding: b64('json/plain') },
  data: b64(JSON.stringify(value)),
});

const workflow: WorkflowDetail = {
  namespace: 'default',
  workflowId: 'wf-1',
  runId: 'run-1',
  workflowType: 'agentWorkflow',
  taskQueue: 'agents',
  status: 'Completed',
  startTime: '2026-11-03T00:00:00Z',
  pendingActivities: [],
};

const vercelEvents = [
  {
    eventId: '1',
    eventTime: { seconds: '1793664000' },
    workflowExecutionStartedEventAttributes: {
      workflowType: { name: 'agentWorkflow' },
      taskQueue: { name: 'agents' },
    },
  },
  {
    eventId: '5',
    eventTime: { seconds: '1793664001' },
    activityTaskScheduledEventAttributes: {
      activityId: '1',
      activityType: { name: 'invokeModel' },
      input: {
        payloads: [
          payload({
            modelId: 'fake-reasoner-1',
            options: {
              prompt: [
                { role: 'user', content: [{ type: 'text', text: 'Hi' }] },
              ],
            },
          }),
        ],
      },
    },
  },
  {
    eventId: '6',
    eventTime: { seconds: '1793664002' },
    activityTaskStartedEventAttributes: { scheduledEventId: '5', attempt: 1 },
  },
  {
    eventId: '7',
    eventTime: { seconds: '1793664003' },
    activityTaskCompletedEventAttributes: {
      scheduledEventId: '5',
      result: {
        payloads: [
          payload({
            content: [{ type: 'text', text: 'Hello!' }],
            finishReason: { unified: 'stop' },
            usage: {
              inputTokens: { total: 10 },
              outputTokens: { total: 5 },
            },
            response: { id: 'resp-1', modelId: 'fake-reasoner-1' },
          }),
        ],
      },
    },
  },
];

function makeApp(options?: {
  events?: unknown[];
  truncated?: boolean;
  maxEvents?: number;
}) {
  const events = options?.events ?? vercelEvents;
  const loadWorkflow = jest.fn().mockResolvedValue({ workflow });
  const access = { loadWorkflow } as unknown as TemporalAccessService;
  const historySteps: TemporalHistoryStepsService = {
    async readWorkflowSteps(wf) {
      const parsed = readSteps(
        events,
        {
          namespace: wf.namespace,
          workflowId: wf.workflowId,
          pendingActivities: wf.pendingActivities,
        },
        { details: true },
      );
      return {
        steps: parsed.stepEntries,
        nodes: parsed.nodes,
        events,
        truncated: options?.truncated ?? false,
        maxEvents: options?.maxEvents ?? 5000,
        decodePayloads,
      };
    },
  };
  const logger = mockServices.logger.mock();
  const app = express();
  app.use(
    createRouter({
      httpAuth: mockServices.httpAuth(),
      logger,
      access,
      llmQueries: new LlmWorkflowQueries(historySteps),
    }),
  );
  app.use(mockErrorHandler());
  return { app, loadWorkflow, logger };
}

describe('temporal-backend-module-llm router', () => {
  it('returns the full model-call record for an LLM step', async () => {
    const { app, loadWorkflow } = makeApp();
    const res = await request(app)
      .get('/namespaces/default/workflows/wf-1/runs/run-1/llm-calls/5')
      .query({ entityRef: 'component:default/my-service' });

    expect(res.status).toBe(200);
    expect(loadWorkflow).toHaveBeenCalledWith(
      { namespace: 'default', workflowId: 'wf-1', runId: 'run-1' },
      expect.objectContaining({ entityRef: 'component:default/my-service' }),
    );
    expect(res.body).toMatchObject({
      nodeId: 'activity-5',
      activityType: 'invokeModel',
      framework: 'vercel-ai-sdk',
      status: 'Completed',
      record: {
        responseModel: 'fake-reasoner-1',
        usage: { inputTokens: 10, outputTokens: 5 },
      },
    });
  });

  it('rejects invalid eventId with 400', async () => {
    const { app } = makeApp();
    const res = await request(app).get(
      '/namespaces/default/workflows/wf-1/runs/run-1/llm-calls/not-a-number',
    );
    expect(res.status).toBe(400);
  });

  it('returns 404 when the step is not a model call, noting truncation when past read events', async () => {
    const { app } = makeApp({ truncated: true, maxEvents: 5000 });
    const res = await request(app).get(
      '/namespaces/default/workflows/wf-1/runs/run-1/llm-calls/999',
    );
    expect(res.status).toBe(404);
    expect(res.body.error.message).toMatch(/truncated/);
  });

  it('masks unexpected 5xx error messages instead of returning internal details', async () => {
    const { app, loadWorkflow } = makeApp();
    loadWorkflow.mockRejectedValueOnce(
      new Error('connect ECONNREFUSED temporal.internal:7233'),
    );
    const res = await request(app).get(
      '/namespaces/default/workflows/wf-1/runs/run-1/llm-calls/5',
    );
    expect(res.status).toBe(500);
    expect(res.body.error.message).toBe('Internal server error');
    expect(JSON.stringify(res.body)).not.toContain('temporal.internal');
  });
});
