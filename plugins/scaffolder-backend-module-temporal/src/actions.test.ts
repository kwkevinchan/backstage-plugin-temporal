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

import { mockCredentials, mockServices } from '@backstage/backend-test-utils';
import { catalogServiceMock } from '@backstage/plugin-catalog-node/testUtils';
import {
  ConflictError,
  InputError,
  NotAllowedError,
  ResponseError,
} from '@backstage/errors';
import { createMockActionContext } from '@backstage/plugin-scaffolder-node-test-utils';
import { TemporalPluginClient } from '@kwkevinchan/backstage-plugin-temporal-node';
import {
  createTemporalWorkflowSignalAction,
  createTemporalWorkflowStartAction,
  createTemporalWorkflowUpdateAction,
  createTemporalWorkflowWaitAction,
  MAX_MESSAGE_NAME_LENGTH,
} from './actions';
// The limit of the backend is not public, so the test reads it from its source.
// eslint-disable-next-line @backstage/no-relative-monorepo-imports
import { MAX_MESSAGE_NAME_LENGTH as BACKEND_MAX_MESSAGE_NAME_LENGTH } from '@kwkevinchan/backstage-plugin-temporal-common/alpha';

const user = mockCredentials.user('user:default/alice');

const entity = (
  kind: string,
  name: string,
  annotations: Record<string, string>,
) => ({
  apiVersion: 'backstage.io/v1alpha1',
  kind,
  metadata: { name, namespace: 'default', annotations },
  spec: {},
});

/** Entities with a namespace, with none, and a TemporalWorkflow with one. */
const entities = [
  entity('Component', 'billing', {
    'temporal.io/workflow-type': 'billingWorkflow',
    'temporal.io/namespace': 'billing',
  }),
  entity('Component', 'plain', {
    'temporal.io/workflow-type': 'plainWorkflow',
  }),
  {
    apiVersion: 'temporal.io/v1alpha1',
    kind: 'TemporalWorkflow',
    metadata: { name: 'audit', namespace: 'default' },
    spec: {
      owner: 'group:default/a',
      workflowType: 'auditWorkflow',
      namespace: 'audit',
    },
  },
  entity('Component', 'broken', {
    'temporal.io/workflow-type': 'x',
    'temporal.io/namespace': 'Not A Namespace!',
  }),
];

function setup(defaultNamespace = 'default', allowServiceWrites?: boolean) {
  const client = {
    start: jest.fn().mockResolvedValue({
      namespace: 'default',
      workflowId: 'release-1',
      runId: 'run-1',
    }),
    describe: jest.fn(),
    latestRunId: jest.fn().mockResolvedValue('run-1'),
    result: jest.fn(),
    send: jest.fn().mockResolvedValue({ result: { approved: true } }),
  };
  const options = {
    client: client as unknown as TemporalPluginClient,
    auth: mockServices.auth(),
    allowServiceWrites,
    catalog: catalogServiceMock({ entities: entities as any }),
    appBaseUrl: 'http://backstage/',
    defaultNamespace,
  };
  return { client, options };
}

function context(input: Record<string, unknown>, extra: object = {}) {
  // The mock context keeps its own credentials, checkpoint and dry run
  // flag; these are set on it afterwards.
  const ctx = createMockActionContext({ input: input as any });
  Object.assign(ctx, {
    getInitiatorCredentials: async () => user,
    checkpoint: async ({ fn }: any) => fn(),
    ...extra,
  });
  return ctx;
}

