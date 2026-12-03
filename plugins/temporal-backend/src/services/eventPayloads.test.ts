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
import { extractEventRawPayloads } from './convert';
import { WorkflowHistoryReader } from './WorkflowHistoryReader';
import type { TemporalReadRepository } from '../repositories/TemporalReadRepository';
import type { EntityWorkflowSources } from './EntityWorkflowSources';

function b64(text: string): string {
  return Buffer.from(text, 'utf8').toString('base64');
}

describe('extractEventRawPayloads', () => {
  it('extracts base64 metadata and data from activity input without decoding', () => {
    const event = {
      eventId: '5',
      eventType: 'EVENT_TYPE_ACTIVITY_TASK_SCHEDULED',
      activityTaskScheduledEventAttributes: {
        input: {
          payloads: [
            {
              metadata: {
                encoding: b64('binary/encrypted'),
                'encryption-key-id': b64('key-1'),
              },
              data: b64('ciphertext'),
            },
          ],
        },
      },
    };

    expect(extractEventRawPayloads(event)).toEqual({
      eventId: '5',
      eventType: 'ActivityTaskScheduled',
      payloads: {
        input: [
          {
            metadata: {
              encoding: b64('binary/encrypted'),
              'encryption-key-id': b64('key-1'),
            },
            data: b64('ciphertext'),
          },
        ],
      },
    });
  });

  it('extracts nested update request.input and outcome.success payloads', () => {
    const accepted = {
      eventId: '9',
      eventType: 'EVENT_TYPE_WORKFLOW_EXECUTION_UPDATE_ACCEPTED',
      workflowExecutionUpdateAcceptedEventAttributes: {
        acceptedRequest: {},
        request: {
          input: {
            payloads: [
              {
                metadata: { encoding: b64('binary/encrypted') },
                data: b64('upd-in'),
              },
            ],
          },
        },
      },
    };
    expect(
      extractEventRawPayloads(accepted).payloads['request.input'],
    ).toHaveLength(1);
  });
});

describe('WorkflowHistoryReader.readEventById', () => {
  it('stops paging as soon as the page containing eventId is read', async () => {
    const historyPage = jest
      .fn()
      .mockResolvedValueOnce({
        items: [{ eventId: '1' }, { eventId: '2' }],
        nextPageToken: Buffer.from('page-2'),
      })
      .mockResolvedValueOnce({
        items: [{ eventId: '3' }],
        nextPageToken: undefined,
      });

    const reader = new WorkflowHistoryReader(
      { checkNamespace: jest.fn() } as unknown as EntityWorkflowSources,
      { historyPage } as unknown as TemporalReadRepository,
      mockServices.logger.mock(),
    );

    const found = await reader.readEventById(
      { namespace: 'default', workflowId: 'w1', runId: 'r1' },
      '2',
    );
    expect(found).toEqual({ eventId: '2' });
    expect(historyPage).toHaveBeenCalledTimes(1);
  });
});
