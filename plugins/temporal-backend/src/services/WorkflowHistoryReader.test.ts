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
import type { WorkflowDetail } from '@kwkevinchan/backstage-plugin-temporal-common';
import { keepCloseEvent, WorkflowHistoryReader } from './WorkflowHistoryReader';

const ref = { namespace: 'default', workflowId: 'wf', runId: 'run' };

function readerWith(historyPage: jest.Mock) {
  return new WorkflowHistoryReader(
    { checkNamespace: () => undefined } as any,
    { historyPage } as any,
    mockServices.logger.mock(),
  );
}

const events = (from: number, count: number) =>
  Array.from({ length: count }, (_, i) => ({ eventId: from + i }));

describe('readEvents', () => {
  it('asks for no more events than are left, and returns at most max', async () => {
    const historyPage = jest.fn(async (_ref, { pageSize }) => ({
      // A server that returns a full page whatever is asked.
      items: events(1, 500),
      nextPageToken: pageSize > 0 ? Uint8Array.of(1) : undefined,
    }));
    const result = await readerWith(historyPage).readEvents(ref, 700);
    expect(historyPage.mock.calls.map(c => c[1].pageSize)).toEqual([500, 200]);
    expect(result.events).toHaveLength(700);
    expect(result.truncated).toBe(true);
  });

  it('is not truncated when the history ends within max', async () => {
    const historyPage = jest
      .fn()
      .mockResolvedValueOnce({
        items: events(1, 3),
        nextPageToken: Uint8Array.of(1),
      })
      .mockResolvedValueOnce({ items: events(4, 2), nextPageToken: undefined });
    const result = await readerWith(historyPage).readEvents(ref, 10);
    expect(result.events).toHaveLength(5);
    expect(result.truncated).toBe(false);
  });

  it('stops when the server keeps answering empty pages with a token', async () => {
    const historyPage = jest.fn(async () => ({
      items: [],
      nextPageToken: Uint8Array.of(1),
    }));
    const result = await readerWith(historyPage).readEvents(ref, 1000);
    expect(historyPage.mock.calls.length).toBeLessThanOrEqual(100);
    expect(result.events).toEqual([]);
    expect(result.truncated).toBe(true);
  });
});

describe('readStepEvents', () => {
  const workflow = (status: WorkflowDetail['status']) =>
    ({ ...ref, status } as WorkflowDetail);
  const closeEvent = { eventId: 9000, eventType: 'WorkflowExecutionFailed' };
  /** A history with more events than are read. */
  const cutHistory = () =>
    jest.fn(async (_ref, { pageSize }) => ({
      items: events(1, pageSize),
      nextPageToken: Uint8Array.of(1),
    }));

  function stepReader(historyPage: jest.Mock, readCloseEvent: jest.Mock) {
    const logger = mockServices.logger.mock();
    const debug = jest.fn();
    logger.child.mockReturnValue({ ...logger, debug } as any);
    const reader = new WorkflowHistoryReader(
      { checkNamespace: () => undefined } as any,
      { historyPage, closeEvent: readCloseEvent } as any,
      logger,
    );
    return { reader, logger, debug };
  }

  it('reads the close event of a failed run whose history was cut', async () => {
    const readCloseEvent = jest.fn(async () => closeEvent);
    const { reader } = stepReader(cutHistory(), readCloseEvent);
    const result = await reader.readStepEvents(workflow('Failed'), 3);
    expect(result).toEqual({
      events: events(1, 3),
      truncated: true,
      closeEvent,
    });
    expect(readCloseEvent).toHaveBeenCalledTimes(1);
    expect(readCloseEvent).toHaveBeenCalledWith(ref);
  });

  it('does not read the close event of a whole history', async () => {
    const readCloseEvent = jest.fn(async () => closeEvent);
    const historyPage = jest.fn(async () => ({
      items: events(1, 2),
      nextPageToken: undefined,
    }));
    const { reader } = stepReader(historyPage, readCloseEvent);
    expect(await reader.readStepEvents(workflow('Failed'), 3)).toEqual({
      events: events(1, 2),
      truncated: false,
      closeEvent: undefined,
    });
    expect(readCloseEvent).not.toHaveBeenCalled();
  });

  it('does not read the close event of a run that did not fail', async () => {
    const readCloseEvent = jest.fn(async () => closeEvent);
    const { reader } = stepReader(cutHistory(), readCloseEvent);
    for (const status of ['Running', 'Completed'] as const) {
      const result = await reader.readStepEvents(workflow(status), 3);
      expect(result.truncated).toBe(true);
      expect(result.closeEvent).toBeUndefined();
    }
    expect(readCloseEvent).not.toHaveBeenCalled();
  });

  it('uses the close event that was kept with the run, also when there was none', async () => {
    const readCloseEvent = jest.fn(async () => closeEvent);
    const { reader } = stepReader(cutHistory(), readCloseEvent);
    const kept = workflow('Failed');
    keepCloseEvent(kept, { eventId: 7 });
    expect((await reader.readStepEvents(kept, 3)).closeEvent).toEqual({
      eventId: 7,
    });
    const keptWithout = workflow('Failed');
    keepCloseEvent(keptWithout, undefined);
    expect(
      (await reader.readStepEvents(keptWithout, 3)).closeEvent,
    ).toBeUndefined();
    expect(readCloseEvent).not.toHaveBeenCalled();
  });

  it('answers without a close event when it cannot be read', async () => {
    const readCloseEvent = jest.fn(async () => {
      throw new TypeError('down');
    });
    const { reader, logger, debug } = stepReader(cutHistory(), readCloseEvent);
    expect(await reader.readStepEvents(workflow('TimedOut'), 3)).toEqual({
      events: events(1, 3),
      truncated: true,
      closeEvent: undefined,
    });
    expect(logger.child).toHaveBeenCalledWith({
      ...ref,
      errorName: 'TypeError',
    });
    expect(debug).toHaveBeenCalledWith(
      'The close event of a run could not be read',
    );
  });
});
