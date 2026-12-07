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

import {
  createServiceFactory,
  type BackstageCredentials,
} from '@backstage/backend-plugin-api';
import { actionsRegistryServiceRef } from '@backstage/backend-plugin-api/alpha';
import {
  mockCredentials,
  mockServices,
  startTestBackend,
} from '@backstage/backend-test-utils';
import { actionsRegistryServiceMock } from '@backstage/backend-test-utils/alpha';
import { catalogServiceMock } from '@backstage/plugin-catalog-node/testUtils';
import { temporalPlugin } from '@kwkevinchan/backstage-plugin-temporal-backend';
import { temporalAccessServiceFactory } from '@kwkevinchan/backstage-plugin-temporal-backend/alpha';
import {
  TemporalService,
  temporalServiceRef,
} from '@kwkevinchan/backstage-plugin-temporal-node';
import { temporalActionsModule } from './module';

type DenyRule = string | { permission: string; resourceRef: string };

// Built from parts so that the linter's script URL rule does not match the test data.
const SCRIPT_URL = ['java', 'script:alert(1)'].join('');

const user = mockCredentials.user('user:default/alice');

const ordersEntity = {
  apiVersion: 'backstage.io/v1alpha1',
  kind: 'Component',
  metadata: {
    name: 'orders',
    namespace: 'default',
    annotations: {
      'temporal.io/task-queue': 'orders',
      'temporal.io/workflow-type': 'orderWorkflow',
    },
  },
  spec: { type: 'service', owner: 'group:default/team-a' },
};

const orderWorkflowEntity = {
  apiVersion: 'temporal.io/v1alpha1',
  kind: 'TemporalWorkflow',
  metadata: { name: 'order-workflow', namespace: 'default' },
  spec: {
    owner: 'group:default/team-a',
    workflowType: 'orderWorkflow',
    taskQueue: 'orders',
  },
};

const checkoutEntity = {
  apiVersion: 'backstage.io/v1alpha1',
  kind: 'Component',
  metadata: {
    name: 'checkout',
    namespace: 'default',
    annotations: { 'temporal.io/workflow-type': 'deploymentWorkflow' },
  },
  spec: {
    type: 'service',
    owner: 'group:default/team-a',
    dependsOn: ['temporalworkflow:default/order-workflow'],
  },
  relations: [
    { type: 'dependsOn', targetRef: 'temporalworkflow:default/order-workflow' },
  ],
};

const closeEvent = {
  eventId: '2',
  eventType: 'EVENT_TYPE_WORKFLOW_EXECUTION_FAILED',
  workflowExecutionFailedEventAttributes: {
    failure: {
      message: 'Payment failed',
      source: 'TypeScriptSDK',
      stackTrace: 'Error: Payment failed\n    at charge.ts:42',
      applicationFailureInfo: {
        type: 'PaymentError',
        nonRetryable: true,
      },
      cause: {
        message: 'Card declined: 4111-secret',
        stackTrace: 'Error: cause\n    at charge.ts:10',
        applicationFailureInfo: { type: 'CardError' },
      },
    },
  },
};

const failedHistory = [
  {
    eventId: '1',
    eventType: 'EVENT_TYPE_WORKFLOW_EXECUTION_STARTED',
    workflowExecutionStartedEventAttributes: {},
  },
  closeEvent,
];

const b64 = (text: string) => Buffer.from(text).toString('base64');
const jsonPayload = (value: unknown) => ({
  metadata: { encoding: b64('json/plain') },
  data: b64(JSON.stringify(value)),
});

function completedEvent(result: unknown) {
  return {
    eventId: '2',
    eventType: 'EVENT_TYPE_WORKFLOW_EXECUTION_COMPLETED',
    workflowExecutionCompletedEventAttributes: {
      result: { payloads: [jsonPayload(result)] },
    },
  };
}

function isDenied(
  request: { permission: { name: string }; resourceRef?: string },
  deny: DenyRule[],
  includeResourceRef: boolean,
): boolean {
  return deny.some(rule =>
    typeof rule === 'string'
      ? rule === request.permission.name
      : includeResourceRef &&
        rule.permission === request.permission.name &&
        rule.resourceRef === request.resourceRef,
  );
}

