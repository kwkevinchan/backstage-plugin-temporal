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

import { NotFoundError } from '@backstage/errors';
import type { WorkflowDetail } from '@kwkevinchan/backstage-plugin-temporal-common';
import type { TemporalHistoryStepsService } from '@kwkevinchan/backstage-plugin-temporal-node/alpha';
/* eslint-disable @backstage/no-relative-monorepo-imports */
import {
  memoryS3,
  storeExternally,
} from '../../../temporal-backend/src/__testUtils__/externalStorage';
import { decodePayloads } from '../../../temporal-backend/src/services/convert';
import { readSteps } from '../../../temporal-backend/src/services/graphSteps';
import { MAX_STEP_EVENTS } from '../../../temporal-backend/src/services/WorkflowHistoryReader';
/* eslint-enable @backstage/no-relative-monorepo-imports */
import { LlmWorkflowQueries } from './LlmWorkflowQueries';

const workflow: WorkflowDetail = {
  namespace: 'default',
  workflowId: 'wf-1',
  runId: 'run-1',
  workflowType: 'agentWorkflow',
  taskQueue: 'agents',
  status: 'Running',
  pendingActivities: [],
};

function makeHistorySteps(
  readEvents: () => Promise<{ events: unknown[]; truncated: boolean }>,
): { historySteps: TemporalHistoryStepsService; spy: jest.Mock } {
  const spy = jest.fn(async (wf: WorkflowDetail) => {
    const { events, truncated } = await readEvents();
    const { stepEntries, nodes } = readSteps(
      events as any[],
      {
        namespace: wf.namespace,
        workflowId: wf.workflowId,
        pendingActivities: wf.pendingActivities,
      },
      { details: true },
    );
    return {
      steps: stepEntries,
      nodes,
      events,
      truncated,
      maxEvents: MAX_STEP_EVENTS,
      decodePayloads,
    };
  });
  return {
    historySteps: { readWorkflowSteps: spy },
    spy,
  };
}

describe('LlmWorkflowQueries', () => {
  it('explains truncated history when eventId is beyond the read limit', async () => {
    const { historySteps, spy } = makeHistorySteps(async () => ({
      events: [
        { eventId: '1', workflowExecutionStartedEventAttributes: {} },
        {
          eventId: String(MAX_STEP_EVENTS),
          workflowTaskCompletedEventAttributes: {},
        },
      ],
      truncated: true,
    }));
    const llm = new LlmWorkflowQueries(historySteps);

    await expect(
      llm.llmCall(workflow, String(MAX_STEP_EVENTS + 1)),
    ).rejects.toThrow(
      new NotFoundError(
        `Model call ${
          MAX_STEP_EVENTS + 1
        } was not found within the first ${MAX_STEP_EVENTS} history events of this run; the history was truncated`,
      ),
    );
    expect(spy).toHaveBeenCalledWith(workflow);
  });

  it('reports missing model call within truncated range without blaming truncation', async () => {
    const { historySteps } = makeHistorySteps(async () => ({
      events: [
        { eventId: '1', workflowExecutionStartedEventAttributes: {} },
        {
          eventId: String(MAX_STEP_EVENTS),
          workflowTaskCompletedEventAttributes: {},
        },
      ],
      truncated: true,
    }));
    const llm = new LlmWorkflowQueries(historySteps);

    await expect(llm.llmCall(workflow, '42')).rejects.toThrow(
      new NotFoundError('No model call 42 in this run'),
    );
  });

  it('reports truncation when truncated history returns empty events', async () => {
    const { historySteps } = makeHistorySteps(async () => ({
      events: [],
      truncated: true,
    }));
    const llm = new LlmWorkflowQueries(historySteps);

    await expect(llm.llmCall(workflow, '1')).rejects.toThrow(
      new NotFoundError(
        `Model call 1 was not found within the first ${MAX_STEP_EVENTS} history events of this run; the history was truncated`,
      ),
    );
  });

  it('says where the failure of the latest attempt is stored, like the graph', async () => {
    const s3 = memoryS3();
    const earlier = await storeExternally(s3, { attempt: 1 });
    const latest = await storeExternally(s3, { attempt: 2 });
    const plain = (value: unknown) => ({
      metadata: { encoding: Buffer.from('json/plain').toString('base64') },
      data: Buffer.from(JSON.stringify(value)).toString('base64'),
    });
    const failure = (message: string, payload: unknown) => ({
      message,
      applicationFailureInfo: { details: { payloads: [payload] } },
    });
    const { historySteps } = makeHistorySteps(async () => ({
      events: [
        { eventId: '1', workflowExecutionStartedEventAttributes: {} },
        {
          eventId: '2',
          activityTaskScheduledEventAttributes: {
            activityId: 'model',
            activityType: { name: 'invokeModel' },
            input: {
              payloads: [
                plain({
                  modelId: 'gpt-small',
                  options: { prompt: [{ role: 'user', content: [] }] },
                }),
              ],
            },
          },
        },
        {
          eventId: '3',
          activityTaskStartedEventAttributes: {
            scheduledEventId: '2',
            attempt: 2,
            lastFailure: failure('attempt 1', earlier.payload),
          },
        },
        {
          eventId: '4',
          activityTaskFailedEventAttributes: {
            scheduledEventId: '2',
            failure: failure('attempt 2', latest.payload),
          },
        },
      ],
      truncated: false,
    }));
    const llm = new LlmWorkflowQueries(historySteps);

    const response = await llm.llmCall({ ...workflow, status: 'Failed' }, '2');

    expect(response.record).toBeUndefined();
    expect(response.external).toMatchObject({ key: latest.key });
  });

  it('reports ordinary NotFoundError when history is not truncated', async () => {
    const { historySteps } = makeHistorySteps(async () => ({
      events: [{ eventId: '1', workflowExecutionStartedEventAttributes: {} }],
      truncated: false,
    }));
    const llm = new LlmWorkflowQueries(historySteps);

    await expect(llm.llmCall(workflow, '9999')).rejects.toThrow(
      new NotFoundError('No model call 9999 in this run'),
    );
  });
});