describe('temporal:workflow:start', () => {
  it('starts the workflow of an entity as the user and outputs it', async () => {
    const { client, options } = setup();
    const ctx = context({
      entityRef: 'temporalworkflow:default/release',
      args: { service: 'orders' },
    });
    await createTemporalWorkflowStartAction(options).handler(ctx);
    expect(client.start).toHaveBeenCalledWith(
      expect.objectContaining({
        entityRef: 'temporalworkflow:default/release',
        args: [{ service: 'orders' }],
        namespace: undefined,
        // From the task and the step, so a retry cannot start a second one.
        workflowId: `release-${ctx.task.id}-${ctx.step!.id}`,
        workflowIdReusePolicy: 'REJECT_DUPLICATE',
      }),
      user,
    );
    expect(ctx.output).toHaveBeenCalledWith('workflowId', 'release-1');
    expect(ctx.output).toHaveBeenCalledWith('runId', 'run-1');
    expect(ctx.output).toHaveBeenCalledWith(
      'workflowUrl',
      'http://backstage/temporal/namespaces/default/workflows/release-1/runs/run-1',
    );
  });

  it('forwards explicit approvers to client.start', async () => {
    const { client, options } = setup();
    const ctx = context({
      entityRef: 'temporalworkflow:default/release',
      args: { service: 'orders' },
      approvers: ['group:default/platform-approvers', 'user:default/alice'],
    });
    await createTemporalWorkflowStartAction(options).handler(ctx);
    expect(client.start).toHaveBeenCalledWith(
      expect.objectContaining({
        entityRef: 'temporalworkflow:default/release',
        approvers: ['group:default/platform-approvers', 'user:default/alice'],
      }),
      user,
    );
  });

  it('needs an entity, or a workflow type and a task queue', async () => {
    const { client, options } = setup();
    await expect(
      createTemporalWorkflowStartAction(options).handler(
        context({ workflowType: 'orderWorkflow' }),
      ),
    ).rejects.toThrow('Give entityRef, or workflowType and taskQueue');
    expect(client.start).not.toHaveBeenCalled();
  });

  it('keeps the started workflow when the task is retried', async () => {
    const { client, options } = setup();
    const saved = { namespace: 'default', workflowId: 'old', runId: 'r0' };
    const ctx = context(
      { workflowType: 'orderWorkflow', taskQueue: 'orders', args: [1, 2] },
      { checkpoint: async () => saved },
    );
    await createTemporalWorkflowStartAction(options).handler(ctx);
    expect(client.start).not.toHaveBeenCalled();
    expect(ctx.output).toHaveBeenCalledWith('workflowId', 'old');
  });

  it('starts nothing in a dry run', async () => {
    const { client, options } = setup();
    const ctx = context(
      { workflowType: 'orderWorkflow', taskQueue: 'orders' },
      { isDryRun: true },
    );
    await createTemporalWorkflowStartAction(options).handler(ctx);
    expect(client.start).not.toHaveBeenCalled();
    expect(ctx.output).toHaveBeenCalledWith('workflowId', 'dry-run');
  });

  it('uses explicit workflowId, handles namespace with or without entityRef, and wraps scalar args', async () => {
    const { client, options } = setup();

    await createTemporalWorkflowStartAction(options).handler(
      context({
        entityRef: 'temporalworkflow:default/release',
        namespace: 'ignored-ns',
        workflowId: 'custom-release-1',
        args: 'canary',
      }),
    );
    expect(client.start).toHaveBeenLastCalledWith(
      {
        entityRef: 'temporalworkflow:default/release',
        workflowType: undefined,
        taskQueue: undefined,
        namespace: undefined,
        workflowId: 'custom-release-1',
        args: ['canary'],
      },
      user,
    );

    await createTemporalWorkflowStartAction(options).handler(
      context({
        workflowType: 'orderWorkflow',
        taskQueue: 'orders',
        namespace: 'billing',
        workflowId: 'order-custom-2',
        args: 42,
      }),
    );
    expect(client.start).toHaveBeenLastCalledWith(
      {
        entityRef: undefined,
        workflowType: 'orderWorkflow',
        taskQueue: 'orders',
        namespace: 'billing',
        workflowId: 'order-custom-2',
        args: [42],
      },
      user,
    );

    const dryCtx = context(
      {
        workflowType: 'orderWorkflow',
        taskQueue: 'orders',
        namespace: 'billing',
        workflowId: 'custom-dry',
      },
      { isDryRun: true },
    );
    await createTemporalWorkflowStartAction(options).handler(dryCtx);
    expect(dryCtx.output).toHaveBeenCalledWith('namespace', 'billing');
    expect(dryCtx.output).toHaveBeenCalledWith('workflowId', 'custom-dry');
  });

  const duplicateConflict = async () =>
    ResponseError.fromResponse(
      new Response(
        JSON.stringify({
          error: {
            name: 'ConflictError',
            message: 'Workflow execution already finished',
          },
          request: { method: 'POST', url: '/' },
          response: { statusCode: 409 },
        }),
        { status: 409, headers: { 'Content-Type': 'application/json' } },
      ),
    );

  it('rejects a duplicate default workflow ID with a clear ConflictError', async () => {
    const { client, options } = setup();
    client.start.mockRejectedValueOnce(await duplicateConflict());
    const ctx = context({
      entityRef: 'temporalworkflow:default/release',
    });
    const defaultId = `release-${ctx.task.id}-${ctx.step!.id}`;
    const err = await createTemporalWorkflowStartAction(options)
      .handler(ctx)
      .catch(e => e);
    expect(err).toBeInstanceOf(ConflictError);
    expect(err.message).toContain(defaultId);
    expect(err.message).toContain('has already been run');
  });

  it('rethrows 409 unchanged when an explicit workflowId is given', async () => {
    const { client, options } = setup();
    const original = await duplicateConflict();
    client.start.mockRejectedValueOnce(original);
    const err = await createTemporalWorkflowStartAction(options)
      .handler(
        context({
          workflowType: 'orderWorkflow',
          taskQueue: 'orders',
          workflowId: 'custom-dup-1',
        }),
      )
      .catch(e => e);
    expect(err).toBe(original);
    expect(err).toBeInstanceOf(ResponseError);
  });
});

