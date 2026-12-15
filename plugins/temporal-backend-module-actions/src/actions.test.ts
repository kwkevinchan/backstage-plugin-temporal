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

import type { BackstageCredentials } from '@backstage/backend-plugin-api';
import { mockCredentials, mockServices } from '@backstage/backend-test-utils';
import { actionsRegistryServiceMock } from '@backstage/backend-test-utils/alpha';
import { ResponseError } from '@backstage/errors';
import { catalogServiceMock } from '@backstage/plugin-catalog-node/testUtils';
import { type TemporalPluginClient } from '@kwkevinchan/backstage-plugin-temporal-node';
import {
  FAILED,
  MAX_MESSAGE_NAME_LENGTH,
  RUNNING,
  registerTemporalActions,
  STEP_KINDS,
  type TemporalActionsOptions,
} from './actions';
// The sets of the backend are not public, so the test reads them from its source.
// eslint-disable-next-line @backstage/no-relative-monorepo-imports
import { STEP_KINDS as BACKEND_STEP_KINDS } from '../../temporal-backend/src/services/graph';
// eslint-disable-next-line @backstage/no-relative-monorepo-imports
import {
  FAILED_STATUSES,
  OPEN_STATUSES,
} from '@kwkevinchan/backstage-plugin-temporal-common/alpha';
// eslint-disable-next-line @backstage/no-relative-monorepo-imports
import { MAX_MESSAGE_NAME_LENGTH as BACKEND_MAX_MESSAGE_NAME_LENGTH } from '@kwkevinchan/backstage-plugin-temporal-common/alpha';

/** What the client throws when the Temporal backend serves no operations. */
const CONTROL_DISABLED_MESSAGE =
  'The Temporal backend plugin does not serve the operations that change workflows: temporal.control.enabled is false';

const user = mockCredentials.user('user:default/alice');

const summary = (over: object = {}) => ({
  namespace: 'default',
  workflowId: 'order-1',
  runId: 'run-1',
  workflowType: 'orderWorkflow',
  status: 'Running',
  startTime: '2026-01-01T00:00:00Z',
  initiator: 'user:default/alice',
  ...over,
});

function setup(
  entities: any[] = [],
  clientOverrides: Record<string, jest.Mock> = {},
  options: Partial<TemporalActionsOptions> = {},
) {
  const client = {
    listEntityWorkflows: jest.fn(),
    latestRunId: jest.fn().mockResolvedValue('run-1'),
    describe: jest.fn(),
    graph: jest.fn(),
    result: jest.fn(),
    start: jest.fn(),
    send: jest.fn(),
    ...clientOverrides,
  };
  const registry = actionsRegistryServiceMock();
  registerTemporalActions(registry, {
    client: client as unknown as TemporalPluginClient,
    auth: mockServices.auth(),
    catalog: catalogServiceMock({ entities }),
    appBaseUrl: 'http://backstage/',
    defaultNamespace: 'default',
    ...options,
  });
  const invoke = (
    name: string,
    input: object,
    credentials: BackstageCredentials = user,
  ) => registry.invoke({ id: `test:${name}`, input, credentials });
  return { client, registry, invoke };
}

function responseError(status: number, message: string) {
  return ResponseError.fromResponse(
    new Response(
      JSON.stringify({
        error: { name: 'Error', message },
        response: { statusCode: status },
      }),
      { status, headers: { 'content-type': 'application/json' } },
    ),
  );
}

describe('attributes of the actions', () => {
  // A chat decides from these whether to ask the user first. The module does
  // not know what a started workflow, a signal or an update does, so the
  // actions that change workflows are destructive.
  it.each([
    [
      'list-workflows',
      { readOnly: true, destructive: false, idempotent: true },
    ],
    ['get-workflow', { readOnly: true, destructive: false, idempotent: true }],
    [
      'start-workflow',
      { readOnly: false, destructive: true, idempotent: false },
    ],
    [
      'signal-workflow',
      { readOnly: false, destructive: true, idempotent: false },
    ],
    [
      'update-workflow',
      { readOnly: false, destructive: true, idempotent: false },
    ],
  ])('%s', async (name, attributes) => {
    const { registry } = setup();
    const { actions } = await registry.list();
    expect(actions.find(a => a.id === `test:${name}`)?.attributes).toEqual(
      attributes,
    );
  });

  it('registers exactly the five actions, with a description and an input schema', async () => {
    const { registry } = setup();
    const { actions } = await registry.list();
    expect(actions.map(a => a.name)).toEqual([
      'list-workflows',
      'get-workflow',
      'start-workflow',
      'signal-workflow',
      'update-workflow',
    ]);
    for (const action of actions) {
      expect(action.description.length).toBeGreaterThan(80);
      const properties = (action.schema.input as any).properties;
      for (const [key, value] of Object.entries<any>(properties)) {
        expect([key, typeof value.description]).toEqual([key, 'string']);
      }
    }
  });
});

