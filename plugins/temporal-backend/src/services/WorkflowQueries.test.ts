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

import { ConflictError, NotFoundError } from '@backstage/errors';
import type { WorkflowDetail } from '@kwkevinchan/backstage-plugin-temporal-common';
import type { TemporalEntityContext } from '@kwkevinchan/backstage-plugin-temporal-node/alpha';
import { TEMPORAL_ERROR_MESSAGES } from '../lib/errorMessages';
import { WorkflowQueries } from './WorkflowQueries';

const workflow = {
  namespace: 'other',
  workflowId: 'child',
  runId: 'run-c',
  parent: { workflowId: 'parent', runId: 'run-p', namespace: 'other' },
} as unknown as WorkflowDetail;

const context = {
  namespace: 'default',
  entityRef: 'component:default/orders',
} as TemporalEntityContext;

describe('WorkflowQueries.assertBelongs', () => {
  it('refuses another namespace before describing a parent', async () => {
    const describeExecution = jest.fn();
    const filterOf = jest.fn();
    const queries = new WorkflowQueries(
      {} as any,
      {} as any,
      { filterOf, checkNamespace: jest.fn() } as any,
      { describeExecution } as any,
      {} as any,
    );
    await expect(queries.assertBelongs(workflow, context)).rejects.toThrow(
      NotFoundError,
    );
    await expect(queries.assertBelongs(workflow, context)).rejects.toThrow(
      'Workflow child does not belong to component:default/orders',
    );
    expect(describeExecution).not.toHaveBeenCalled();
    expect(filterOf).not.toHaveBeenCalled();
  });
});

describe('WorkflowQueries.query', () => {
  it('reports a rejected query with the shared message', async () => {
    const queries = new WorkflowQueries(
      {} as any,
      {} as any,
      {} as any,
      { query: async () => ({ rejected: true }) } as any,
      {} as any,
    );
    const rejected = queries.query({} as WorkflowDetail, 'state', []);
    await expect(rejected).rejects.toThrow(ConflictError);
    await expect(rejected).rejects.toThrow(
      TEMPORAL_ERROR_MESSAGES.queryRejected,
    );
  });
});

describe('WorkflowQueries.graph', () => {
  it('keeps the next run id of a truncated continued-as-new history', async () => {
    const historyReader = {
      readStepEvents: jest.fn(async () => ({
        events: [],
        truncated: true,
        closeEvent: undefined,
      })),
    };
    const queries = new WorkflowQueries(
      {} as any,
      { child: () => ({ debug: jest.fn() }) } as any,
      {} as any,
      {} as any,
      historyReader as any,
    );
    const graph = await queries.graph({
      namespace: 'default',
      workflowId: 'wf-1',
      runId: 'run-1',
      status: 'ContinuedAsNew',
      continuedAsNewRunId: 'run-2',
    } as WorkflowDetail);
    expect(historyReader.readStepEvents).toHaveBeenCalled();
    expect(graph.runChain).toEqual({ nextRunId: 'run-2' });
    expect(graph.truncated).toBe(true);
  });
});