describe('temporalActionsModule against the Temporal backend', () => {
  const backends: Array<{ stop(): Promise<void> }> = [];
  afterAll(async () => {
    await Promise.all(backends.map(b => b.stop()));
  });

  async function setup(
    options: {
      deny?: DenyRule[];
      allowServiceWrites?: boolean;
      /** Run status without the `WORKFLOW_EXECUTION_STATUS_` prefix. */
      status?: string;
      /** Plain values of the search attributes of the run. */
      searchAttributes?: Record<string, unknown>;
      /** The close event of the run, by default a failure. */
      closeEvent?: typeof closeEvent | ReturnType<typeof completedEvent>;
      /** Values under `temporal.actions`. */
      actionsConfig?: object;
    } = {},
  ) {
    const deny = options.deny ?? [];
    const close = options.closeEvent ?? closeEvent;
    const history = [failedHistory[0], close];
    const workflowService = {
      describeWorkflowExecution: jest.fn(async (req: any) => ({
        workflowExecutionInfo: {
          execution: {
            workflowId: req.execution.workflowId,
            runId: req.execution.runId ?? 'run-1',
          },
          type: { name: 'orderWorkflow' },
          taskQueue: 'orders',
          status: `WORKFLOW_EXECUTION_STATUS_${options.status ?? 'FAILED'}`,
          startTime: { seconds: '1700000000', nanos: 0 },
          historyLength: '2',
          searchAttributes: {
            indexedFields: Object.fromEntries(
              Object.entries(options.searchAttributes ?? {}).map(([k, v]) => [
                k,
                jsonPayload(v),
              ]),
            ) as Record<string, unknown>,
          },
        },
        pendingActivities: [],
      })),
      getWorkflowExecutionHistoryReverse: jest.fn(async () => ({
        history: { events: [structuredClone(close)] },
      })),
      getWorkflowExecutionHistory: jest.fn(async (req: any) => {
        const filter = req?.historyEventFilterType;
        const onlyClose =
          filter === 2 ||
          filter === 'HISTORY_EVENT_FILTER_TYPE_CLOSE_EVENT' ||
          filter === 'CLOSE_EVENT';
        return {
          history: {
            events: structuredClone(onlyClose ? [close] : history),
          },
          nextPageToken: new Uint8Array(),
        };
      }),
      startWorkflowExecution: jest.fn(async () => ({ runId: 'started-run-1' })),
      signalWorkflowExecution: jest.fn(async () => ({})),
      updateWorkflowExecution: jest.fn(async () => ({
        outcome: { success: { payloads: [] } },
      })),
      listWorkflowExecutions: jest.fn(async () => ({
        executions: [],
        nextPageToken: new Uint8Array(),
      })),
      countWorkflowExecutions: jest.fn(async () => ({ count: '0' })),
    };

    const temporal: TemporalService = {
      getClient: async () => {
        throw new Error('not used');
      },
      getConnection: async () =>
        ({
          workflowService,
          withDeadline: async (
            _at: number | Date,
            fn: () => Promise<unknown>,
          ) => fn(),
        } as any),
      getDefaultNamespace: () => 'default',
      isNamespaceAllowed: ns => ns === 'default',
      getSearchAttributeNames: () => ({}),
      getWebUiUrl: () => undefined,
    };

    const registry = actionsRegistryServiceMock();
    const permissions = mockServices.permissions.mock({
      authorize: jest.fn(async requests =>
        requests.map((r: any) => ({
          result: isDenied(r, deny, true) ? ('DENY' as any) : ('ALLOW' as any),
        })),
      ) as any,
      authorizeConditional: jest.fn(async requests =>
        requests.map((r: any) => ({
          result: isDenied(r, deny, false) ? ('DENY' as any) : ('ALLOW' as any),
        })),
      ) as any,
    });
    const auditor = mockServices.auditor.mock();
    const auditEvent = { success: jest.fn(), fail: jest.fn() };
    auditor.createEvent.mockResolvedValue(auditEvent);

    const backend = await startTestBackend({
      features: [
        temporalPlugin,
        temporalAccessServiceFactory,
        temporalActionsModule,
        createServiceFactory({
          service: actionsRegistryServiceRef,
          deps: {},
          factory: () => registry,
        }),
        catalogServiceMock.factory({
          entities: [ordersEntity, orderWorkflowEntity, checkoutEntity],
        }),
        createServiceFactory({
          service: temporalServiceRef,
          deps: {},
          factory: () => temporal,
        }),
        permissions.factory,
        auditor.factory,
        mockServices.rootConfig.factory({
          data: {
            app: { baseUrl: 'http://backstage' },
            temporal:
              options.allowServiceWrites === undefined &&
              options.actionsConfig === undefined
                ? {}
                : {
                    actions: {
                      ...(options.allowServiceWrites === undefined
                        ? {}
                        : { allowServiceWrites: options.allowServiceWrites }),
                      ...options.actionsConfig,
                    },
                  },
          },
        }),
      ],
    });
    backends.push(backend);

    const invoke = (
      name: string,
      input: object,
      credentials: BackstageCredentials = user,
    ) => registry.invoke({ id: `test:${name}`, input, credentials });

    return { invoke, workflowService, auditor, auditEvent };
  }

  it('gives get-workflow the failure causes without the stack traces', async () => {
    const { invoke } = await setup();
    const { output } = await invoke('get-workflow', {
      workflowId: 'order-1',
      runId: 'run-1',
      namespace: 'default',
      entityRef: 'component:default/orders',
    });
    expect((output as any).failure).toEqual({
      message: 'Payment failed',
      kind: 'ApplicationFailure',
      type: 'PaymentError',
      causes: ['Card declined: 4111-secret'],
    });
    expect(JSON.stringify(output)).not.toContain('charge.ts:42');
    expect(JSON.stringify(output)).not.toContain('charge.ts:10');
  });

  it('enforces the signal permission on the matched dependsOn TemporalWorkflow entity', async () => {
    const { invoke, workflowService } = await setup({
      deny: [
        {
          permission: 'temporal.workflow.signal',
          resourceRef: 'temporalworkflow:default/order-workflow',
        },
      ],
    });

    const { output } = await invoke('get-workflow', {
      workflowId: 'order-1',
      runId: 'run-1',
      namespace: 'default',
      entityRef: 'component:default/checkout',
    });
    expect((output as any).failure).toEqual({
      message: 'Payment failed',
      kind: 'ApplicationFailure',
      type: 'PaymentError',
      causes: ['Card declined: 4111-secret'],
    });

    await expect(
      invoke('signal-workflow', {
        workflowId: 'order-1',
        runId: 'run-1',
        namespace: 'default',
        entityRef: 'component:default/checkout',
        name: 'approve',
      }),
    ).rejects.toThrow(/Do not retry/);
    expect(workflowService.signalWorkflowExecution).not.toHaveBeenCalled();
  });

  it('records an audit failure with target metadata when a write action is refused', async () => {
    const { invoke, workflowService, auditor, auditEvent } = await setup({
      deny: ['temporal.workflow.signal'],
    });

    await expect(
      invoke('signal-workflow', {
        workflowId: 'order-1',
        runId: 'run-1',
        namespace: 'default',
        entityRef: 'component:default/orders',
        name: 'approve',
      }),
    ).rejects.toMatchObject({ name: 'NotAllowedError' });

    expect(auditor.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: 'workflow-signal',
        meta: expect.objectContaining({
          namespace: 'default',
          workflowId: 'order-1',
          runId: 'run-1',
          entityRef: 'component:default/orders',
          name: 'approve',
        }),
      }),
    );
    expect(auditEvent.fail).toHaveBeenCalled();
    expect(workflowService.signalWorkflowExecution).not.toHaveBeenCalled();
  });

  it('refuses start-workflow when temporal.workflow.start is denied and audits the failure', async () => {
    const { invoke, workflowService, auditor, auditEvent } = await setup({
      deny: ['temporal.workflow.start'],
    });

    await expect(
      invoke('start-workflow', {
        entityRef: 'component:default/orders',
        workflowId: 'order-new-1',
      }),
    ).rejects.toMatchObject({
      name: 'NotAllowedError',
      message: expect.stringMatching(
        /refused this for the signed-in user.*Do not retry.*lack the permission/,
      ),
    });

    expect(workflowService.startWorkflowExecution).not.toHaveBeenCalled();
    expect(auditor.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: 'workflow-start',
        meta: expect.objectContaining({
          entityRef: 'component:default/orders',
          workflowId: 'order-new-1',
        }),
      }),
    );
    expect(auditEvent.fail).toHaveBeenCalled();
  });

  it('refuses update-workflow when temporal.workflow.update is denied and audits the failure', async () => {
    const { invoke, workflowService, auditor, auditEvent } = await setup({
      deny: ['temporal.workflow.update'],
    });

    await expect(
      invoke('update-workflow', {
        workflowId: 'order-1',
        runId: 'run-1',
        namespace: 'default',
        entityRef: 'component:default/orders',
        name: 'setPriority',
        args: ['high'],
      }),
    ).rejects.toMatchObject({
      name: 'NotAllowedError',
      message: expect.stringMatching(
        /refused this for the signed-in user.*Do not retry.*lack the permission/,
      ),
    });

    expect(workflowService.updateWorkflowExecution).not.toHaveBeenCalled();
    expect(auditor.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: 'workflow-update',
        meta: expect.objectContaining({
          namespace: 'default',
          workflowId: 'order-1',
          runId: 'run-1',
          entityRef: 'component:default/orders',
          name: 'setPriority',
        }),
      }),
    );
    expect(auditEvent.fail).toHaveBeenCalled();
  });

  it('refuses list-workflows and get-workflow when entity temporal.workflow.read is denied', async () => {
    const { invoke, workflowService } = await setup({
      deny: [
        {
          permission: 'temporal.workflow.read',
          resourceRef: 'component:default/orders',
        },
      ],
    });

    await expect(
      invoke('list-workflows', { entityRef: 'component:default/orders' }),
    ).rejects.toMatchObject({
      name: 'NotAllowedError',
      message: expect.stringMatching(
        /refused this for the signed-in user.*Do not retry.*lack the permission/,
      ),
    });
    expect(workflowService.listWorkflowExecutions).not.toHaveBeenCalled();

    await expect(
      invoke('get-workflow', {
        workflowId: 'order-1',
        runId: 'run-1',
        namespace: 'default',
        entityRef: 'component:default/orders',
      }),
    ).rejects.toMatchObject({
      name: 'NotAllowedError',
      message: expect.stringMatching(
        /refused this for the signed-in user.*Do not retry.*lack the permission/,
      ),
    });
    expect(workflowService.describeWorkflowExecution).not.toHaveBeenCalled();
    expect(workflowService.getWorkflowExecutionHistory).not.toHaveBeenCalled();
    expect(
      workflowService.getWorkflowExecutionHistoryReverse,
    ).not.toHaveBeenCalled();
  });

  it('masks get-workflow and signal-workflow as not found with entityRef hint when temporal.workflow.list is denied without entityRef', async () => {
    const { invoke, workflowService, auditor, auditEvent } = await setup({
      deny: ['temporal.workflow.list'],
    });

    await expect(
      invoke('get-workflow', {
        workflowId: 'order-1',
        runId: 'run-1',
        namespace: 'default',
      }),
    ).rejects.toMatchObject({
      name: 'NotFoundError',
      message: expect.stringMatching(
        /Workflow order-1 was not found.*You gave no entityRef/,
      ),
    });

    await expect(
      invoke('signal-workflow', {
        workflowId: 'order-1',
        runId: 'run-1',
        namespace: 'default',
        name: 'approve',
      }),
    ).rejects.toMatchObject({
      name: 'NotFoundError',
      message: expect.stringMatching(
        /Workflow order-1 was not found.*You gave no entityRef/,
      ),
    });

    expect(workflowService.signalWorkflowExecution).not.toHaveBeenCalled();
    expect(auditor.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: 'workflow-signal',
        meta: expect.objectContaining({
          namespace: 'default',
          workflowId: 'order-1',
          runId: 'run-1',
          name: 'approve',
        }),
      }),
    );
    expect(auditEvent.fail).toHaveBeenCalled();
  });

  it('refuses get-workflow and signal-workflow with entityRef hint before reading Temporal when both list and read are denied without entityRef', async () => {
    const { invoke, workflowService, auditor, auditEvent } = await setup({
      deny: ['temporal.workflow.list', 'temporal.workflow.read'],
    });

    await expect(
      invoke('get-workflow', {
        workflowId: 'order-1',
        runId: 'run-1',
        namespace: 'default',
      }),
    ).rejects.toMatchObject({
      name: 'NotAllowedError',
      message: expect.stringMatching(
        /refused this for the signed-in user.*You gave no entityRef.*do not retry/,
      ),
    });
    expect(workflowService.describeWorkflowExecution).not.toHaveBeenCalled();

    await expect(
      invoke('signal-workflow', {
        workflowId: 'order-1',
        runId: 'run-1',
        namespace: 'default',
        name: 'approve',
      }),
    ).rejects.toMatchObject({
      name: 'NotAllowedError',
      message: expect.stringMatching(
        /refused this for the signed-in user.*You gave no entityRef.*do not retry/,
      ),
    });

    expect(workflowService.describeWorkflowExecution).not.toHaveBeenCalled();
    expect(workflowService.signalWorkflowExecution).not.toHaveBeenCalled();
    expect(auditor.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: 'workflow-signal',
        meta: expect.objectContaining({
          namespace: 'default',
          workflowId: 'order-1',
          runId: 'run-1',
          name: 'approve',
        }),
      }),
    );
    expect(auditEvent.fail).toHaveBeenCalled();
  });

  it('blocks service principals on write actions by default against the Temporal backend, keeps reads working, and allows writes when opted in', async () => {
    const service = mockCredentials.service('external:mcp-bot');

    const restricted = await setup();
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
        {
          workflowId: 'order-1',
          runId: 'run-1',
          namespace: 'default',
          entityRef: 'component:default/orders',
        },
        service,
      ),
    ).resolves.toMatchObject({ output: { workflowId: 'order-1' } });

    for (const [name, input] of [
      ['start-workflow', { entityRef: 'component:default/orders' }],
      [
        'signal-workflow',
        {
          workflowId: 'order-1',
          runId: 'run-1',
          namespace: 'default',
          entityRef: 'component:default/orders',
          name: 'approve',
        },
      ],
      [
        'update-workflow',
        {
          workflowId: 'order-1',
          runId: 'run-1',
          namespace: 'default',
          entityRef: 'component:default/orders',
          name: 'setPriority',
        },
      ],
    ] as const) {
      await expect(
        restricted.invoke(name, { ...input }, service),
      ).rejects.toMatchObject({
        name: 'NotAllowedError',
        message: expect.stringMatching(/temporal.actions.allowServiceWrites/),
      });
    }
    expect(
      restricted.workflowService.startWorkflowExecution,
    ).not.toHaveBeenCalled();
    expect(
      restricted.workflowService.signalWorkflowExecution,
    ).not.toHaveBeenCalled();
    expect(
      restricted.workflowService.updateWorkflowExecution,
    ).not.toHaveBeenCalled();
    expect(restricted.auditor.createEvent).not.toHaveBeenCalled();

    const optedIn = await setup({ allowServiceWrites: true });
    optedIn.workflowService.describeWorkflowExecution.mockImplementation(
      async (req: any) => ({
        workflowExecutionInfo: {
          execution: {
            workflowId: req.execution.workflowId,
            runId: req.execution.runId ?? 'run-1',
          },
          type: { name: 'orderWorkflow' },
          taskQueue: 'orders',
          status: 'WORKFLOW_EXECUTION_STATUS_RUNNING',
          startTime: { seconds: '1700000000', nanos: 0 },
          historyLength: '2',
          searchAttributes: { indexedFields: {} },
        },
        pendingActivities: [],
      }),
    );
    await expect(
      optedIn.invoke(
        'start-workflow',
        { entityRef: 'component:default/orders' },
        service,
      ),
    ).resolves.toMatchObject({ output: { runId: 'started-run-1' } });
    await expect(
      optedIn.invoke(
        'signal-workflow',
        {
          workflowId: 'order-1',
          runId: 'run-1',
          namespace: 'default',
          entityRef: 'component:default/orders',
          name: 'approve',
        },
        service,
      ),
    ).resolves.toMatchObject({ output: { runId: 'run-1' } });
    await expect(
      optedIn.invoke(
        'update-workflow',
        {
          workflowId: 'order-1',
          runId: 'run-1',
          namespace: 'default',
          entityRef: 'component:default/orders',
          name: 'setPriority',
        },
        service,
      ),
    ).resolves.toMatchObject({ output: { runId: 'run-1' } });
    expect(
      optedIn.workflowService.startWorkflowExecution,
    ).toHaveBeenCalledTimes(1);
    expect(
      optedIn.workflowService.signalWorkflowExecution,
    ).toHaveBeenCalledTimes(1);
    expect(
      optedIn.workflowService.updateWorkflowExecution,
    ).toHaveBeenCalledTimes(1);
  });

  describe('approval signal and result summary', () => {
    const input = {
      workflowId: 'order-1',
      runId: 'run-1',
      namespace: 'default',
      entityRef: 'component:default/orders',
    };
    const report = {
      report: { summary: 'Root cause: disk full' },
      artifacts: [
        { name: 'Report', url: 'https://reports.example.com/1' },
        { name: 'Bad', url: SCRIPT_URL },
      ],
      secretField: 'must-not-appear',
    };

    it('gives a running run that waits for approval inputRequired and awaited', async () => {
      const { invoke } = await setup({
        status: 'RUNNING',
        searchAttributes: {
          ApprovalPending: true,
          ApprovalGroups: ['group:default/sre'],
        },
      });
      const { output } = await invoke('get-workflow', input);
      expect(output).toMatchObject({
        status: 'Running',
        inputRequired: true,
        awaited: 'group:default/sre',
      });
      expect(output).not.toHaveProperty('summary');
    });

    it('does not keep the approval signal after the run has closed', async () => {
      const { invoke } = await setup({
        status: 'COMPLETED',
        closeEvent: completedEvent({ summary: 'ok' }),
        searchAttributes: {
          ApprovalPending: true,
          ApprovalGroups: ['group:default/sre'],
        },
      });
      const { output } = await invoke('get-workflow', input);
      expect(output).toMatchObject({ status: 'Completed' });
      expect(output).not.toHaveProperty('inputRequired');
      expect(output).not.toHaveProperty('awaited');
    });

    it('reads no result by default, so a completed run has no summary', async () => {
      const { invoke } = await setup({
        status: 'COMPLETED',
        closeEvent: completedEvent(report),
      });
      const { output } = await invoke('get-workflow', input);
      expect(output).not.toHaveProperty('summary');
      expect(output).not.toHaveProperty('artifacts');
      expect(JSON.stringify(output)).not.toContain('must-not-appear');
    });

    it('returns only the bounded summary and safe artifacts for an allowed workflow type', async () => {
      const { invoke } = await setup({
        status: 'COMPLETED',
        closeEvent: completedEvent(report),
        actionsConfig: {
          resultSummary: { workflowTypes: ['orderWorkflow'] },
        },
      });
      const { output } = await invoke('get-workflow', input);
      expect(output).toMatchObject({
        status: 'Completed',
        summary: 'Root cause: disk full',
        artifacts: [
          { name: 'Report', url: 'https://reports.example.com/1' },
          { name: 'Bad' },
        ],
      });
      expect(JSON.stringify(output)).not.toContain('must-not-appear');
      expect(JSON.stringify(output)).not.toContain(SCRIPT_URL);
    });

    it('does not return a summary for a workflow type that is not allowed', async () => {
      const { invoke } = await setup({
        status: 'COMPLETED',
        closeEvent: completedEvent(report),
        actionsConfig: {
          resultSummary: { workflowTypes: ['otherWorkflow'] },
        },
      });
      const { output } = await invoke('get-workflow', input);
      expect(output).not.toHaveProperty('summary');
      expect(output).not.toHaveProperty('artifacts');
    });

    it('answers without a summary when the result is not of the agreed shape', async () => {
      const { invoke } = await setup({
        status: 'COMPLETED',
        closeEvent: completedEvent({ orderId: 'o-1', total: 12 }),
        actionsConfig: {
          resultSummary: { workflowTypes: ['orderWorkflow'] },
        },
      });
      const { output } = await invoke('get-workflow', input);
      expect(output).toMatchObject({ status: 'Completed' });
      expect(output).not.toHaveProperty('summary');
      expect(output).not.toHaveProperty('artifacts');
    });
  });
});