describe('list-workflows', () => {
  it('lists the runs of the entity as the user', async () => {
    const { client, invoke } = setup();
    client.listEntityWorkflows.mockResolvedValue({
      namespace: 'default',
      items: [summary(), summary({ workflowId: 'order-2', runId: 'run-2' })],
      nextPageToken: 'next',
    });
    const { output } = await invoke('list-workflows', {
      entityRef: 'component:default/orders',
      status: 'Running',
      limit: 2,
    });
    expect(client.listEntityWorkflows).toHaveBeenCalledWith(
      'component:default/orders',
      { status: 'Running', pageSize: 2 },
      user,
    );
    expect(output).toEqual({
      items: [
        expect.objectContaining({
          workflowId: 'order-1',
          runId: 'run-1',
          namespace: 'default',
          status: 'Running',
          workflowUrl:
            'http://backstage/temporal/namespaces/default/workflows/order-1/runs/run-1',
        }),
        expect.objectContaining({ workflowId: 'order-2' }),
      ],
      hasMore: true,
    });
  });

  it('asks for 10 runs by default and says there are no more', async () => {
    const { client, invoke } = setup();
    client.listEntityWorkflows.mockResolvedValue({
      namespace: 'default',
      items: [summary()],
    });
    const { output } = await invoke('list-workflows', {
      entityRef: 'component:default/orders',
    });
    expect(client.listEntityWorkflows).toHaveBeenCalledWith(
      'component:default/orders',
      { status: undefined, pageSize: 10 },
      user,
    );
    expect((output as any).hasMore).toBe(false);
  });

  it('refuses a missing entityRef, an unknown status and a limit that is too high', async () => {
    const { client, invoke } = setup();
    await expect(invoke('list-workflows', {})).rejects.toThrow(/Invalid input/);
    await expect(
      invoke('list-workflows', { entityRef: 'a:b/c', status: 'Sleeping' }),
    ).rejects.toThrow(/Invalid input/);
    await expect(
      invoke('list-workflows', { entityRef: 'a:b/c', limit: 500 }),
    ).rejects.toThrow(/Invalid input/);
    expect(client.listEntityWorkflows).not.toHaveBeenCalled();
  });

  it('says clearly when the backend refuses the user', async () => {
    const { client, invoke } = setup();
    client.listEntityWorkflows.mockRejectedValue(
      await responseError(403, 'Access denied for temporal.workflow.read'),
    );
    await expect(
      invoke('list-workflows', { entityRef: 'component:default/orders' }),
    ).rejects.toThrow(
      /refused this for the signed-in user: Access denied for temporal\.workflow\.read.*lack the permission/,
    );
  });
});