describe('temporal:workflow:wait', () => {
  const running = { status: 'Running', runId: 'run-1', searchAttributes: {} };

  it('keeps waiting while the workflow is paused', async () => {
    const { client, options } = setup();
    client.describe
      .mockResolvedValueOnce({
        status: 'Paused',
        runId: 'run-1',
        searchAttributes: {},
      })
      .mockResolvedValueOnce({ ...running, status: 'Completed' });
    client.result.mockResolvedValue({
      status: 'Completed',
      result: { encoding: 'json/plain', value: 'deployed' },
    });
    await createTemporalWorkflowWaitAction(options).handler(
      context({
        workflowId: 'release-1',
        intervalSeconds: 1,
        includeResult: true,
      }),
    );
    expect(client.describe).toHaveBeenCalledTimes(2);
    expect(client.result).toHaveBeenCalled();
  });

  it('waits until the workflow closes and outputs its result', async () => {
    const { client, options } = setup();
    client.describe
      .mockResolvedValueOnce(running)
      .mockResolvedValueOnce({ ...running, status: 'Completed' });
    client.result.mockResolvedValue({
      status: 'Completed',
      result: { encoding: 'json/plain', value: 'deployed' },
    });
    const ctx = context({
      workflowId: 'release-1',
      intervalSeconds: 1,
      includeResult: true,
    });
    await createTemporalWorkflowWaitAction(options).handler(ctx);
    expect(client.describe).toHaveBeenCalledTimes(2);
    expect(client.describe).toHaveBeenCalledWith(
      { namespace: 'default', workflowId: 'release-1', runId: 'run-1' },
      undefined,
      user,
    );
    expect(ctx.output).toHaveBeenCalledWith('status', 'Completed');
    expect(ctx.output).toHaveBeenCalledWith('result', {
      encoding: 'json/plain',
      value: 'deployed',
    });
  });

  it('stops when a search attribute is true', async () => {
    const { client, options } = setup();
    client.describe.mockResolvedValue({
      ...running,
      searchAttributes: { ApprovalPending: true },
    });
    const ctx = context({
      workflowId: 'release-1',
      untilSearchAttribute: 'ApprovalPending',
    });
    await createTemporalWorkflowWaitAction(options).handler(ctx);
    expect(ctx.output).toHaveBeenCalledWith('status', 'Running');
    expect(client.result).not.toHaveBeenCalled();
  });

  it('stops when a search attribute is a single-element [true]', async () => {
    const { client, options } = setup();
    client.describe.mockResolvedValue({
      ...running,
      searchAttributes: { ApprovalPending: [true] },
    });
    const ctx = context({
      workflowId: 'release-1',
      untilSearchAttribute: 'ApprovalPending',
    });
    await createTemporalWorkflowWaitAction(options).handler(ctx);
    expect(client.describe).toHaveBeenCalledTimes(1);
    expect(ctx.output).toHaveBeenCalledWith('status', 'Running');
    expect(client.result).not.toHaveBeenCalled();
  });

  // A running workflow must keep being polled. These values are not true,
  // so the wait ends on the timeout, not on the attribute.
  it.each([[false], [[false]], [[true, false]], [['true']]])(
    'keeps waiting when a search attribute is %j',
    async (value: unknown) => {
      jest.useFakeTimers();
      jest.setSystemTime(0);
      try {
        const { client, options } = setup();
        const times: number[] = [];
        client.describe.mockImplementation(async () => {
          times.push(Date.now() / 1000);
          return {
            ...running,
            searchAttributes: { ApprovalPending: value },
          };
        });
        const ctx = context({
          workflowId: 'release-1',
          untilSearchAttribute: 'ApprovalPending',
          timeoutSeconds: 20,
          intervalSeconds: 5,
        });
        const result = createTemporalWorkflowWaitAction(options).handler(ctx);
        const settled = result.then(
          () => 'done',
          e => e as Error,
        );
        await jest.advanceTimersByTimeAsync(20 * 1000);
        const outcome = await settled;
        expect(outcome).toBeInstanceOf(Error);
        expect((outcome as Error).message).toBe(
          'Workflow release-1 is still running after 20 seconds',
        );
        expect(times).toEqual([0, 5, 15, 20]);
        expect(ctx.output).not.toHaveBeenCalledWith('status', 'Running');
      } finally {
        jest.useRealTimers();
      }
    },
  );

  it('fails when the workflow does not complete', async () => {
    const { client, options } = setup();
    client.describe.mockResolvedValue({ ...running, status: 'Failed' });
    await expect(
      createTemporalWorkflowWaitAction(options).handler(
        context({ workflowId: 'release-1' }),
      ),
    ).rejects.toThrow('closed as Failed');
  });

  it('keeps waiting on an Unknown status and stops on every closed status', async () => {
    jest.useFakeTimers();
    try {
      const { client, options } = setup();
      client.describe
        .mockResolvedValueOnce({ ...running, status: 'Unknown' })
        .mockResolvedValueOnce({ ...running, status: 'Terminated' });
      const ctx = context({
        workflowId: 'release-1',
        failIfNotCompleted: false,
      });
      const done = createTemporalWorkflowWaitAction(options).handler(ctx);
      await jest.advanceTimersByTimeAsync(5000);
      await done;
      expect(client.describe).toHaveBeenCalledTimes(2);
      expect(ctx.output).toHaveBeenCalledWith('status', 'Terminated');
      expect(ctx.output).not.toHaveBeenCalledWith('status', 'Unknown');
    } finally {
      jest.useRealTimers();
    }
    for (const status of ['Completed', 'Failed', 'Canceled', 'TimedOut']) {
      const { client, options } = setup();
      client.describe.mockResolvedValue({ ...running, status });
      await createTemporalWorkflowWaitAction(options).handler(
        context({ workflowId: 'release-1', failIfNotCompleted: false }),
      );
      expect(client.describe).toHaveBeenCalledTimes(1);
    }
  });

  it('outputs an Unknown status and not Completed in a dry run', async () => {
    const { client, options } = setup();
    const ctx = context({ workflowId: 'release-1' }, { isDryRun: true });
    await createTemporalWorkflowWaitAction(options).handler(ctx);
    expect(ctx.output).toHaveBeenCalledWith('status', 'Unknown');
    expect(ctx.output).not.toHaveBeenCalledWith('status', 'Completed');
    expect(client.describe).not.toHaveBeenCalled();
  });

  it('gives up after the timeout', async () => {
    const { client, options } = setup();
    client.describe.mockResolvedValue(running);
    await expect(
      createTemporalWorkflowWaitAction(options).handler(
        context({
          workflowId: 'release-1',
          timeoutSeconds: 1,
          intervalSeconds: 1,
        }),
      ),
    ).rejects.toThrow('still running after 1 seconds');
  });
});

describe('temporal:workflow:wait across runs', () => {
  it('follows the run that the given run continued as', async () => {
    const { client, options } = setup();
    client.describe
      .mockResolvedValueOnce({
        status: 'ContinuedAsNew',
        runId: 'run-1',
        continuedAsNewRunId: 'run-2',
      })
      .mockResolvedValueOnce({ status: 'Completed', runId: 'run-2' });
    const ctx = context({ workflowId: 'long-1', runId: 'run-1' });
    await createTemporalWorkflowWaitAction(options).handler(ctx);
    expect(client.describe.mock.calls[1][0]).toEqual({
      namespace: 'default',
      workflowId: 'long-1',
      runId: 'run-2',
    });
    expect(client.latestRunId).not.toHaveBeenCalled();
    expect(ctx.output).toHaveBeenCalledWith('runId', 'run-2');
  });

  it('looks up the latest run when the run that continued as new does not name the next one', async () => {
    const { client, options } = setup();
    client.latestRunId.mockResolvedValue('run-3');
    client.describe
      .mockResolvedValueOnce({ status: 'ContinuedAsNew', runId: 'run-1' })
      .mockResolvedValueOnce({ status: 'Completed', runId: 'run-3' });
    const ctx = context({ workflowId: 'long-1', runId: 'run-1' });
    await createTemporalWorkflowWaitAction(options).handler(ctx);
    expect(client.latestRunId).toHaveBeenCalledWith(
      { namespace: 'default', workflowId: 'long-1' },
      undefined,
      user,
    );
    expect(client.describe.mock.calls[1][0].runId).toBe('run-3');
    expect(ctx.output).toHaveBeenCalledWith('runId', 'run-3');
  });

  it('waits for the run list without a run ID until the workflow is listed', async () => {
    const { client, options } = setup();
    client.latestRunId
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce('run-1');
    client.describe.mockResolvedValue({ status: 'Completed', runId: 'run-1' });
    const ctx = context({ workflowId: 'w', intervalSeconds: 1 });
    await createTemporalWorkflowWaitAction(options).handler(ctx);
    expect(client.latestRunId).toHaveBeenCalledTimes(2);
    expect(client.describe).toHaveBeenCalledTimes(1);
    expect(ctx.output).toHaveBeenCalledWith('status', 'Completed');
  });

  it('says when no run is listed before the timeout', async () => {
    const { client, options } = setup();
    client.latestRunId.mockResolvedValue(undefined);
    await expect(
      createTemporalWorkflowWaitAction(options).handler(
        context({ workflowId: 'w', timeoutSeconds: 1, intervalSeconds: 1 }),
      ),
    ).rejects.toThrow('No run of workflow w was found in 1 seconds');
    expect(client.describe).not.toHaveBeenCalled();
  });

  it('looks a last time at the deadline', async () => {
    const { client, options } = setup();
    client.describe
      .mockResolvedValueOnce({ status: 'Running', runId: 'r' })
      .mockResolvedValueOnce({ status: 'Completed', runId: 'r' });
    const ctx = context({
      workflowId: 'w',
      timeoutSeconds: 1,
      intervalSeconds: 5,
    });
    await createTemporalWorkflowWaitAction(options).handler(ctx);
    expect(client.describe).toHaveBeenCalledTimes(2);
  });
});

