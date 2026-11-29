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

import { ServiceUnavailableError } from '@backstage/errors';
import { TEMPORAL_ERROR_MESSAGES } from '../lib/errorMessages';
import { WorkflowCommands } from './WorkflowCommands';

describe('WorkflowCommands.update', () => {
  it('reports an update that does not finish with the shared message', async () => {
    const writes = {
      sendUpdate: jest.fn(async () => ({
        outcome: undefined,
        execution: { workflowId: 'wf-1' },
      })),
      pollUpdate: jest.fn(async () => ({ outcome: undefined })),
    };
    const commands = new WorkflowCommands(
      writes as any,
      {} as any,
      { allowedSignals: [], allowedUpdates: [] },
      { child: () => ({ warn: jest.fn() }) } as any,
    );
    const update = commands.update(
      {
        namespace: 'default',
        workflowId: 'wf-1',
        firstExecutionRunId: 'first',
      },
      'setPriority',
      [],
      'user:default/alice',
    );
    await expect(update).rejects.toThrow(ServiceUnavailableError);
    await expect(update).rejects.toThrow(TEMPORAL_ERROR_MESSAGES.updateTimeout);
    expect(writes.pollUpdate).toHaveBeenCalledTimes(5);
  });
});