describe('get-workflow', () => {
  const graph = (over: object = {}) => ({
    status: 'Running',
    nodes: [
      { id: 'a', kind: 'workflowStarted', name: 'start', status: 'Completed' },
      { id: 'b', kind: 'activity', name: 'charge', status: 'Completed' },
      { id: 'c', kind: 'activity', name: 'ship', status: 'Running' },
      { id: 'd', kind: 'timer', name: 'wait-1', status: 'Waiting' },
      { id: 'e', kind: 'activity', name: 'notify', status: 'Failed' },
      { id: 'f', kind: 'workflowTask', name: 'task', status: 'Running' },
    ],
    edges: [],
    completedSteps: 1,
    totalSteps: 4,
    truncated: false,
    current: 'Waiting for ship',
    ...over,
  });

  it('summarizes the run and its steps', async () => {
    const { client, invoke } = setup();
    client.describe.mockResolvedValue({
      ...summary(),
      taskQueue: 'orders',
      pendingActivities: [],
    });
    client.graph.mockResolvedValue(graph());
    const { output } = await invoke('get-workflow', {
      workflowId: 'order-1',
      runId: 'run-1',
    });
    expect(client.describe).toHaveBeenCalledWith(
      { namespace: 'default', workflowId: 'order-1', runId: 'run-1' },
      undefined,
      user,
    );
    expect(output).toEqual({
      namespace: 'default',
      workflowId: 'order-1',
      runId: 'run-1',
      workflowType: 'orderWorkflow',
      taskQueue: 'orders',
      status: 'Running',
      startTime: '2026-01-01T00:00:00Z',
      initiator: 'user:default/alice',
      workflowUrl:
        'http://backstage/temporal/namespaces/default/workflows/order-1/runs/run-1',
      steps: {
        completed: 1,
        running: 2,
        failed: 1,
        seen: 4,
        truncated: false,
        currentSteps: ['ship', 'wait-1'],
        current: 'Waiting for ship',
      },
    });
  });

  it('finds the latest run and the namespace of the entity when they are left out', async () => {
    const { client, invoke } = setup([
      {
        apiVersion: 'backstage.io/v1alpha1',
        kind: 'Component',
        metadata: {
          name: 'orders',
          annotations: {
            'temporal.io/workflow-type': 'orderWorkflow',
            'temporal.io/task-queue': 'orders',
            'temporal.io/namespace': 'team-a',
          },
        },
        spec: {},
      },
    ]);
    client.describe.mockResolvedValue({ ...summary(), pendingActivities: [] });
    client.graph.mockResolvedValue(graph({ nodes: [] }));
    await invoke('get-workflow', {
      workflowId: 'order-1',
      entityRef: 'component:default/orders',
    });
    const base = { namespace: 'team-a', workflowId: 'order-1' };
    expect(client.latestRunId).toHaveBeenCalledWith(
      base,
      'component:default/orders',
      user,
    );
    expect(client.describe).toHaveBeenCalledWith(
      { ...base, runId: 'run-1' },
      'component:default/orders',
      user,
    );
  });

  it('reports the failure with its causes, as the backend gives them', async () => {
    const { client, invoke } = setup();
    client.describe.mockResolvedValue({
      ...summary({ status: 'Failed', closeTime: '2026-01-01T00:01:00Z' }),
      pendingActivities: [],
      failure: {
        message: 'Workflow failed',
        kind: 'ActivityFailure',
        stackTrace: 'at secret.ts:1',
        cause: { message: 'card declined', type: 'PaymentError' },
      },
    });
    client.graph.mockResolvedValue(graph({ nodes: [], status: 'Failed' }));
    const { output } = await invoke('get-workflow', {
      workflowId: 'order-1',
      runId: 'run-1',
    });
    expect((output as any).failure).toEqual({
      message: 'Workflow failed',
      kind: 'ActivityFailure',
      causes: ['card declined'],
    });
  });

  it('says so when no run is found', async () => {
    const { client, invoke } = setup();
    client.latestRunId.mockResolvedValue(undefined);
    await expect(
      invoke('get-workflow', { workflowId: 'missing' }),
    ).rejects.toThrow(
      /No run of workflow missing was found in namespace default/,
    );
  });

  it('refuses an input without workflowId', async () => {
    const { invoke } = setup();
    await expect(invoke('get-workflow', {})).rejects.toThrow(/Invalid input/);
  });

  it('says clearly when the backend refuses the user', async () => {
    const { client, invoke } = setup();
    client.describe.mockRejectedValue(await responseError(403, 'Denied'));
    client.graph.mockResolvedValue(graph());
    await expect(
      invoke('get-workflow', { workflowId: 'order-1', runId: 'run-1' }),
    ).rejects.toThrow(/refused this for the signed-in user: Denied/);
  });

  describe('approval signal and result summary', () => {
    const detail = (over: object = {}) => ({
      ...summary(),
      taskQueue: 'orders',
      pendingActivities: [],
      ...over,
    });
    const resultOf = (value: unknown) => ({
      status: 'Completed',
      result: { encoding: 'json/plain', value },
    });
    const get = (invoke: any) =>
      invoke('get-workflow', { workflowId: 'order-1', runId: 'run-1' });
    const allowed = { resultSummaryWorkflowTypes: ['orderWorkflow'] };

    it('adds inputRequired and awaited while a running run waits for approval', async () => {
      const { client, invoke } = setup();
      client.describe.mockResolvedValue(
        detail({
          searchAttributes: {
            ApprovalPending: true,
            ApprovalGroups: ['group:default/sre'],
          },
        }),
      );
      client.graph.mockResolvedValue(graph());
      const { output } = await get(invoke);
      expect(output).toMatchObject({
        status: 'Running',
        inputRequired: true,
        awaited: 'group:default/sre',
      });
      expect(client.result).not.toHaveBeenCalled();
    });

    it('adds reauthRequired while a running run waits to sign in again', async () => {
      const { client, invoke } = setup();
      client.graph.mockResolvedValue(graph());
      client.describe.mockResolvedValue(
        detail({ searchAttributes: { ReauthPending: true } }),
      );
      const { output } = await get(invoke);
      expect(output).toMatchObject({ status: 'Running', reauthRequired: true });
      expect(output).not.toHaveProperty('inputRequired');

      for (const over of [
        { searchAttributes: { ReauthPending: false } },
        { searchAttributes: {} },
        { status: 'Completed', searchAttributes: { ReauthPending: true } },
      ]) {
        client.describe.mockResolvedValue(detail(over));
        const { output: other } = await get(invoke);
        expect(other).not.toHaveProperty('reauthRequired');
      }
    });

    it('leaves both out when the run does not wait, or has closed', async () => {
      const { client, invoke } = setup();
      client.graph.mockResolvedValue(graph());
      for (const over of [
        { searchAttributes: { ApprovalPending: false } },
        { searchAttributes: {} },
        {},
        {
          status: 'Completed',
          searchAttributes: { ApprovalPending: true, ApprovalGroups: ['x'] },
        },
        {
          status: 'Failed',
          searchAttributes: { ApprovalPending: true, ApprovalGroups: ['x'] },
        },
      ]) {
        client.describe.mockResolvedValue(detail(over));
        const { output } = await get(invoke);
        expect(output).not.toHaveProperty('inputRequired');
        expect(output).not.toHaveProperty('awaited');
      }
    });

    it('does not read the result unless the workflow type is allowed', async () => {
      for (const options of [
        {},
        { resultSummaryWorkflowTypes: [] },
        { resultSummaryWorkflowTypes: ['otherWorkflow'] },
      ]) {
        const { client, invoke } = setup([], {}, options);
        client.describe.mockResolvedValue(detail({ status: 'Completed' }));
        client.graph.mockResolvedValue(graph());
        client.result.mockResolvedValue(resultOf({ summary: 'secret' }));
        const { output } = await get(invoke);
        expect(client.result).not.toHaveBeenCalled();
        expect(output).not.toHaveProperty('summary');
        expect(output).not.toHaveProperty('artifacts');
      }
    });

    it('reads the result of a completed allowed run as the caller and returns the bounded fields', async () => {
      const { client, invoke } = setup([], {}, allowed);
      client.describe.mockResolvedValue(detail({ status: 'Completed' }));
      client.graph.mockResolvedValue(graph());
      client.result.mockResolvedValue(
        resultOf({
          summary: 'Done: 3 findings',
          artifacts: [{ name: 'Report', url: 'https://example.com/r' }],
          token: 'must-not-appear',
        }),
      );
      const { output } = await invoke('get-workflow', {
        workflowId: 'order-1',
        runId: 'run-1',
        namespace: 'default',
        entityRef: 'component:default/orders',
      });
      expect(client.result).toHaveBeenCalledWith(
        { namespace: 'default', workflowId: 'order-1', runId: 'run-1' },
        'component:default/orders',
        user,
      );
      expect(output).toMatchObject({
        summary: 'Done: 3 findings',
        artifacts: [{ name: 'Report', url: 'https://example.com/r' }],
      });
      expect(JSON.stringify(output)).not.toContain('must-not-appear');
    });

    it('does not read the result of a run that has not completed', async () => {
      const { client, invoke } = setup([], {}, allowed);
      client.graph.mockResolvedValue(graph());
      for (const status of ['Running', 'Failed', 'Canceled', 'TimedOut']) {
        client.describe.mockResolvedValue(detail({ status }));
        await get(invoke);
      }
      expect(client.result).not.toHaveBeenCalled();
    });

    it('still answers when the result cannot be read or has another shape', async () => {
      const { client, invoke } = setup([], {}, allowed);
      client.describe.mockResolvedValue(detail({ status: 'Completed' }));
      client.graph.mockResolvedValue(graph());
      for (const failure of [
        responseError(403, 'Denied'),
        responseError(500, 'boom'),
        new Error('network'),
      ]) {
        client.result.mockRejectedValueOnce(await failure);
        const { output } = await get(invoke);
        expect(output).toMatchObject({ status: 'Completed' });
        expect(output).not.toHaveProperty('summary');
      }
      for (const value of [resultOf('plain text'), undefined, null]) {
        client.result.mockResolvedValueOnce(value);
        const { output } = await get(invoke);
        expect(output).toMatchObject({ status: 'Completed' });
        expect(output).not.toHaveProperty('summary');
        expect(output).not.toHaveProperty('artifacts');
      }
    });
  });
});