describe('temporal:workflow:wait boundaries', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(0);
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('stops following continued-as-new runs after the timeout', async () => {
    const { client, options } = setup();
    client.describe.mockImplementation(async () => {
      jest.setSystemTime(2000);
      return {
        status: 'ContinuedAsNew',
        runId: 'run-1',
        continuedAsNewRunId: 'run-2',
      };
    });
    await expect(
      createTemporalWorkflowWaitAction(options).handler(
        context({
          workflowId: 'long-1',
          runId: 'run-1',
          timeoutSeconds: 1,
        }),
      ),
    ).rejects.toThrow('still running after 1 seconds');
    expect(client.describe).toHaveBeenCalledTimes(1);
  });

  it('stops following continued-as-new runs when the task is aborted', async () => {
    const { client, options } = setup();
    const controller = new AbortController();
    let calls = 0;
    client.describe.mockImplementation(async () => {
      calls += 1;
      if (calls === 2) controller.abort();
      return {
        status: 'ContinuedAsNew',
        runId: `run-${calls}`,
        continuedAsNewRunId: `run-${calls + 1}`,
      };
    });
    await expect(
      createTemporalWorkflowWaitAction(options).handler(
        context(
          { workflowId: 'long-1', runId: 'run-1', timeoutSeconds: 60 },
          { signal: controller.signal },
        ),
      ),
    ).rejects.toThrow('The task was cancelled');
    expect(calls).toBe(2);
  });

  it('removes the abort listener when a pause ends', async () => {
    const { client, options } = setup();
    client.describe
      .mockResolvedValueOnce({ status: 'Running', runId: 'r' })
      .mockResolvedValueOnce({ status: 'Completed', runId: 'r' });
    const controller = new AbortController();
    const remove = jest.spyOn(controller.signal, 'removeEventListener');
    const done = createTemporalWorkflowWaitAction(options).handler(
      context(
        { workflowId: 'w', timeoutSeconds: 30, intervalSeconds: 1 },
        { signal: controller.signal },
      ),
    );
    await jest.advanceTimersByTimeAsync(1000);
    await done;
    expect(remove).toHaveBeenCalledWith('abort', expect.any(Function));
  });

  it('removes the abort listener when the task is cancelled during a pause', async () => {
    const { client, options } = setup();
    client.describe.mockResolvedValue({ status: 'Running', runId: 'r' });
    const controller = new AbortController();
    const remove = jest.spyOn(controller.signal, 'removeEventListener');
    const done = createTemporalWorkflowWaitAction(options).handler(
      context(
        { workflowId: 'w', timeoutSeconds: 30, intervalSeconds: 10 },
        { signal: controller.signal },
      ),
    );
    const settled = done.then(
      () => 'ok',
      (error: Error) => error,
    );
    await jest.advanceTimersByTimeAsync(0);
    controller.abort();
    await expect(settled).resolves.toMatchObject({
      message: 'The task was cancelled',
    });
    expect(remove).toHaveBeenCalledWith('abort', expect.any(Function));
  });
});

