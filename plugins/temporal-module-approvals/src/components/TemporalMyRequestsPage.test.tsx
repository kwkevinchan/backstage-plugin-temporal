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

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import {
  alertApiRef,
  configApiRef,
  identityApiRef,
  type AlertApi,
  type IdentityApi,
} from '@backstage/core-plugin-api';
import {
  catalogApiRef,
  type CatalogApi,
} from '@backstage/plugin-catalog-react';
import {
  scaffolderApiRef,
  type ScaffolderApi,
} from '@backstage/plugin-scaffolder-react';
import { mockApis, TestApiProvider } from '@backstage/test-utils';
import {
  TEMPORAL_WORKFLOW_API_VERSION,
  TEMPORAL_WORKFLOW_KIND,
  type WorkflowSummary,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import {
  temporalApiRef,
  type TemporalApi,
} from '@kwkevinchan/backstage-plugin-temporal-react';
import { buildApprovalEntityIndex } from './approvalModel';
import {
  extractTaskWorkflowRef,
  formatElapsedDuration,
  mergeMyRequests,
  parseTemporalWorkflowUrl,
  resolveRowStage,
  type ScaffolderTaskWithOutput,
  workflowRunKey,
} from './myRequestsModel';
import { TemporalMyRequestsPage } from './TemporalMyRequestsPage';
import { render } from '../__testUtils__/render';

function makeTask(
  overrides: Partial<ScaffolderTaskWithOutput> & { id: string },
): ScaffolderTaskWithOutput {
  return {
    id: overrides.id,
    status: overrides.status ?? 'completed',
    createdAt: overrides.createdAt ?? '2026-06-01T10:00:00.000Z',
    lastHeartbeatAt: overrides.lastHeartbeatAt,
    spec: overrides.spec ?? {
      apiVersion: 'scaffolder.backstage.io/v1beta3',
      parameters: {},
      steps: [],
      output: {},
      templateInfo: {
        entityRef: 'template:default/create-service',
        entity: {
          metadata: {
            name: 'create-service',
            title: 'Create Service',
          },
        },
      },
    },
    output: overrides.output,
  };
}

describe('myRequestsModel', () => {
  it('parses relative and absolute Temporal workflow URLs', () => {
    expect(
      parseTemporalWorkflowUrl(
        'https://backstage.example.com/temporal/namespaces/prod/workflows/deploy-123/runs/run-456',
      ),
    ).toEqual({
      namespace: 'prod',
      workflowId: 'deploy-123',
      runId: 'run-456',
    });

    expect(
      parseTemporalWorkflowUrl(
        '/temporal/namespaces/default/workflows/order%2F42',
      ),
    ).toEqual({
      namespace: 'default',
      workflowId: 'order/42',
    });

    expect(parseTemporalWorkflowUrl('/create/tasks/abc')).toBeUndefined();
    expect(parseTemporalWorkflowUrl(undefined)).toBeUndefined();
  });

  it('only links a task output that is on the Temporal page', () => {
    const run = '/namespaces/default/workflows/w1/runs/r1';
    const urlOf = (temporalWorkflowUrl: string) =>
      extractTaskWorkflowRef(
        makeTask({ id: 'task-1', output: { temporalWorkflowUrl } }),
        { basename: '/backstage' },
      )?.workflowUrl;

    expect(urlOf(`http://localhost/backstage/temporal${run}`)).toBe(
      `/temporal${run}`,
    );
    for (const bad of [
      `//evil.example.com${run}`,
      `/\\evil.example.com${run}`,
      `https://evil.example.com/temporal${run}`,
      `/settings${run}`,
    ]) {
      expect([bad, urlOf(bad)]).toEqual([bad, undefined]);
    }
  });

  it('extracts workflow reference from output.temporalWorkflowUrl or temporal:workflow:start step', () => {
    const taskWithOutput = makeTask({
      id: 'task-1',
      output: {
        temporalWorkflowUrl:
          '/temporal/namespaces/default/workflows/deploy-task-1-start/runs/run-1',
      },
    });
    expect(extractTaskWorkflowRef(taskWithOutput)).toEqual({
      namespace: 'default',
      workflowId: 'deploy-task-1-start',
      runId: 'run-1',
      workflowUrl:
        '/temporal/namespaces/default/workflows/deploy-task-1-start/runs/run-1',
      isTemporalStartTask: true,
    });

    const taskWithStep = makeTask({
      id: 'task-2',
      spec: {
        apiVersion: 'scaffolder.backstage.io/v1beta3',
        parameters: {},
        output: {
          temporalWorkflowUrl: '${{ steps.start.output.workflowUrl }}',
        },
        steps: [
          {
            id: 'start',
            name: 'Start Temporal workflow',
            action: 'temporal:workflow:start',
            input: {
              entityRef: 'temporalworkflow:default/deploy-prod',
            },
          },
        ],
      },
    });
    expect(extractTaskWorkflowRef(taskWithStep)).toEqual({
      namespace: undefined,
      workflowId: 'deploy-prod-task-2-start',
      stepId: 'start',
      isTemporalStartTask: true,
    });
  });

  it('deduplicates TemporalTemplate Scaffolder tasks against matching Temporal runs and links to workflow detail', () => {
    const workflows: WorkflowSummary[] = [
      {
        namespace: 'default',
        workflowId: 'deploy-prod-task-1-start',
        runId: 'run-1',
        workflowType: 'deployWorkflow',
        status: 'Running',
        startTime: '2026-06-01T10:05:00.000Z',
        initiator: 'user:default/alice',
      },
      {
        namespace: 'default',
        workflowId: 'manual-wf-2',
        runId: 'run-2',
        workflowType: 'nightlyBackup',
        status: 'Completed',
        startTime: '2026-06-01T09:00:00.000Z',
        closeTime: '2026-06-01T09:15:00.000Z',
        initiator: 'user:default/alice',
      },
    ];

    const tasks: ScaffolderTaskWithOutput[] = [
      makeTask({
        id: 'task-1',
        status: 'completed',
        createdAt: '2026-06-01T10:04:55.000Z',
        output: {
          temporalWorkflowUrl:
            'https://backstage.example.com/temporal/namespaces/default/workflows/deploy-prod-task-1-start/runs/run-1',
        },
        spec: {
          apiVersion: 'scaffolder.backstage.io/v1beta3',
          parameters: {},
          output: {},
          steps: [
            {
              id: 'start',
              name: 'Start Temporal workflow',
              action: 'temporal:workflow:start',
              input: { entityRef: 'temporalworkflow:default/deploy-prod' },
            },
          ],
          templateInfo: {
            entityRef: 'template:default/deploy-prod',
            entity: {
              metadata: {
                name: 'deploy-prod',
                title: 'Deploy Production',
              },
            },
          },
        },
      }),
      makeTask({
        id: 'task-plain',
        status: 'processing',
        createdAt: '2026-06-01T10:10:00.000Z',
      }),
    ];

    const pendingKeys = new Set([workflowRunKey(workflows[0])]);
    const rows = mergeMyRequests({
      workflows,
      tasks,
      pendingApprovalRunKeys: pendingKeys,
      entityIndex: buildApprovalEntityIndex([]),
    });

    // 2 Temporal workflows + 1 non-Temporal Scaffolder task = 3 rows (task-1 deduplicated!)
    expect(rows).toHaveLength(3);
    expect(rows.map(r => r.id)).toEqual([
      'scaffolder:task-plain',
      'temporal:default:deploy-prod-task-1-start:run-1',
      'temporal:default:manual-wf-2:run-2',
    ]);

    const mergedRow = rows[1];
    expect(mergedRow.title).toBe('Deploy Production');
    expect(mergedRow.href).toBe(
      '/temporal/namespaces/default/workflows/deploy-prod-task-1-start/runs/run-1',
    );
    expect(mergedRow.stage).toBe('Awaiting approval');
    expect(mergedRow.isAwaitingApproval).toBe(true);

    const scaffolderRow = rows[0];
    expect(scaffolderRow.href).toBe('/create/tasks/task-plain');
    expect(scaffolderRow.status).toBe('Running');
    expect(scaffolderRow.stage).toBe('Running task');
  });

  it('resolves live stage text and elapsed duration', () => {
    const runningRow = mergeMyRequests({
      workflows: [
        {
          namespace: 'default',
          workflowId: 'wf-1',
          runId: 'r-1',
          workflowType: 'deploy',
          status: 'Running',
          startTime: '2026-06-01T10:00:00.000Z',
        },
      ],
      tasks: [],
      pendingApprovalRunKeys: new Set(),
      entityIndex: new Map(),
    })[0];

    expect(
      resolveRowStage(runningRow, {
        status: 'Running',
        completedSteps: 2,
        totalSteps: 3,
        current: 'Running DeployToCluster',
        truncated: false,
      }),
    ).toBe('Running DeployToCluster');

    expect(
      formatElapsedDuration(
        '2026-06-01T10:00:00.000Z',
        '2026-06-01T10:15:00.000Z',
      ),
    ).toBe('15m');
    expect(
      formatElapsedDuration(
        '2026-06-01T10:00:00.000Z',
        undefined,
        Date.parse('2026-06-01T12:30:00.000Z'),
      ),
    ).toBe('2h 30m');
  });
});

describe('TemporalMyRequestsPage', () => {
  function setup(options?: { includeScaffolder?: boolean }) {
    const includeScaffolder = options?.includeScaffolder ?? true;
    const now = new Date(Date.now() - 10 * 60 * 1000).toISOString();

    const aliceWorkflow: WorkflowSummary = {
      namespace: 'default',
      workflowId: 'deploy-app-task-wf-start',
      runId: 'run-alice-1',
      workflowType: 'deployWorkflow',
      status: 'Running',
      startTime: now,
      initiator: 'user:default/alice',
    };

    const aliceRunningNoApproval: WorkflowSummary = {
      namespace: 'default',
      workflowId: 'sync-db-1',
      runId: 'run-alice-2',
      workflowType: 'syncDatabase',
      status: 'Running',
      startTime: now,
      initiator: 'user:default/alice',
    };

    const bobWorkflow: WorkflowSummary = {
      namespace: 'default',
      workflowId: 'bob-approval-wf',
      runId: 'run-bob-1',
      workflowType: 'deployWorkflow',
      status: 'Running',
      startTime: now,
      initiator: 'user:default/bob',
      approvers: ['group:default/platform-approvers'],
    };

    const temporalApi: Partial<TemporalApi> = {
      listWorkflows: jest.fn().mockImplementation(async req => {
        if (req?.searchAttribute === 'ApprovalPending') {
          return {
            namespace: 'default',
            items: [aliceWorkflow, bobWorkflow],
          };
        }
        return {
          namespace: 'default',
          items: [aliceWorkflow, aliceRunningNoApproval, bobWorkflow],
        };
      }),
      getWorkflowProgress: jest.fn().mockResolvedValue({
        status: 'Running',
        completedSteps: 1,
        totalSteps: 2,
        current: 'Running SyncReplica',
        truncated: false,
      }),
      getWorkflow: jest.fn().mockResolvedValue({
        ...bobWorkflow,
        pendingActivities: [],
      }),
      getWorkflowHistory: jest.fn().mockResolvedValue({ events: [] }),
    };

    const scaffolderApi: Partial<ScaffolderApi> = {
      listTasks: jest.fn().mockResolvedValue({
        tasks: [
          makeTask({
            id: 'task-wf',
            status: 'completed',
            createdAt: now,
            spec: {
              apiVersion: 'scaffolder.backstage.io/v1beta3',
              parameters: {},
              output: {
                temporalWorkflowUrl: '${{ steps.start.output.workflowUrl }}',
              },
              steps: [
                {
                  id: 'start',
                  name: 'Start Temporal workflow',
                  action: 'temporal:workflow:start',
                  input: { entityRef: 'temporalworkflow:default/deploy-app' },
                },
              ],
              templateInfo: {
                entityRef: 'template:default/deploy-app',
                entity: {
                  metadata: { name: 'deploy-app', title: 'Deploy App' },
                },
              },
            },
          }),
          makeTask({
            id: 'task-scaffold-only',
            status: 'processing',
            createdAt: now,
            spec: {
              apiVersion: 'scaffolder.backstage.io/v1beta3',
              parameters: {},
              output: {},
              steps: [{ id: 'fetch', name: 'Fetch', action: 'fetch:template' }],
              templateInfo: {
                entityRef: 'template:default/new-service',
                entity: {
                  metadata: { name: 'new-service', title: 'New Service' },
                },
              },
            },
          }),
        ],
      }),
    };

    const catalogApi: Partial<CatalogApi> = {
      getEntities: jest.fn().mockResolvedValue({
        items: [
          {
            apiVersion: TEMPORAL_WORKFLOW_API_VERSION,
            kind: TEMPORAL_WORKFLOW_KIND,
            metadata: {
              name: 'deploy-app',
              namespace: 'default',
              title: 'Deploy App',
            },
            spec: {
              owner: 'group:default/platform',
              workflowType: 'deployWorkflow',
              approval: {
                approvers: ['group:default/platform-approvers'],
                approve: { kind: 'signal', name: 'approve' },
                reject: { kind: 'signal', name: 'reject' },
              },
            },
          },
        ],
      }),
    };

    const identityApi: Partial<IdentityApi> = {
      getBackstageIdentity: jest.fn().mockResolvedValue({
        type: 'user',
        userEntityRef: 'user:default/alice',
        ownershipEntityRefs: [
          'user:default/alice',
          'group:default/platform-approvers',
        ],
      }),
    };

    const alertApi: Partial<AlertApi> = { post: jest.fn() };
    const configApi = mockApis.config({
      data: { temporal: { connection: { defaultNamespace: 'default' } } },
    });

    const apis: Array<[any, any]> = [
      [temporalApiRef, temporalApi],
      [catalogApiRef, catalogApi],
      [identityApiRef, identityApi],
      [configApiRef, configApi],
      [alertApiRef, alertApi],
    ];
    if (includeScaffolder) {
      apis.push([scaffolderApiRef, scaffolderApi]);
    }

    render(
      <MemoryRouter>
        <TestApiProvider apis={apis}>
          <TemporalMyRequestsPage />
        </TestApiProvider>
      </MemoryRouter>,
    );

    return { temporalApi, scaffolderApi };
  }

  it('merges user Scaffolder tasks and Temporal runs, deduplicates TemporalTemplate tasks, and shows live stage', async () => {
    const { temporalApi } = setup();

    // Wait for My Requests (3): deploy-app (merged), sync-db-1, task-scaffold-only
    await waitFor(() => {
      expect(screen.getByText('My Requests (3)')).toBeInTheDocument();
    });

    // Deduplicated TemporalTemplate row links to Temporal workflow detail page
    const mergedRow = screen.getByTestId(
      'request-row-temporal:default:deploy-app-task-wf-start:run-alice-1',
    );
    expect(within(mergedRow).getByText('Deploy App')).toHaveAttribute(
      'href',
      '/temporal/namespaces/default/workflows/deploy-app-task-wf-start/runs/run-alice-1',
    );
    expect(mergedRow).toHaveTextContent('Stage: Awaiting approval');

    // Separate Scaffolder task for task-wf should NOT appear
    expect(
      screen.queryByTestId('request-row-scaffolder:task-wf'),
    ).not.toBeInTheDocument();

    // Non-Temporal Scaffolder task links to /create/tasks/task-scaffold-only
    const scaffolderRow = screen.getByTestId(
      'request-row-scaffolder:task-scaffold-only',
    );
    expect(within(scaffolderRow).getByText('New Service')).toHaveAttribute(
      'href',
      '/create/tasks/task-scaffold-only',
    );

    // Running non-approval workflow queries getWorkflowProgress and renders live step
    const syncRow = screen.getByTestId(
      'request-row-temporal:default:sync-db-1:run-alice-2',
    );
    await waitFor(() => {
      expect(syncRow).toHaveTextContent('Stage: Running SyncReplica');
    });
    expect(temporalApi.getWorkflowProgress).toHaveBeenCalledWith({
      namespace: 'default',
      workflowId: 'sync-db-1',
      runId: 'run-alice-2',
    });

    // Bob's workflow is NOT in Alice's My Requests list
    expect(
      screen.queryByTestId(
        'request-row-temporal:default:bob-approval-wf:run-bob-1',
      ),
    ).not.toBeInTheDocument();
  });

  it('shows Awaiting my approval tab with pending count and opens ApprovalDrawer', async () => {
    const user = userEvent.setup();
    setup();

    // Both aliceWorkflow and bobWorkflow match group:default/platform-approvers
    await waitFor(() => {
      expect(screen.getByText('Awaiting my approval (2)')).toBeInTheDocument();
    });

    await user.click(screen.getByText('Awaiting my approval (2)'));

    const bobRow = await screen.findByTestId('my-approval-row-bob-approval-wf');
    await user.click(within(bobRow).getByRole('button', { name: 'Review' }));

    await waitFor(() => {
      expect(screen.getByText('bob-approval-wf')).toBeInTheDocument();
    });
  });

  it('renders cleanly when scaffolderApiRef is not registered', async () => {
    setup({ includeScaffolder: false });

    await waitFor(() => {
      expect(screen.getByText('My Requests (2)')).toBeInTheDocument();
    });
    expect(
      screen.getByTestId(
        'request-row-temporal:default:deploy-app-task-wf-start:run-alice-1',
      ),
    ).toBeInTheDocument();
  });
});
