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

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import {
  configApiRef,
  identityApiRef,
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
import { TemporalApprovalsPage } from './TemporalApprovalsPage';
import { TemporalPendingApprovalsCard } from './TemporalPendingApprovalsCard';

function b64(text: string): string {
  return Buffer.from(text, 'utf8').toString('base64');
}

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
      owner: 'group:default/platform',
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
                comment: { type: 'string', title: 'Review comment' },
              },
            },
          },
        ],
      },
      approval: {
        searchAttribute: 'ApprovalPending',
        summaryQuery: 'getApprovalSummary',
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
      status: 'Running' as const,
      initiator: 'user:default/alice',
      startTime: new Date(Date.now() - 3600_000).toISOString(),
    },
    {
      namespace: 'default',
      workflowId: 'req-002',
      runId: 'run-002',
      workflowType: 'otherApproval',
      status: 'Running' as const,
      initiator: 'user:default/bob',
      startTime: new Date(Date.now() - 7200_000).toISOString(),
    },
  ];

  it('loads pending approvals with fixed 2 requests (no N+1), filters, lazily decodes encrypted summary, and submits decision with args + userField', async () => {
    const encryptedRaw = {
      metadata: { encoding: b64('binary/encrypted') },
      data: b64('ciphertext-summary'),
    };
    const temporalApi = {
      listWorkflows: jest.fn().mockResolvedValue({ items: pendingWorkflows }),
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
        ownershipEntityRefs: ['user:default/bob', 'group:default/platform'],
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
    expect(screen.getByTestId('approval-row-req-002')).toBeInTheDocument();
    // Fixed 2 requests only; zero N+1 query/graph calls before opening drawer.
    expect(temporalApi.listWorkflows).toHaveBeenCalledTimes(1);
    expect(catalogApi.getEntities).toHaveBeenCalledTimes(1);
    expect(temporalApi.queryWorkflow).not.toHaveBeenCalled();
    expect(temporalApi.getWorkflowGraph).not.toHaveBeenCalled();

    // Filter: Owned by me -> only req-001 (owned by group:default/platform)
    await userEvent.click(screen.getByRole('button', { name: /Owned by me/i }));
    expect(screen.getByTestId('approval-row-req-001')).toBeInTheDocument();
    expect(
      screen.queryByTestId('approval-row-req-002'),
    ).not.toBeInTheDocument();

    // Open drawer -> lazily calls summaryQuery and decodes via codecApi
    await userEvent.click(screen.getByRole('button', { name: 'Review' }));
    await waitFor(() => {
      expect(screen.getByText(/"service": "payments-v2"/)).toBeInTheDocument();
    });
    expect(temporalApi.queryWorkflow).toHaveBeenCalledWith(
      { namespace: 'default', workflowId: 'req-001', runId: 'run-001' },
      { name: 'getApprovalSummary', args: [] },
      { entityRef: 'temporalworkflow:default/prod-service-approval' },
    );
    expect(codecApi.decode).toHaveBeenCalledWith('default', [encryptedRaw]);

    // Fill comment and click Approve -> merges args + userField + refreshes list
    const commentField = screen.getByLabelText('Review comment');
    await userEvent.type(commentField, 'LGTM');
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));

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
    // List refreshed after decision
    expect(temporalApi.listWorkflows).toHaveBeenCalledTimes(2);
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