describe('start-workflow', () => {
  it('starts the workflow of an entity as the user', async () => {
    const { client, invoke } = setup();
    client.start.mockResolvedValue({
      namespace: 'default',
      workflowId: 'release-1',
      runId: 'run-9',
    });
    const { output } = await invoke('start-workflow', {
      entityRef: 'temporalworkflow:default/release',
      workflowId: 'release-1',
      args: { service: 'orders' },
    });
    expect(client.start).toHaveBeenCalledWith(
      {
        entityRef: 'temporalworkflow:default/release',
        workflowType: undefined,
        taskQueue: undefined,
        namespace: undefined,
        workflowId: 'release-1',
        args: [{ service: 'orders' }],
      },
      user,
    );
    expect(output).toEqual({
      namespace: 'default',
      workflowId: 'release-1',
      runId: 'run-9',
      workflowUrl:
        'http://backstage/temporal/namespaces/default/workflows/release-1/runs/run-9',
    });
  });

  it('starts a workflow type with its task queue and namespace', async () => {
    const { client, invoke } = setup();
    client.start.mockResolvedValue({
      namespace: 'team-a',
      workflowId: 'orderWorkflow-1',
      runId: 'r',
    });
    await invoke('start-workflow', {
      workflowType: 'orderWorkflow',
      taskQueue: 'orders',
      namespace: 'team-a',
      args: [1, 2],
    });
    expect(client.start).toHaveBeenCalledWith(
      expect.objectContaining({
        workflowType: 'orderWorkflow',
        taskQueue: 'orders',
        namespace: 'team-a',
        args: [1, 2],
      }),
      user,
    );
  });

  it('needs an entity, or a workflow type and a task queue', async () => {
    const { client, invoke } = setup();
    await expect(
      invoke('start-workflow', { workflowType: 'orderWorkflow' }),
    ).rejects.toThrow(/Give entityRef, or workflowType and taskQueue/);
    expect(client.start).not.toHaveBeenCalled();
  });

  it('says when the Temporal backend does not serve the operations', async () => {
    const { client, invoke } = setup();
    client.start.mockRejectedValue(new Error(CONTROL_DISABLED_MESSAGE));
    await expect(
      invoke('start-workflow', { entityRef: 'temporalworkflow:default/r' }),
    ).rejects.toThrow(/temporal\.control\.enabled is false/);
  });

  it('says clearly when the backend refuses the user', async () => {
    const { client, invoke } = setup();
    client.start.mockRejectedValue(
      await responseError(403, 'Missing temporal.workflow.start'),
    );
    await expect(
      invoke('start-workflow', { entityRef: 'temporalworkflow:default/r' }),
    ).rejects.toThrow(/refused this.*Missing temporal\.workflow\.start/);
  });

  it('forwards workflowIdReusePolicy to client.start and rejects invalid values', async () => {
    const { client, invoke } = setup();
    client.start.mockResolvedValue({
      namespace: 'default',
      workflowId: 'grant-1',
      runId: 'run-1',
    });

    await invoke('start-workflow', {
      entityRef: 'temporalworkflow:default/release',
      workflowId: 'grant-1',
      workflowIdReusePolicy: 'REJECT_DUPLICATE',
      args: { taskId: 't-1' },
    });

    expect(client.start).toHaveBeenCalledWith(
      expect.objectContaining({
        workflowId: 'grant-1',
        workflowIdReusePolicy: 'REJECT_DUPLICATE',
        args: [{ taskId: 't-1' }],
      }),
      expect.anything(),
    );

    await expect(
      invoke('start-workflow', {
        entityRef: 'temporalworkflow:default/release',
        workflowId: 'grant-2',
        workflowIdReusePolicy: 'INVALID_POLICY',
      }),
    ).rejects.toThrow();
  });

  it('applies defaultWorkflowIdReusePolicy when input omits it and lets input override', async () => {
    const { client, invoke } = setup(
      [],
      {},
      { defaultWorkflowIdReusePolicy: 'REJECT_DUPLICATE' },
    );
    client.start.mockResolvedValue({
      namespace: 'default',
      workflowId: 'wf-default',
      runId: 'run-1',
    });

    await invoke('start-workflow', {
      workflowType: 'orderWorkflow',
      taskQueue: 'orders',
      workflowId: 'wf-default',
    });
    expect(client.start).toHaveBeenLastCalledWith(
      expect.objectContaining({
        workflowId: 'wf-default',
        workflowIdReusePolicy: 'REJECT_DUPLICATE',
      }),
      expect.anything(),
    );

    await invoke('start-workflow', {
      workflowType: 'orderWorkflow',
      taskQueue: 'orders',
      workflowId: 'wf-override',
      workflowIdReusePolicy: 'ALLOW_DUPLICATE_FAILED_ONLY',
    });
    expect(client.start).toHaveBeenLastCalledWith(
      expect.objectContaining({
        workflowId: 'wf-override',
        workflowIdReusePolicy: 'ALLOW_DUPLICATE_FAILED_ONLY',
      }),
      expect.anything(),
    );
  });

  it('documents structured JSON args and forbids stringified JSON in schema', async () => {
    const { registry } = setup();
    const { actions } = await registry.list();
    const startAction = actions.find(a => a.name === 'start-workflow');
    const argsProp = (
      startAction?.schema?.input as {
        properties?: Record<string, { description?: string }>;
      }
    )?.properties?.args;
    expect(argsProp?.description).toMatch(/JSON object.*JSON array/i);
    expect(argsProp?.description).toMatch(/do NOT serialize.*JSON string/i);
  });
});