describe('temporal:workflow:wait polling interval', () => {
  const running = { status: 'Running', runId: 'r', searchAttributes: {} };

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(0);
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  /**
   * Runs the wait against a workflow that never closes, or that closes at
   * the given call, and returns the seconds at which describe was called.
   */
  async function run(
    input: Record<string, unknown>,
    { closeAtCall, extra }: { closeAtCall?: number; extra?: object } = {},
  ) {
    const { client, options } = setup();
    const times: number[] = [];
    client.describe.mockImplementation(async () => {
      times.push(Date.now() / 1000);
      return closeAtCall !== undefined && times.length >= closeAtCall
        ? { ...running, status: 'Completed' }
        : running;
    });
    const ctx = context({ workflowId: 'w', ...input }, extra);
    const result = createTemporalWorkflowWaitAction(options).handler(ctx);
    const settled = result.then(
      () => 'done',
      e => e as Error,
    );
    await jest.advanceTimersByTimeAsync(4000 * 1000);
    return { times, outcome: await settled, client };
  }

  const gaps = (times: number[]) => times.slice(1).map((t, i) => t - times[i]);

  it('doubles the pause up to 30 seconds by default', async () => {
    const { times, outcome } = await run({ timeoutSeconds: 600 });
    expect(times.slice(0, 8)).toEqual([0, 5, 15, 35, 65, 95, 125, 155]);
    expect(gaps(times).slice(0, 7)).toEqual([5, 10, 20, 30, 30, 30, 30]);
    // Looks at 0, 5, 15, 35, then every 30 seconds to 575, and at 600.
    expect(times).toHaveLength(23);
    expect(times[times.length - 1]).toBe(600);
    expect((outcome as Error).message).toBe(
      'Workflow w is still running after 600 seconds',
    );
  });

  it('looks 123 times in an hour by default', async () => {
    const { times } = await run({ timeoutSeconds: 3600 });
    expect(times).toHaveLength(123);
  });

  it('keeps an intervalSeconds above the default cap fixed', async () => {
    const { times } = await run({ timeoutSeconds: 300, intervalSeconds: 60 });
    expect(times).toEqual([0, 60, 120, 180, 240, 300]);
  });

  it('returns at once when the workflow closes, without another pause', async () => {
    const { times, outcome } = await run({}, { closeAtCall: 4 });
    expect(outcome).toBe('done');
    expect(times).toEqual([0, 5, 15, 35]);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('looks at once when it starts', async () => {
    const { client, options } = setup();
    client.describe.mockResolvedValue({ ...running, status: 'Completed' });
    await createTemporalWorkflowWaitAction(options).handler(
      context({ workflowId: 'w' }),
    );
    expect(client.describe).toHaveBeenCalledTimes(1);
  });

  it('backs off the same way when waiting for a search attribute', async () => {
    const { client, options } = setup();
    const times: number[] = [];
    client.describe.mockImplementation(async () => {
      times.push(Date.now() / 1000);
      return {
        ...running,
        searchAttributes: { ApprovalPending: times.length >= 5 },
      };
    });
    const ctx = context({
      workflowId: 'w',
      untilSearchAttribute: 'ApprovalPending',
    });
    const done = createTemporalWorkflowWaitAction(options).handler(ctx);
    await jest.advanceTimersByTimeAsync(1000 * 1000);
    await done;
    expect(times).toEqual([0, 5, 15, 35, 65]);
    expect(ctx.output).toHaveBeenCalledWith('status', 'Running');
  });

  it('cuts the last pause at the deadline', async () => {
    const { times } = await run({ timeoutSeconds: 50 });
    expect(times).toEqual([0, 5, 15, 35, 50]);
  });

  it('fails at once when a look throws, without a retry', async () => {
    const { client, options } = setup();
    client.describe.mockRejectedValueOnce(new Error('500'));
    const ctx = context({ workflowId: 'w' });
    const timersBefore = jest.getTimerCount();
    await expect(
      createTemporalWorkflowWaitAction(options).handler(ctx),
    ).rejects.toThrow('500');
    expect(client.describe).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(timersBefore);
  });

  it('fails at once when a later look throws, without a retry', async () => {
    const { client, options } = setup();
    client.describe
      .mockResolvedValueOnce(running)
      .mockResolvedValueOnce(running)
      .mockRejectedValueOnce(new Error('500'));
    const result = createTemporalWorkflowWaitAction(options).handler(
      context({ workflowId: 'w' }),
    );
    const settled = result.then(
      () => 'done',
      e => e as Error,
    );
    await jest.advanceTimersByTimeAsync(1000 * 1000);
    expect(((await settled) as Error).message).toBe('500');
    expect(client.describe).toHaveBeenCalledTimes(3);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('stops at once when the task is cancelled', async () => {
    const { client, options } = setup();
    client.describe.mockResolvedValue(running);
    const controller = new AbortController();
    const result = createTemporalWorkflowWaitAction(options).handler(
      context({ workflowId: 'w' }, { signal: controller.signal }),
    );
    const settled = result.then(
      () => 'done',
      e => e as Error,
    );
    await jest.advanceTimersByTimeAsync(7 * 1000);
    expect(client.describe).toHaveBeenCalledTimes(2);
    controller.abort();
    const outcome = await settled;
    expect((outcome as Error).message).toBe('The task was cancelled');
    expect(jest.getTimerCount()).toBe(0);
    await jest.advanceTimersByTimeAsync(100 * 1000);
    expect(client.describe).toHaveBeenCalledTimes(2);
  });
});

describe('temporal:workflow:update', () => {
  const update = (input: Record<string, unknown>, extra?: object) =>
    context({ workflowId: 'release-1', name: 'approve', ...input }, extra);

  it('sends an update and outputs its result', async () => {
    const { client, options } = setup();
    const ctx = update({
      namespace: 'billing',
      entityRef: 'component:default/orders',
      args: { approved: true },
    });
    await createTemporalWorkflowUpdateAction(options).handler(ctx);
    expect(client.send).toHaveBeenCalledWith(
      'update',
      { namespace: 'billing', workflowId: 'release-1', runId: 'run-1' },
      { name: 'approve', args: [{ approved: true }] },
      'component:default/orders',
      user,
    );
    expect(ctx.output).toHaveBeenCalledWith('runId', 'run-1');
    expect(ctx.output).toHaveBeenCalledWith('result', { approved: true });
  });

  it('outputs a result that is null, and none when the update has no result', async () => {
    const { client, options } = setup();
    client.send.mockResolvedValue({ result: null });
    const withNull = update({});
    await createTemporalWorkflowUpdateAction(options).handler(withNull);
    expect(withNull.output).toHaveBeenCalledWith('result', null);
    for (const response of [undefined, {}]) {
      client.send.mockResolvedValue(response);
      const without = update({});
      await createTemporalWorkflowUpdateAction(options).handler(without);
      expect(without.output).not.toHaveBeenCalledWith(
        'result',
        expect.anything(),
      );
      expect(without.output).not.toHaveBeenCalledWith('result', null);
    }
  });

  it('keeps a null result in the checkpoint of a retried task', async () => {
    const { client, options } = setup();
    const ctx = update(
      {},
      {
        checkpoint: async () => ({
          hasResult: true,
          result: null,
          runId: 'run-1',
        }),
      },
    );
    await createTemporalWorkflowUpdateAction(options).handler(ctx);
    expect(client.send).not.toHaveBeenCalled();
    expect(ctx.output).toHaveBeenCalledWith('result', null);
  });

  it('does not retry a continuedAsNew conflict, which the backend follows', async () => {
    const { client, options } = setup();
    client.send.mockRejectedValue(
      await ResponseError.fromResponse(
        new Response(
          JSON.stringify({
            error: {
              name: 'ConflictError',
              message: 'not running',
              continuedAsNewRunId: 'run-2',
            },
            request: { method: 'POST', url: '/' },
            response: { statusCode: 409 },
          }),
          { status: 409, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );
    await expect(
      createTemporalWorkflowUpdateAction(options).handler(update({})),
    ).rejects.toThrow(/409/);
    expect(client.send).toHaveBeenCalledTimes(1);
  });

  it('sends nothing in a dry run, and is refused for a service principal by default', async () => {
    const { client, options } = setup();
    await createTemporalWorkflowUpdateAction(options).handler(
      update({}, { isDryRun: true }),
    );
    await expect(
      createTemporalWorkflowUpdateAction(options).handler(
        update(
          {},
          { getInitiatorCredentials: async () => mockCredentials.service() },
        ),
      ),
    ).rejects.toThrow(/temporal:workflow:update needs a task that runs as/);
    expect(client.send).not.toHaveBeenCalled();
  });
});

describe('temporal:workflow:signal', () => {
  it('sends a signal', async () => {
    const { client, options } = setup();
    client.send.mockResolvedValue(undefined);
    const ctx = context({ workflowId: 'ticket-1', name: 'close' });
    await createTemporalWorkflowSignalAction(options).handler(ctx);
    expect(client.send).toHaveBeenCalledWith(
      'signal',
      { namespace: 'default', workflowId: 'ticket-1', runId: 'run-1' },
      { name: 'close', args: [] },
      undefined,
      user,
    );
    expect(ctx.output).toHaveBeenCalledWith('runId', 'run-1');
    expect(ctx.output).not.toHaveBeenCalledWith('result', expect.anything());
  });

  it('does not take a kind, so it cannot send an update', async () => {
    const { client, options } = setup();
    client.send.mockResolvedValue(undefined);
    await createTemporalWorkflowSignalAction(options).handler(
      context({ workflowId: 'w', name: 'close', kind: 'update' }),
    );
    expect(client.send.mock.calls[0][0]).toBe('signal');
  });
});

describe('the run of signal', () => {
  const conflict = (continuedAsNewRunId?: string) =>
    ResponseError.fromResponse(
      new Response(
        JSON.stringify({
          error: {
            name: 'ConflictError',
            message: 'Workflow long-1 is not running (ContinuedAsNew)',
            ...(continuedAsNewRunId ? { continuedAsNewRunId } : {}),
          },
          request: { method: 'POST', url: '/' },
          response: { statusCode: 409 },
        }),
        { status: 409, headers: { 'Content-Type': 'application/json' } },
      ),
    );

  it('sends to the given run without looking it up, and outputs it', async () => {
    const { client, options } = setup();
    const ctx = context({ workflowId: 'w', runId: 'run-9', name: 'close' });
    await createTemporalWorkflowSignalAction(options).handler(ctx);
    expect(client.latestRunId).not.toHaveBeenCalled();
    expect(client.send.mock.calls[0][1]).toEqual({
      namespace: 'default',
      workflowId: 'w',
      runId: 'run-9',
    });
    expect(ctx.output).toHaveBeenCalledWith('runId', 'run-9');
  });

  it('sends once more to the run it continued as when the run it looked up continued as new', async () => {
    const { client, options } = setup();
    client.send
      .mockRejectedValueOnce(await conflict('run-2'))
      .mockResolvedValueOnce(undefined);
    const ctx = context({ workflowId: 'long-1', name: 'close' });
    await createTemporalWorkflowSignalAction(options).handler(ctx);
    expect(client.send.mock.calls.map(c => c[1].runId)).toEqual([
      'run-1',
      'run-2',
    ]);
    expect(ctx.output).toHaveBeenCalledWith('runId', 'run-2');
  });

  it('does not retry a given run, nor a conflict without a run to follow', async () => {
    const { client, options } = setup();
    client.send.mockRejectedValue(await conflict('run-2'));
    await expect(
      createTemporalWorkflowSignalAction(options).handler(
        context({ workflowId: 'long-1', runId: 'run-1', name: 'close' }),
      ),
    ).rejects.toThrow(/409/);
    expect(client.send).toHaveBeenCalledTimes(1);
    client.send.mockReset().mockRejectedValue(await conflict());
    await expect(
      createTemporalWorkflowSignalAction(options).handler(
        context({ workflowId: 'long-1', name: 'close' }),
      ),
    ).rejects.toThrow(/409/);
    expect(client.send).toHaveBeenCalledTimes(1);
  });

  it('fails when the workflow ID has no run', async () => {
    const { client, options } = setup();
    client.latestRunId.mockResolvedValue(undefined);
    await expect(
      createTemporalWorkflowSignalAction(options).handler(
        context({ workflowId: 'gone', name: 'close' }),
      ),
    ).rejects.toThrow('No run of workflow gone was found');
    expect(client.send).not.toHaveBeenCalled();
  });
});

describe('the namespace of wait and signal', () => {
  // The backend plugin's default namespace when none is given, as for
  // start: a workflow started there is found without a namespace.
  it('is the default namespace of the backend plugin', async () => {
    const { client, options } = setup('team-a');
    client.describe.mockResolvedValue({ status: 'Completed', runId: 'run-1' });
    await createTemporalWorkflowWaitAction(options).handler(
      context({ workflowId: 'release-1' }),
    );
    expect(client.describe).toHaveBeenCalledWith(
      { namespace: 'team-a', workflowId: 'release-1', runId: 'run-1' },
      undefined,
      user,
    );
    await createTemporalWorkflowSignalAction(options).handler(
      context({ workflowId: 'release-1', name: 'approve' }),
    );
    expect(client.send).toHaveBeenCalledWith(
      'signal',
      { namespace: 'team-a', workflowId: 'release-1', runId: 'run-1' },
      { name: 'approve', args: [] },
      undefined,
      user,
    );
  });

  it('is the given one', async () => {
    const { client, options } = setup('team-a');
    client.describe.mockResolvedValue({ status: 'Completed', runId: 'run-1' });
    await createTemporalWorkflowWaitAction(options).handler(
      context({ workflowId: 'release-1', namespace: 'billing' }),
    );
    expect(client.describe).toHaveBeenCalledWith(
      { namespace: 'billing', workflowId: 'release-1', runId: 'run-1' },
      undefined,
      user,
    );
  });
});

describe('the namespace of wait and signal for an entity', () => {
  const waitNamespace = async (
    input: Record<string, unknown>,
    d = 'team-a',
  ) => {
    const { client, options } = setup(d);
    client.describe.mockResolvedValue({ status: 'Completed', runId: 'run-1' });
    await createTemporalWorkflowWaitAction(options).handler(
      context({ workflowId: 'release-1', ...input }),
    );
    return client.describe.mock.calls[0][0].namespace;
  };
  const signalNamespace = async (
    input: Record<string, unknown>,
    d = 'team-a',
  ) => {
    const { client, options } = setup(d);
    await createTemporalWorkflowSignalAction(options).handler(
      context({ workflowId: 'release-1', name: 'approve', ...input }),
    );
    return client.send.mock.calls[0][1].namespace;
  };

  it.each([
    [
      'an entity with a namespace',
      'component:default/billing',
      undefined,
      'billing',
    ],
    [
      'a TemporalWorkflow entity with a namespace',
      'temporalworkflow:default/audit',
      undefined,
      'audit',
    ],
    ['an entity without one', 'component:default/plain', undefined, 'team-a'],
    [
      'an explicit namespace over the entity',
      'component:default/billing',
      'other',
      'other',
    ],
  ])('follows %s', async (_name, entityRef, namespace, expected) => {
    const input = { entityRef, namespace };
    expect(await waitNamespace(input)).toBe(expected);
    expect(await signalNamespace(input)).toBe(expected);
  });

  it('does not fall back to the default when the entity cannot be read', async () => {
    const { client, options } = setup();
    await expect(
      createTemporalWorkflowSignalAction(options).handler(
        context({
          workflowId: 'release-1',
          name: 'approve',
          entityRef: 'component:default/missing',
        }),
      ),
    ).rejects.toThrow(/Cannot read the entity component:default\/missing/);
    expect(client.send).not.toHaveBeenCalled();
    await expect(
      createTemporalWorkflowWaitAction(options).handler(
        context({
          workflowId: 'release-1',
          entityRef: 'component:default/broken',
        }),
      ),
    ).rejects.toThrow();
    expect(client.describe).not.toHaveBeenCalled();
  });

  it('reads the entity with the credentials of the user who runs the template', async () => {
    const { options: o2, client } = setup();
    const spy = jest.spyOn(o2.catalog, 'getEntityByRef');
    client.describe.mockResolvedValue({ status: 'Completed', runId: 'run-1' });
    await createTemporalWorkflowWaitAction(o2).handler(
      context({
        workflowId: 'release-1',
        entityRef: 'component:default/billing',
      }),
    );
    await createTemporalWorkflowSignalAction(o2).handler(
      context({
        workflowId: 'release-1',
        name: 'approve',
        entityRef: 'component:default/billing',
      }),
    );
    expect(spy).toHaveBeenCalledTimes(2);
    for (const call of spy.mock.calls) {
      expect(call).toEqual([
        'component:default/billing',
        { credentials: user },
      ]);
    }
  });

  it('rejects an entity with an invalid annotation as an input error', async () => {
    const { options } = setup();
    await expect(
      createTemporalWorkflowWaitAction(options).handler(
        context({
          workflowId: 'release-1',
          entityRef: 'component:default/broken',
        }),
      ),
    ).rejects.toBeInstanceOf(InputError);
  });

  it('does not read the entity in a dry run', async () => {
    const { options } = setup();
    const getEntityByRef = jest.spyOn(options.catalog, 'getEntityByRef');
    const entityRef = 'component:default/missing';
    await createTemporalWorkflowWaitAction(options).handler(
      context({ workflowId: 'release-1', entityRef }, { isDryRun: true }),
    );
    await createTemporalWorkflowSignalAction(options).handler(
      context(
        { workflowId: 'release-1', name: 'approve', entityRef },
        { isDryRun: true },
      ),
    );
    expect(getEntityByRef).not.toHaveBeenCalled();
  });

  it('does not read the entity or send again when the checkpoint has the result', async () => {
    const { client, options } = setup();
    const getEntityByRef = jest.spyOn(options.catalog, 'getEntityByRef');
    await createTemporalWorkflowUpdateAction(options).handler(
      context(
        {
          workflowId: 'release-1',
          name: 'approve',
          entityRef: 'component:default/billing',
        },
        {
          checkpoint: async () => ({
            hasResult: true,
            result: { approved: true },
            runId: 'run-1',
          }),
        },
      ),
    );
    expect(getEntityByRef).not.toHaveBeenCalled();
    expect(client.send).not.toHaveBeenCalled();
  });

  it('does not read the entity when a namespace is given', async () => {
    const { options } = setup();
    const getEntityByRef = jest.spyOn(options.catalog, 'getEntityByRef');
    await signalNamespace({
      entityRef: 'component:default/missing',
      namespace: 'x',
    });
    expect(getEntityByRef).not.toHaveBeenCalled();
  });
});

describe('callers that do not run as a user', () => {
  const service = mockCredentials.service('plugin:test');
  const asService = { getInitiatorCredentials: async () => service };
  const start = { entityRef: 'temporalworkflow:default/release' };
  const signal = { workflowId: 'release-1', name: 'approve' };

  it('are refused by start and signal by default, before any call', async () => {
    const { client, options } = setup();
    await expect(
      createTemporalWorkflowStartAction(options).handler(
        context(start, asService),
      ),
    ).rejects.toThrow(NotAllowedError);
    await expect(
      createTemporalWorkflowSignalAction(options).handler(
        context(signal, asService),
      ),
    ).rejects.toThrow(/temporal\.scaffolder\.allowServiceWrites/);
    expect(client.start).not.toHaveBeenCalled();
    expect(client.latestRunId).not.toHaveBeenCalled();
    expect(client.send).not.toHaveBeenCalled();
  });

  it('are refused when the initiator is not a user, such as no credentials', async () => {
    const { client, options } = setup();
    await expect(
      createTemporalWorkflowStartAction(options).handler(
        context(start, {
          getInitiatorCredentials: async () => mockCredentials.none(),
        }),
      ),
    ).rejects.toThrow(NotAllowedError);
    expect(client.start).not.toHaveBeenCalled();
  });

  it('are allowed by start and signal with allowServiceWrites', async () => {
    const { client, options } = setup('default', true);
    await createTemporalWorkflowStartAction(options).handler(
      context(start, asService),
    );
    expect(client.start).toHaveBeenCalledWith(expect.anything(), service);
    client.send.mockResolvedValue(undefined);
    await createTemporalWorkflowSignalAction(options).handler(
      context(signal, asService),
    );
    expect(client.send).toHaveBeenCalledWith(
      'signal',
      expect.anything(),
      expect.anything(),
      undefined,
      service,
    );
  });

  it('can still wait without allowServiceWrites', async () => {
    const { client, options } = setup();
    client.describe.mockResolvedValue({ status: 'Completed', runId: 'run-1' });
    const ctx = context({ workflowId: 'release-1', runId: 'run-1' }, asService);
    await createTemporalWorkflowWaitAction(options).handler(ctx);
    expect(client.describe).toHaveBeenCalled();
    expect(ctx.output).toHaveBeenCalledWith('status', 'Completed');
  });

  it('do not matter in a dry run, which sends nothing', async () => {
    const { client, options } = setup();
    await createTemporalWorkflowStartAction(options).handler(
      context(start, { ...asService, isDryRun: true }),
    );
    expect(client.start).not.toHaveBeenCalled();
  });

  it('do not change the user, who is always allowed', async () => {
    const { client, options } = setup('default', false);
    await createTemporalWorkflowStartAction(options).handler(context(start));
    expect(client.start).toHaveBeenCalledWith(expect.anything(), user);
  });
});

describe('signal and update names', () => {
  it('have the length limit of the backend', () => {
    expect(MAX_MESSAGE_NAME_LENGTH).toBe(BACKEND_MAX_MESSAGE_NAME_LENGTH);
  });
});

describe('approval notifications on start', () => {
  const approvalEntity = {
    apiVersion: 'backstage.io/v1alpha1',
    kind: 'TemporalWorkflow',
    metadata: {
      name: 'prod-deploy',
      title: 'Production Deploy',
    },
    spec: {
      type: 'deploy',
      owner: 'group:default/platform',
      workflowType: 'prodDeployWorkflow',
      taskQueue: 'deploy-queue',
      approval: {
        approvers: ['group:default/sre', 'user:default/bob'],
        approve: { kind: 'update', name: 'approve' },
        reject: { kind: 'update', name: 'reject' },
      },
    },
  };

  function setupNotifications(opts?: {
    enabled?: boolean;
    entities?: any[];
    sendImpl?: () => Promise<void>;
  }) {
    const base = setup();
    const send = jest.fn(opts?.sendImpl ?? (async () => undefined));
    const catalog = catalogServiceMock({
      entities: opts?.entities ?? [approvalEntity],
    });
    const options = {
      ...base.options,
      catalog,
      notifications: { send },
      approvalNotificationsEnabled: opts?.enabled ?? true,
    };
    return { ...base, options, send, catalog };
  }

  it('notifies static spec.approval.approvers when enabled', async () => {
    const { options, send } = setupNotifications({ enabled: true });
    const ctx = context({
      entityRef: 'temporalworkflow:default/prod-deploy',
    });
    await createTemporalWorkflowStartAction(options).handler(ctx);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith({
      recipients: {
        type: 'entity',
        entityRef: ['group:default/sre', 'user:default/bob'],
      },
      payload: expect.objectContaining({
        title: 'Approval required: Production Deploy',
        description: expect.stringContaining('user:default/alice'),
        link: '/temporal-approvals',
        topic: 'temporal-approval',
      }),
    });
  });

  it('prefers dynamic input.approvers over static spec.approval.approvers', async () => {
    const { options, send } = setupNotifications({ enabled: true });
    const ctx = context({
      entityRef: 'temporalworkflow:default/prod-deploy',
      approvers: ['user:default/carol', 'group:default/security'],
    });
    await createTemporalWorkflowStartAction(options).handler(ctx);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith({
      recipients: {
        type: 'entity',
        entityRef: ['user:default/carol', 'group:default/security'],
      },
      payload: expect.objectContaining({
        title: 'Approval required: Production Deploy',
        link: '/temporal-approvals',
      }),
    });
  });

  it('does not notify when global config is disabled', async () => {
    const { options, send, catalog } = setupNotifications({ enabled: false });
    const getEntityByRef = jest.spyOn(catalog, 'getEntityByRef');
    await createTemporalWorkflowStartAction(options).handler(
      context({ entityRef: 'temporalworkflow:default/prod-deploy' }),
    );
    expect(send).not.toHaveBeenCalled();
    expect(getEntityByRef).not.toHaveBeenCalled();
  });

  it('does not notify when disabled via step input notifyApprovers: false', async () => {
    const { options, send } = setupNotifications({ enabled: true });
    await createTemporalWorkflowStartAction(options).handler(
      context({
        entityRef: 'temporalworkflow:default/prod-deploy',
        notifyApprovers: false,
      }),
    );
    expect(send).not.toHaveBeenCalled();
  });

  it('does not notify when disabled via spec.approval.notifyApprovers: false', async () => {
    const optedOut = {
      ...approvalEntity,
      spec: {
        ...approvalEntity.spec,
        approval: {
          ...approvalEntity.spec.approval,
          notifyApprovers: false,
        },
      },
    };
    const { options, send } = setupNotifications({
      enabled: true,
      entities: [optedOut],
    });
    await createTemporalWorkflowStartAction(options).handler(
      context({ entityRef: 'temporalworkflow:default/prod-deploy' }),
    );
    expect(send).not.toHaveBeenCalled();
  });

  it('does not notify for entities without spec.approval', async () => {
    const plainEntity = {
      ...approvalEntity,
      spec: {
        type: 'deploy',
        owner: 'group:default/platform',
        workflowType: 'prodDeployWorkflow',
        taskQueue: 'deploy-queue',
      },
    };
    const { options, send } = setupNotifications({
      enabled: true,
      entities: [plainEntity],
    });
    await createTemporalWorkflowStartAction(options).handler(
      context({ entityRef: 'temporalworkflow:default/prod-deploy' }),
    );
    expect(send).not.toHaveBeenCalled();
  });

  it('still starts workflow and logs warning when notifications backend is unavailable', async () => {
    const { options, send } = setupNotifications({
      enabled: true,
      sendImpl: async () => {
        throw new Error('404 Not Found: notifications backend not installed');
      },
    });
    const ctx = context({
      entityRef: 'temporalworkflow:default/prod-deploy',
    });
    const warn = jest.spyOn(ctx.logger, 'warn');
    await expect(
      createTemporalWorkflowStartAction(options).handler(ctx),
    ).resolves.toBeUndefined();
    expect(send).toHaveBeenCalledTimes(1);
    expect(ctx.output).toHaveBeenCalledWith(
      'workflowUrl',
      expect.stringContaining('/temporal/'),
    );
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('Could not send approval notification'),
    );
  });
});
