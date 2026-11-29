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

import { recordingLogger } from '../__testUtils__/recordingLogger';
import { TemporalReadRepository } from './TemporalReadRepository';

function setup(workflowService: Record<string, jest.Mock>) {
  const connection = {
    workflowService,
    withDeadline: async (_at: number, fn: () => Promise<unknown>) => fn(),
  };
  const temporal = { getConnection: async () => connection } as any;
  return new TemporalReadRepository(temporal, recordingLogger());
}

describe('TemporalReadRepository page tokens', () => {
  it('drops an empty next page token from a list and from history', async () => {
    const reads = setup({
      listWorkflowExecutions: jest.fn(async () => ({
        executions: [],
        nextPageToken: new Uint8Array(),
      })),
      getWorkflowExecutionHistory: jest.fn(async () => ({
        history: { events: [] },
        nextPageToken: new Uint8Array(),
      })),
    });
    await expect(
      reads.listExecutions('default', "WorkflowType = 'orderWorkflow'", {
        pageSize: 10,
      }),
    ).resolves.toEqual({ items: [], nextPageToken: undefined });
    await expect(
      reads.historyPage(
        { namespace: 'default', workflowId: 'wf-1', runId: 'run-1' },
        { pageSize: 10 },
      ),
    ).resolves.toEqual({ items: [], nextPageToken: undefined });
  });

  it('keeps a non-empty next page token from a list', async () => {
    const token = new Uint8Array([1, 2, 3]);
    const reads = setup({
      listWorkflowExecutions: jest.fn(async () => ({
        executions: [],
        nextPageToken: token,
      })),
    });
    await expect(
      reads.listExecutions('default', "WorkflowType = 'orderWorkflow'", {
        pageSize: 10,
      }),
    ).resolves.toMatchObject({ nextPageToken: token });
  });
});