describe('signal-workflow', () => {
  const input = { workflowId: 'order-1', runId: 'run-1', name: 'approve' };

  it('sends the signal to the run as the user', async () => {
    const { client, invoke } = setup();
    client.send.mockResolvedValue({});
    const { output } = await invoke('signal-workflow', {
      ...input,
      args: { by: 'alice' },
    });
    expect(client.send).toHaveBeenCalledWith(
      'signal',
      { namespace: 'default', workflowId: 'order-1', runId: 'run-1' },
      { name: 'approve', args: [{ by: 'alice' }] },
      undefined,
      user,
    );
    expect(output).toEqual({ runId: 'run-1' });
  });

  it('looks up the latest run when none is given', async () => {
    const { client, invoke } = setup();
    client.send.mockResolvedValue({});
    const { output } = await invoke('signal-workflow', {
      workflowId: 'order-1',
      name: 'approve',
    });
    expect(output).toEqual({ runId: 'run-1' });
    expect(client.send.mock.calls[0][1].runId).toBe('run-1');
  });

  it('follows a run that continued as new when it chose the run itself', async () => {
    const { client, invoke } = setup();
    client.send
      .mockRejectedValueOnce(
        await ResponseError.fromResponse(
          new Response(
            JSON.stringify({
              error: {
                name: 'ConflictError',
                message: 'continued as new',
                continuedAsNewRunId: 'run-2',
              },
              response: { statusCode: 409 },
            }),
            { status: 409, headers: { 'content-type': 'application/json' } },
          ),
        ),
      )
      .mockResolvedValueOnce({});
    const { output } = await invoke('signal-workflow', {
      workflowId: 'order-1',
      name: 'approve',
    });
    expect(output).toEqual({ runId: 'run-2' });
  });

  it('returns the reason when the backend does not allow the signal', async () => {
    const { client, invoke } = setup();
    client.send.mockRejectedValue(
      await responseError(400, 'The signal "shutdown" is not allowed'),
    );
    await expect(
      invoke('signal-workflow', { ...input, name: 'shutdown' }),
    ).rejects.toThrow(/not allowed/);
  });

  it('says when the Temporal backend does not serve the operations', async () => {
    const { client, invoke } = setup();
    client.send.mockRejectedValue(new Error(CONTROL_DISABLED_MESSAGE));
    await expect(invoke('signal-workflow', input)).rejects.toThrow(
      /temporal\.control\.enabled is false/,
    );
  });

  it('says clearly when the backend refuses the user', async () => {
    const { client, invoke } = setup();
    client.send.mockRejectedValue(
      await responseError(403, 'Missing temporal.workflow.signal'),
    );
    await expect(invoke('signal-workflow', input)).rejects.toThrow(
      /refused this.*Missing temporal\.workflow\.signal/,
    );
  });

  it('needs a name', async () => {
    const { invoke } = setup();
    await expect(
      invoke('signal-workflow', { workflowId: 'order-1' }),
    ).rejects.toThrow(/Invalid input/);
  });
});

