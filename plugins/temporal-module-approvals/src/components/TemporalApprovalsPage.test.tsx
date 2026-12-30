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

import { screen, waitFor } from '@testing-library/react';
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
import { mockApis, TestApiProvider } from '@backstage/test-utils';
import {
  TEMPORAL_WORKFLOW_API_VERSION,
  TEMPORAL_WORKFLOW_KIND,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import {
  temporalApiRef,
  temporalCodecApiRef,
  type TemporalApi,
  type TemporalCodecApi,
} from '@kwkevinchan/backstage-plugin-temporal-react';
import {
  buildApprovalEntityIndex,
  buildDecisionArgs,
  isAwaitingMyApproval,
  listApprovalCandidates,
  matchApprovalItemsByAttribute,
  resolveItemApprovers,
} from './approvalModel';
import { TemporalApprovalsPage } from './TemporalApprovalsPage';
import { TemporalPendingApprovalsCard } from './TemporalPendingApprovalsCard';
import { render } from '../__testUtils__/render';

function b64(text: string): string {
  return Buffer.from(text, 'utf8').toString('base64');
}

describe('approvalModel unit rules', () => {
  it('takes the entity the run records, else the only one of its type and task queue', () => {
    const entityOf = (
      name: string,
      approve: string,
      taskQueue: string | undefined = 'releases',
    ) => ({
      apiVersion: TEMPORAL_WORKFLOW_API_VERSION,
      kind: TEMPORAL_WORKFLOW_KIND,
      metadata: { name, namespace: 'default' },
      spec: {
        owner: 'group:default/team-a',
        workflowType: 'release',
        ...(taskQueue ? { taskQueue } : {}),
        approval: { approve: { kind: 'signal', name: approve } },
      },
    });
    const run = {
      namespace: 'default',
      workflowId: 'r-1',
      runId: 'run-1',
      workflowType: 'release',
      taskQueue: 'releases',
      status: 'Running' as const,
    };
    const match = (entities: any[], entityRef?: string) =>
      matchApprovalItemsByAttribute(
        [
          {
            searchAttribute: 'ApprovalPending',
            workflows: [{ ...run, entityRef }],
          },
        ],
        buildApprovalEntityIndex(entities),
      )[0];

    const two = [entityOf('a-release', 'other'), entityOf('release', 'decide')];
    expect(
      match(two, 'temporalworkflow:default/release').approval?.approve.name,
    ).toBe('decide');
    // Two at the same level and none recorded: no decision is offered.
    expect(match(two)).toMatchObject({ ambiguous: true });
    expect(match(two).approval).toBeUndefined();
    expect(match(two, 'component:default/releases').ambiguous).toBe(true);
    // The task queue of the run wins over an entity without one.
    expect(
      match([entityOf('a-release', 'other', ''), entityOf('release', 'decide')])
        .approval?.approve.name,
    ).toBe('decide');
    expect(
      match([entityOf('release', 'decide', 'elsewhere')]).approval,
    ).toBeUndefined();
  });

  it('isolates same workflowType across namespaces and matches explicit approvers without falling back to spec.owner', () => {
    const entities = [
      {
        apiVersion: TEMPORAL_WORKFLOW_API_VERSION,
        kind: TEMPORAL_WORKFLOW_KIND,
        metadata: { name: 'wf-default', namespace: 'default' },
        spec: {
          owner: 'group:platform',
          workflowType: 'deployWorkflow',
          approval: {
            approvers: ['group:platform-approvers'],
            approve: { kind: 'signal', name: 'approveDefault' },
            reject: { kind: 'signal', name: 'rejectDefault' },
          },
        },
      },
      {
        apiVersion: TEMPORAL_WORKFLOW_API_VERSION,
        kind: TEMPORAL_WORKFLOW_KIND,
        metadata: { name: 'wf-prod', namespace: 'default' },
        spec: {
          owner: 'group:default/sre',
          namespace: 'prod',
          workflowType: 'deployWorkflow',
          approval: {
            searchAttribute: 'ProdApprovalPending',
            approve: { kind: 'update', name: 'approveProd' },
            reject: { kind: 'update', name: 'rejectProd' },
          },
        },
      },
    ];

    const index = buildApprovalEntityIndex(entities, 'default');
    const matched = matchApprovalItemsByAttribute(
      [
        {
          searchAttribute: 'ApprovalPending',
          workflows: [
            {
              namespace: 'default',
              workflowId: 'w-def',
              runId: 'r-def',
              workflowType: 'deployWorkflow',
              status: 'Running',
            },
            {
              namespace: 'staging',
              workflowId: 'w-stg',
              runId: 'r-stg',
              workflowType: 'deployWorkflow',
              status: 'Running',
            },
          ],
        },
        {
          searchAttribute: 'ProdApprovalPending',
          workflows: [
            {
              namespace: 'prod',
              workflowId: 'w-prod',
              runId: 'r-prod',
              workflowType: 'deployWorkflow',
              status: 'Running',
              approvers: ['group:default/sec-reviewers'],
            },
          ],
        },
      ],
      index,
    );

    expect(matched).toHaveLength(3);
    expect(matched[0].approval?.approve.name).toBe('approveDefault');
    // Unmatched namespace 'staging' gets NO fallback approval spec
    expect(matched[1].entityInfo).toBeUndefined();
    expect(matched[1].approval).toBeUndefined();
    expect(matched[2].approval?.approve.name).toBe('approveProd');
    // Static `spec.approval.approvers` normalizes `group:platform-approvers` -> `group:default/platform-approvers`
    expect(resolveItemApprovers(matched[0])).toEqual([
      'group:platform-approvers',
    ]);
    expect(
      isAwaitingMyApproval(matched[0], ['group:default/platform-approvers']),
    ).toBe(true);
    // `spec.owner` (`group:default/platform`) is NEVER treated as an approver
    expect(isAwaitingMyApproval(matched[0], ['group:default/platform'])).toBe(
      false,
    );
    // Per-run `workflow.approvers` takes precedence and matches `Awaiting my approval`
    expect(resolveItemApprovers(matched[2])).toEqual([
      'group:default/sec-reviewers',
    ]);
    expect(
      isAwaitingMyApproval(matched[2], ['group:default/sec-reviewers']),
    ).toBe(true);
    expect(isAwaitingMyApproval(matched[2], ['group:default/sre'])).toBe(false);
  });

  it('enforces form -> action.args -> userField precedence so identity and decision fields cannot be forged', () => {
    const args = buildDecisionArgs({
      action: { kind: 'update', name: 'decide', args: { approved: true } },
      formArgs: [
        {
          comment: 'Looks good',
          approved: false,
          decidedBy: 'user:default/attacker',
        },
      ],
      messageSpec: { name: 'decide', userField: 'decidedBy' },
      userEntityRef: 'user:default/real-approver',
    });

    expect(args).toEqual([
      {
        comment: 'Looks good',
        approved: true,
        decidedBy: 'user:default/real-approver',
      },
    ]);
  });
  it('keeps listings that succeed, drops runs listed under another attribute, and lists each run once', async () => {
    const entities = [
      {
        apiVersion: TEMPORAL_WORKFLOW_API_VERSION,
        kind: TEMPORAL_WORKFLOW_KIND,
        metadata: { name: 'deploy', namespace: 'default' },
        spec: {
          owner: 'group:platform',
          workflowType: 'deployApproval',
          taskQueue: 'q',
          approval: {
            searchAttribute: 'DeployApprovalPending',
            approve: { kind: 'signal', name: 'approve' },
            reject: { kind: 'signal', name: 'reject' },
          },
        },
      },
    ];
    const index = buildApprovalEntityIndex(entities as any, 'default');
    const run = {
      namespace: 'default',
      workflowId: 'deploy-1',
      runId: 'run-d1',
      workflowType: 'deployApproval',
      status: 'Running' as const,
    };
    const { listings, failures } = await listApprovalCandidates(
      ['ApprovalPending', 'DeployApprovalPending', 'Unregistered'],
      async attr => {
        if (attr === 'Unregistered') {
          throw new Error('unknown search attribute');
        }
        return { items: [run, run] };
      },
    );
    expect(failures).toEqual([
      {
        searchAttribute: 'Unregistered',
        error: new Error('unknown search attribute'),
      },
    ]);
    const matched = matchApprovalItemsByAttribute(listings, index);
    expect(matched.map(m => m.workflow.runId)).toEqual(['run-d1']);

    await expect(
      listApprovalCandidates(['A', 'B'], async () => {
        throw new Error('down');
      }),
    ).rejects.toThrow('down');
  });
});

describe('TemporalApprovalsPage', () => {
  const workflowEntity = {
    apiVersion: TEMPORAL_WORKFLOW_API_VERSION,
    kind: TEMPORAL_WORKFLOW_KIND,
    metadata: {
      name: 'prod-service-approval',
      namespace: 'default',
      title: 'Prod Service Approval',
    },
    spec: {
      owner: 'group:platform',
      workflowType: 'prodServiceApproval',
      taskQueue: 'platform-approvals',
      messages: {
        updates: [
          {
            name: 'decide',
            userField: 'decidedBy',
            inputSchema: {
              type: 'object',
              properties: {
                approved: { type: 'boolean' },
                comment: { type: 'string', title: 'Review comment' },
              },
            },
          },
        ],
      },
      approval: {
        searchAttribute: 'ApprovalPending',
        summaryQuery: 'getApprovalSummary',
        approvers: ['group:default/platform-approvers'],
        approve: { kind: 'update', name: 'decide', args: { approved: true } },
        reject: { kind: 'update', name: 'decide', args: { approved: false } },
      },
    },
  };

  const pendingWorkflows = [
    {
      namespace: 'default',
      workflowId: 'req-001',
      runId: 'run-001',
      workflowType: 'prodServiceApproval',
      taskQueue: 'platform-approvals',
      status: 'Running' as const,
      initiator: 'user:default/alice',
      startTime: new Date(Date.now() - 3600_000).toISOString(),
    },
    {
      namespace: 'default',
      workflowId: 'req-002',
      runId: 'run-002',
      workflowType: 'unconfiguredApproval',
      status: 'Running' as const,
      initiator: 'user:default/bob',
      startTime: new Date(Date.now() - 7200_000).toISOString(),
    },
  ];

  it('loads with pageSize 100, shows truncation notice on nextPageToken, decodes encrypted summary, submits update with args + userField, and posts alert', async () => {
    const encryptedRaw = {
      metadata: { encoding: b64('binary/encrypted') },
      data: b64('ciphertext-summary'),
    };
    const temporalApi = {
      listWorkflows: jest.fn().mockResolvedValue({
        items: pendingWorkflows,
        nextPageToken: 'page-2',
      }),
      queryWorkflow: jest.fn().mockResolvedValue({
        result: {
          encoding: 'binary/encrypted',
          size: 18,
          undecodable: true,
          raw: encryptedRaw,
        },
      }),
      updateWorkflow: jest.fn().mockResolvedValue({ result: { ok: true } }),
      signalWorkflow: jest.fn(),
      getWorkflowGraph: jest.fn(),
    } as unknown as TemporalApi;

    const catalogApi = {
      getEntities: jest.fn().mockResolvedValue({ items: [workflowEntity] }),
    } as unknown as CatalogApi;

    const identityApi = {
      getBackstageIdentity: jest.fn().mockResolvedValue({
        type: 'user',
        userEntityRef: 'user:default/bob',
        ownershipEntityRefs: [
          'user:default/bob',
          'group:default/platform-approvers',
        ],
      }),
    } as unknown as IdentityApi;

    const codecApi: TemporalCodecApi = {
      enabled: true,
      decode: jest.fn().mockResolvedValue([
        {
          encoding: 'json/plain',
          value: { service: 'payments-v2', env: 'prod' },
        },
      ]),
    };

    const alertApi = { post: jest.fn() } as unknown as AlertApi;

    render(
      <MemoryRouter>
        <TestApiProvider
          apis={[
            [temporalApiRef, temporalApi],
            [catalogApiRef, catalogApi],
            [identityApiRef, identityApi],
            [temporalCodecApiRef, codecApi],
            [alertApiRef, alertApi],
            [configApiRef, mockApis.config({ data: {} })],
          ]}
        >
          <TemporalApprovalsPage />
        </TestApiProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('approval-row-req-001')).toBeInTheDocument();
    });
    expect(
      screen.getByText(/Showing only the first 100 pending workflows/i),
    ).toBeInTheDocument();
    expect(temporalApi.listWorkflows).toHaveBeenCalledWith(
      expect.objectContaining({ pageSize: 100 }),
    );
    expect(temporalApi.queryWorkflow).not.toHaveBeenCalled();

    // Awaiting my approval matches `spec.approval.approvers` (`group:default/platform-approvers`), not `spec.owner`
    await userEvent.click(
      screen.getByRole('button', { name: /Awaiting my approval/i }),
    );
    expect(screen.getByTestId('approval-row-req-001')).toBeInTheDocument();
    expect(
      screen.queryByTestId('approval-row-req-002'),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/Approvers: group:default\/platform-approvers/i),
    ).toBeInTheDocument();

    // Open drawer -> lazily calls summaryQuery and decodes via codecApi
    await userEvent.click(screen.getByRole('button', { name: 'Review' }));
    await waitFor(() => {
      expect(screen.getByText(/"service": "payments-v2"/)).toBeInTheDocument();
    });
    expect(screen.getByTestId('approval-drawer')).toHaveTextContent(
      'group:default/platform-approvers',
    );
    expect(codecApi.decode).toHaveBeenCalledWith('default', [encryptedRaw]);

    const commentField = screen.getByLabelText(/Review comment/i);
    await userEvent.type(commentField, 'LGTM');
    await userEvent.click(
      screen.getByRole('button', { name: 'Confirm Approve' }),
    );

    await waitFor(() => {
      expect(temporalApi.updateWorkflow).toHaveBeenCalledWith(
        { namespace: 'default', workflowId: 'req-001', runId: 'run-001' },
        {
          name: 'decide',
          args: [
            {
              comment: 'LGTM',
              approved: true,
              decidedBy: 'user:default/bob',
            },
          ],
        },
        { entityRef: 'temporalworkflow:default/prod-service-approval' },
      );
    });
    expect(alertApi.post).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' }),
    );
    // Optimistically hidden from list even while listWorkflows still returns it
    expect(
      screen.queryByTestId('approval-row-req-001'),
    ).not.toBeInTheDocument();
  });

  it('hides decision buttons when workflow has no spec.approval and falls back to start input without codec', async () => {
    const temporalApi = {
      listWorkflows: jest.fn().mockResolvedValue({
        items: [pendingWorkflows[1]],
      }),
      getWorkflowGraph: jest.fn().mockResolvedValue({
        nodes: [
          {
            id: 'start',
            kind: 'workflowStarted',
            events: [{ eventId: '1' }],
            input: {
              encoding: 'binary/encrypted',
              size: 16,
              undecodable: true,
            },
          },
        ],
      }),
      queryWorkflow: jest.fn(),
      signalWorkflow: jest.fn(),
      updateWorkflow: jest.fn(),
    } as unknown as TemporalApi;

    const catalogApi = {
      getEntities: jest.fn().mockResolvedValue({ items: [] }),
    } as unknown as CatalogApi;

    const identityApi = {
      getBackstageIdentity: jest.fn().mockResolvedValue({
        type: 'user',
        userEntityRef: 'user:default/bob',
        ownershipEntityRefs: ['user:default/bob'],
      }),
    } as unknown as IdentityApi;

    const codecApi: TemporalCodecApi = { enabled: false, decode: jest.fn() };

    render(
      <MemoryRouter>
        <TestApiProvider
          apis={[
            [temporalApiRef, temporalApi],
            [catalogApiRef, catalogApi],
            [identityApiRef, identityApi],
            [temporalCodecApiRef, codecApi],
            [configApiRef, mockApis.config({ data: {} })],
          ]}
        >
          <TemporalApprovalsPage />
        </TestApiProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('approval-row-req-002')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('button', { name: 'Review' }));

    await waitFor(() => {
      expect(
        screen.getByText(/does not configure spec\.approval/i),
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByRole('button', { name: /Confirm Approve/i }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByText(/Encrypted/i).length).toBeGreaterThan(0);
    expect(codecApi.decode).not.toHaveBeenCalled();
    expect(
      screen.getByRole('link', { name: 'View full workflow graph' }),
    ).toBeInTheDocument();
  });

  it('supports signal path, start-input fallback with codec, and surfaces 403 errors on submit', async () => {
    const signalEntity = {
      apiVersion: TEMPORAL_WORKFLOW_API_VERSION,
      kind: TEMPORAL_WORKFLOW_KIND,
      metadata: { name: 'sig-wf', namespace: 'default' },
      spec: {
        owner: 'group:default/platform',
        workflowType: 'signalApproval',
        approval: {
          approve: { kind: 'signal', name: 'approve' },
          reject: { kind: 'signal', name: 'reject' },
        },
      },
    };
    const raw = {
      metadata: { encoding: b64('binary/encrypted') },
      data: b64('cipher-start'),
    };
    const temporalApi = {
      listWorkflows: jest.fn().mockResolvedValue({
        items: [
          {
            namespace: 'default',
            workflowId: 'sig-1',
            runId: 'sig-run-1',
            workflowType: 'signalApproval',
            status: 'Running',
          },
        ],
      }),
      getWorkflowGraph: jest.fn().mockResolvedValue({
        nodes: [
          {
            id: 'start',
            kind: 'workflowStarted',
            events: [{ eventId: '1' }],
            input: {
              encoding: 'binary/encrypted',
              size: 12,
              undecodable: true,
            },
          },
        ],
      }),
      getEventPayloads: jest.fn().mockResolvedValue({
        eventId: '1',
        eventType: 'WorkflowExecutionStarted',
        payloads: { input: [raw] },
      }),
      signalWorkflow: jest.fn().mockRejectedValue(new Error('403 Forbidden')),
    } as unknown as TemporalApi;

    const catalogApi = {
      getEntities: jest.fn().mockResolvedValue({ items: [signalEntity] }),
    } as unknown as CatalogApi;

    const identityApi = {
      getBackstageIdentity: jest.fn().mockResolvedValue({
        type: 'user',
        userEntityRef: 'user:default/bob',
        ownershipEntityRefs: ['user:default/bob'],
      }),
    } as unknown as IdentityApi;

    const codecApi: TemporalCodecApi = {
      enabled: true,
      decode: jest
        .fn()
        .mockResolvedValue([
          { encoding: 'json/plain', value: { requestedBy: 'alice' } },
        ]),
    };

    render(
      <MemoryRouter>
        <TestApiProvider
          apis={[
            [temporalApiRef, temporalApi],
            [catalogApiRef, catalogApi],
            [identityApiRef, identityApi],
            [temporalCodecApiRef, codecApi],
            [configApiRef, mockApis.config({ data: {} })],
          ]}
        >
          <TemporalApprovalsPage />
        </TestApiProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('approval-row-sig-1')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('button', { name: 'Review' }));
    await waitFor(() => {
      expect(screen.getByText(/"requestedBy": "alice"/)).toBeInTheDocument();
    });
    expect(temporalApi.getEventPayloads).toHaveBeenCalledWith(
      { namespace: 'default', workflowId: 'sig-1', runId: 'sig-run-1' },
      '1',
      { entityRef: 'temporalworkflow:default/sig-wf' },
    );

    await userEvent.click(
      screen.getByRole('button', { name: 'Confirm Approve' }),
    );
    await waitFor(() => {
      expect(screen.getByText(/403 Forbidden/)).toBeInTheDocument();
    });
    expect(temporalApi.signalWorkflow).toHaveBeenCalledWith(
      { namespace: 'default', workflowId: 'sig-1', runId: 'sig-run-1' },
      { name: 'approve', args: [] },
      { entityRef: 'temporalworkflow:default/sig-wf' },
    );
  });
  it('shows workflows from attributes that list and warns about the attribute that fails', async () => {
    const deployEntity = {
      ...workflowEntity,
      spec: {
        ...workflowEntity.spec,
        approval: {
          ...workflowEntity.spec.approval,
          searchAttribute: 'DeployApprovalPending',
        },
      },
    };
    const temporalApi = {
      listWorkflows: jest.fn(async ({ searchAttribute }) => {
        if (searchAttribute === 'ApprovalPending') {
          throw new Error(
            'ApprovalPending is not a registered search attribute',
          );
        }
        return { items: [pendingWorkflows[0]] };
      }),
      getWorkflowGraph: jest.fn(),
      queryWorkflow: jest.fn(),
      signalWorkflow: jest.fn(),
      updateWorkflow: jest.fn(),
    } as unknown as TemporalApi;
    const catalogApi = {
      getEntities: jest.fn().mockResolvedValue({ items: [deployEntity] }),
    } as unknown as CatalogApi;
    const identityApi = {
      getBackstageIdentity: jest.fn().mockResolvedValue({
        type: 'user',
        userEntityRef: 'user:default/bob',
        ownershipEntityRefs: ['user:default/bob'],
      }),
    } as unknown as IdentityApi;
    const codecApi: TemporalCodecApi = { enabled: false, decode: jest.fn() };

    render(
      <MemoryRouter>
        <TestApiProvider
          apis={[
            [temporalApiRef, temporalApi],
            [catalogApiRef, catalogApi],
            [identityApiRef, identityApi],
            [temporalCodecApiRef, codecApi],
            [configApiRef, mockApis.config({ data: {} })],
          ]}
        >
          <TemporalApprovalsPage />
        </TestApiProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('approval-row-req-001')).toBeInTheDocument();
    });
    expect(
      screen.getByText(/Some approval search attributes could not be listed/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/ApprovalPending: ApprovalPending is not a registered/),
    ).toBeInTheDocument();
  });

  it('supports single-action ask_human reply with multiline textarea, userField attribution, and approvers filtering', async () => {
    const user = userEvent.setup();
    const entities = [
      {
        apiVersion: TEMPORAL_WORKFLOW_API_VERSION,
        kind: TEMPORAL_WORKFLOW_KIND,
        metadata: {
          name: 'code-agent-ask-human',
          namespace: 'default',
          title: 'Code Agent Question',
        },
        spec: {
          owner: 'group:default/platform',
          workflowType: 'codeAgentWorkflow',
          messages: {
            signals: [
              {
                name: 'humanAnswer',
                userField: 'answeredBy',
                inputSchema: {
                  type: 'object',
                  required: ['answer'],
                  properties: {
                    answer: {
                      type: 'string',
                      title: 'Your Answer',
                      'ui:widget': 'textarea',
                    },
                    answeredBy: {
                      type: 'string',
                      title: 'Answered By',
                    },
                  },
                },
              },
            ],
          },
          approval: {
            approvers: ['group:default/platform-eng'],
            approve: {
              kind: 'signal',
              name: 'humanAnswer',
              label: 'Send Reply',
            },
          },
        },
      },
    ];

    const temporalApi = {
      listWorkflows: jest.fn().mockResolvedValue({
        items: [
          {
            namespace: 'default',
            workflowId: 'agent-run-1',
            runId: 'run-agent-1',
            workflowType: 'codeAgentWorkflow',
            status: 'Running',
            initiator: 'user:default/bob',
            approvers: ['group:default/platform-eng'],
            startTime: new Date().toISOString(),
          },
        ],
      }),
      getWorkflowHistory: jest.fn().mockResolvedValue({ events: [] }),
      signalWorkflow: jest.fn().mockResolvedValue({ runId: 'run-agent-1' }),
    } as unknown as TemporalApi;
    const catalogApi = {
      getEntities: jest.fn().mockResolvedValue({ items: entities }),
    } as unknown as CatalogApi;
    const identityApi = {
      getBackstageIdentity: jest.fn().mockResolvedValue({
        type: 'user',
        userEntityRef: 'user:default/alice',
        ownershipEntityRefs: [
          'user:default/alice',
          'group:default/platform-eng',
        ],
      }),
    } as unknown as IdentityApi;
    const alertApi = { post: jest.fn() } as unknown as AlertApi;

    render(
      <MemoryRouter>
        <TestApiProvider
          apis={[
            [temporalApiRef, temporalApi],
            [catalogApiRef, catalogApi],
            [identityApiRef, identityApi],
            [alertApiRef, alertApi],
            [configApiRef, mockApis.config({ data: {} })],
          ]}
        >
          <TemporalApprovalsPage />
        </TestApiProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Awaiting my approval (1)')).toBeInTheDocument();
    });
    expect(screen.getByTestId('approval-row-agent-run-1')).toHaveTextContent(
      'Approvers: group:default/platform-eng',
    );

    await user.click(screen.getByRole('button', { name: 'Review' }));
    await waitFor(() => {
      expect(screen.getByTestId('approval-drawer')).toBeInTheDocument();
    });

    // Single-action mode hides Approve / Reject toggle buttons
    expect(
      screen.queryByRole('button', { name: 'Approve' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Reject' }),
    ).not.toBeInTheDocument();

    const answerInput = screen.getByLabelText(/Your Answer/);
    expect(answerInput.tagName).toBe('TEXTAREA');
    await user.type(
      answerInput,
      'Use Postgres 16.{enter}Keep migrations strict.',
    );

    await user.click(screen.getByRole('button', { name: 'Send Reply' }));

    await waitFor(() => {
      expect(temporalApi.signalWorkflow).toHaveBeenCalledWith(
        {
          namespace: 'default',
          workflowId: 'agent-run-1',
          runId: 'run-agent-1',
        },
        {
          name: 'humanAnswer',
          args: [
            {
              answer: 'Use Postgres 16.\nKeep migrations strict.',
              answeredBy: 'user:default/alice',
            },
          ],
        },
        { entityRef: 'temporalworkflow:default/code-agent-ask-human' },
      );
    });
  });
});

describe('TemporalPendingApprovalsCard', () => {
  it('displays pending count and link to /temporal-approvals', async () => {
    const temporalApi = {
      listWorkflows: jest.fn().mockResolvedValue({
        items: [
          {
            namespace: 'default',
            workflowId: 'req-101',
            runId: 'run-101',
            workflowType: 'prodServiceApproval',
            status: 'Running',
          },
        ],
      }),
    } as unknown as TemporalApi;

    render(
      <MemoryRouter>
        <TestApiProvider
          apis={[
            [temporalApiRef, temporalApi],
            [configApiRef, mockApis.config({ data: {} })],
          ]}
        >
          <TemporalPendingApprovalsCard />
        </TestApiProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('req-101')).toBeInTheDocument();
    });
    expect(screen.getByText('1 waiting')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'View all approvals' }),
    ).toHaveAttribute('href', '/temporal-approvals');
  });
});