describe('update-workflow', () => {
  const input = { workflowId: 'order-1', runId: 'run-1', name: 'setPriority' };

  it('sends the update and returns its result', async () => {
    const { client, invoke } = setup();
    client.send.mockResolvedValue({ result: { priority: 'high' } });
    const { output } = await invoke('update-workflow', {
      ...input,
      args: ['high'],
    });
    expect(client.send).toHaveBeenCalledWith(
      'update',
      { namespace: 'default', workflowId: 'order-1', runId: 'run-1' },
      { name: 'setPriority', args: ['high'] },
      undefined,
      user,
    );
    expect(output).toEqual({ runId: 'run-1', result: { priority: 'high' } });
  });

  it('says when the Temporal backend does not serve the operations', async () => {
    const { client, invoke } = setup();
    client.send.mockRejectedValue(new Error(CONTROL_DISABLED_MESSAGE));
    await expect(invoke('update-workflow', input)).rejects.toThrow(
      /temporal\.control\.enabled is false/,
    );
  });

  it('says clearly when the backend refuses the user', async () => {
    const { client, invoke } = setup();
    client.send.mockRejectedValue(
      await responseError(403, 'Missing temporal.workflow.update'),
    );
    await expect(invoke('update-workflow', input)).rejects.toThrow(
      /refused this.*Missing temporal\.workflow\.update/,
    );
  });
});

describe('message names', () => {
  it('have the length limit of the backend', () => {
    expect(MAX_MESSAGE_NAME_LENGTH).toBe(BACKEND_MAX_MESSAGE_NAME_LENGTH);
  });
});

describe('step summary', () => {
  it('uses the same step kinds, open statuses and failed statuses as the backend', () => {
    expect([...STEP_KINDS].sort()).toEqual([...BACKEND_STEP_KINDS].sort());
    expect([...RUNNING].sort()).toEqual([...OPEN_STATUSES].sort());
    expect([...FAILED].sort()).toEqual([...FAILED_STATUSES].sort());
  });

  it('counts a terminated step as failed', async () => {
    const { client, invoke } = setup();
    client.describe.mockResolvedValue({ ...summary(), pendingActivities: [] });
    client.graph.mockResolvedValue({
      status: 'Terminated',
      nodes: [
        { id: 'a', kind: 'childWorkflow', name: 'child', status: 'Terminated' },
      ],
      edges: [],
      completedSteps: 0,
      totalSteps: 1,
      truncated: false,
    });
    const { output } = await invoke('get-workflow', {
      workflowId: 'order-1',
      runId: 'run-1',
    });
    expect((output as any).steps).toEqual(
      expect.objectContaining({ running: 0, failed: 1 }),
    );
  });

  it('counts the step kinds that the backend counts, and not markers', async () => {
    const { client, invoke } = setup();
    client.describe.mockResolvedValue({ ...summary(), pendingActivities: [] });
    client.graph.mockResolvedValue({
      status: 'Running',
      nodes: [
        { id: 'a', kind: 'signalSent', name: 'notify-peer', status: 'Running' },
        { id: 'b', kind: 'signalSent', name: 'bad-signal', status: 'Failed' },
        { id: 'c', kind: 'marker', name: 'local-activity', status: 'Running' },
        { id: 'd', kind: 'marker', name: 'local-failed', status: 'Failed' },
        { id: 'e', kind: 'update', name: 'setPriority', status: 'Running' },
      ],
      edges: [],
      completedSteps: 0,
      totalSteps: 3,
      truncated: false,
    });
    const { output } = await invoke('get-workflow', {
      workflowId: 'order-1',
      runId: 'run-1',
    });
    expect((output as any).steps).toEqual(
      expect.objectContaining({
        running: 2,
        failed: 1,
        currentSteps: ['notify-peer', 'setPriority'],
      }),
    );
  });
});

describe('errors of the plugin', () => {
  it('gives the entityRef hint when no run is found and no entityRef was given', async () => {
    const { client, invoke } = setup();
    client.latestRunId.mockResolvedValue(undefined);
    await expect(
      invoke('get-workflow', { workflowId: 'missing' }),
    ).rejects.toThrow(
      /No run of workflow missing was found.*You gave no entityRef: call again once with the entityRef/,
    );
    await expect(
      invoke('signal-workflow', { workflowId: 'missing', name: 'approve' }),
    ).rejects.toThrow(/You gave no entityRef/);
    await expect(
      invoke('get-workflow', {
        workflowId: 'missing',
        namespace: 'default',
        entityRef: 'component:default/orders',
      }),
    ).rejects.toThrow(/^(?!.*You gave no entityRef).*No run of workflow/);
  });

  it('gives no entityRef hint for a start that is refused or not found', async () => {
    const { client, invoke } = setup();
    client.start.mockRejectedValue(await responseError(403, 'Denied'));
    await expect(
      invoke('start-workflow', {
        workflowType: 'orderWorkflow',
        taskQueue: 'orders',
      }),
    ).rejects.toThrow(/^(?!.*entityRef).*Do not retry/);
    client.start.mockRejectedValue(await responseError(404, 'No entity'));
    await expect(
      invoke('start-workflow', {
        workflowType: 'orderWorkflow',
        taskQueue: 'orders',
      }),
    ).rejects.toMatchObject({ message: 'No entity' });
  });

  it('does not send a signal again to another run when the run was given', async () => {
    const { client, invoke } = setup();
    client.send.mockRejectedValue(
      await ResponseError.fromResponse(
        new Response(
          JSON.stringify({
            error: {
              name: 'ConflictError',
              message: 'continued as new',
              continuedAsNewRunId: 'run-2',
            },
            response: { statusCode: 409 },
          }),
          { status: 409, headers: { 'content-type': 'application/json' } },
        ),
      ),
    );
    await expect(
      invoke('signal-workflow', {
        workflowId: 'order-1',
        runId: 'run-1',
        name: 'approve',
      }),
    ).rejects.toMatchObject({ name: 'ConflictError' });
    expect(client.send).toHaveBeenCalledTimes(1);
  });

  it('maps 404 to NotFoundError and 409 to ConflictError, with the message of the plugin', async () => {
    const { client, invoke } = setup();
    client.describe.mockRejectedValue(await responseError(404, 'No such run'));
    client.graph.mockResolvedValue({});
    await expect(
      invoke('get-workflow', {
        workflowId: 'w',
        runId: 'r',
        namespace: 'default',
        entityRef: 'component:default/orders',
      }),
    ).rejects.toMatchObject({ name: 'NotFoundError', message: 'No such run' });
    client.send.mockRejectedValue(
      await responseError(409, 'The workflow is not running'),
    );
    await expect(
      invoke('update-workflow', {
        workflowId: 'w',
        runId: 'r',
        name: 'setPriority',
      }),
    ).rejects.toMatchObject({
      name: 'ConflictError',
      message: 'The workflow is not running',
    });
  });

  it('answers a server error with a fixed text and not the message of the backend', async () => {
    const { client, invoke } = setup();
    client.describe.mockRejectedValue(
      await responseError(502, 'connect ECONNREFUSED 10.1.2.3:7233'),
    );
    client.graph.mockResolvedValue({});
    const error = await invoke('get-workflow', {
      workflowId: 'w',
      runId: 'r',
      namespace: 'default',
    }).catch(e => e);
    expect(error.message).toMatch(/answered 502/);
    expect(error.message).not.toMatch(/ECONNREFUSED|10\.1\.2\.3/);
    // Other statuses keep the message.
    client.describe.mockRejectedValue(await responseError(429, 'Slow down'));
    await expect(
      invoke('get-workflow', {
        workflowId: 'w',
        runId: 'r',
        namespace: 'default',
      }),
    ).rejects.toThrow(/answered 429: Slow down/);
  });

  it('tells the caller to give the entityRef that it listed the workflow with', async () => {
    const { client, invoke } = setup();
    client.describe.mockRejectedValue(await responseError(404, 'Not found'));
    client.graph.mockResolvedValue({});
    await expect(
      invoke('get-workflow', { workflowId: 'w', runId: 'r' }),
    ).rejects.toThrow(/gave no entityRef: call again once with the entityRef/);
    client.describe.mockRejectedValue(await responseError(403, 'Denied'));
    await expect(
      invoke('get-workflow', { workflowId: 'w', runId: 'r' }),
    ).rejects.toThrow(
      /gave no entityRef: call again once with the entityRef.*do not retry/,
    );
    await expect(
      invoke('get-workflow', {
        workflowId: 'w',
        runId: 'r',
        namespace: 'default',
        entityRef: 'component:default/orders',
      }),
    ).rejects.toThrow(/^(?!.*gave no entityRef).*Do not retry/);
  });

  it('rejects service principals on write actions by default, keeps read actions open, and allows writes when allowServiceWrites is true', async () => {
    const service = mockCredentials.service('plugin:mcp-actions');
    const restricted = setup([], {
      listEntityWorkflows: jest.fn().mockResolvedValue({ items: [] }),
      describe: jest.fn().mockResolvedValue({
        ...summary(),
        searchAttributes: {},
      }),
      graph: jest.fn().mockResolvedValue({
        status: 'Running',
        nodes: [],
        edges: [],
        completedSteps: 0,
        totalSteps: 0,
        truncated: false,
      }),
    });

    // Read actions still work for service principals by default.
    await expect(
      restricted.invoke(
        'list-workflows',
        { entityRef: 'component:default/orders' },
        service,
      ),
    ).resolves.toMatchObject({ output: { items: [], hasMore: false } });
    await expect(
      restricted.invoke(
        'get-workflow',
        { workflowId: 'order-1', runId: 'run-1', namespace: 'default' },
        service,
      ),
    ).resolves.toMatchObject({ output: { workflowId: 'order-1' } });

    // All three write actions fail closed before touching Temporal or catalog.
    for (const [name, input] of [
      ['start-workflow', { workflowType: 'wf', taskQueue: 'q' }],
      ['signal-workflow', { workflowId: 'w', name: 'approve' }],
      ['update-workflow', { workflowId: 'w', name: 'setPriority' }],
    ] as const) {
      await expect(
        restricted.invoke(name, { ...input }, service),
      ).rejects.toMatchObject({
        name: 'NotAllowedError',
        message: expect.stringMatching(
          /Non-user principals cannot call .* by default.*signed-in user token.*temporal.actions.allowServiceWrites/,
        ),
      });
    }
    expect(restricted.client.latestRunId).not.toHaveBeenCalled();
    expect(restricted.client.start).not.toHaveBeenCalled();
    expect(restricted.client.send).not.toHaveBeenCalled();

    // User principals are unchanged when allowServiceWrites is false.
    restricted.client.start.mockResolvedValue({
      namespace: 'default',
      workflowId: 'wf-1',
      runId: 'r-1',
    });
    await expect(
      restricted.invoke('start-workflow', {
        workflowType: 'wf',
        taskQueue: 'q',
      }),
    ).resolves.toMatchObject({ output: { runId: 'r-1' } });

    // Opt-in enables service writes.
    const optedIn = setup(
      [],
      {
        start: jest.fn().mockResolvedValue({
          namespace: 'default',
          workflowId: 'wf-2',
          runId: 'r-2',
        }),
        send: jest.fn().mockResolvedValue({ result: { ok: true } }),
      },
      { allowServiceWrites: true },
    );
    await expect(
      optedIn.invoke(
        'start-workflow',
        { workflowType: 'wf', taskQueue: 'q' },
        service,
      ),
    ).resolves.toMatchObject({ output: { runId: 'r-2' } });
    await expect(
      optedIn.invoke(
        'signal-workflow',
        { workflowId: 'wf-2', runId: 'r-2', name: 'approve' },
        service,
      ),
    ).resolves.toMatchObject({ output: { runId: 'r-2' } });
    await expect(
      optedIn.invoke(
        'update-workflow',
        { workflowId: 'wf-2', runId: 'r-2', name: 'setPriority' },
        service,
      ),
    ).resolves.toMatchObject({
      output: { runId: 'r-2', result: { ok: true } },
    });
  });

  it('rejects a non-user non-service principal on write actions unless allowServiceWrites is set', async () => {
    const anonymous = mockCredentials.none();
    const restricted = setup([], {
      start: jest.fn().mockResolvedValue({
        namespace: 'default',
        workflowId: 'wf-1',
        runId: 'r-1',
      }),
      listEntityWorkflows: jest.fn().mockResolvedValue({ items: [] }),
    });
    await expect(
      restricted.invoke(
        'list-workflows',
        { entityRef: 'component:default/orders' },
        anonymous,
      ),
    ).resolves.toMatchObject({ output: { items: [], hasMore: false } });
    await expect(
      restricted.invoke(
        'start-workflow',
        { workflowType: 'wf', taskQueue: 'q' },
        anonymous,
      ),
    ).rejects.toMatchObject({
      name: 'NotAllowedError',
      message: expect.stringMatching(
        /Non-user principals cannot call .* by default.*temporal.actions.allowServiceWrites/,
      ),
    });
    expect(restricted.client.start).not.toHaveBeenCalled();

    const optedIn = setup(
      [],
      {
        start: jest.fn().mockResolvedValue({
          namespace: 'default',
          workflowId: 'wf-3',
          runId: 'r-3',
        }),
      },
      { allowServiceWrites: true },
    );
    await expect(
      optedIn.invoke(
        'start-workflow',
        { workflowType: 'wf', taskQueue: 'q' },
        anonymous,
      ),
    ).resolves.toMatchObject({ output: { runId: 'r-3' } });
  });
});
