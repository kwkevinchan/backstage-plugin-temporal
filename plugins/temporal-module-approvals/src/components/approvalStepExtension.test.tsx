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
import { configApiRef } from '@backstage/core-plugin-api';
import {
  catalogApiRef,
  type CatalogApi,
} from '@backstage/plugin-catalog-react';
import { mockApis, TestApiProvider } from '@backstage/test-utils';
import {
  TEMPORAL_WORKFLOW_API_VERSION,
  TEMPORAL_WORKFLOW_KIND,
  type TemporalWorkflowApprovalSpec,
  type WorkflowGraphNode,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import type { TemporalStepContext } from '@kwkevinchan/backstage-plugin-temporal-react';
import {
  resolveApprovalStepStatus,
  temporalApprovalStepExtension,
} from './approvalStepExtension';

function makeNode(
  overrides: Partial<WorkflowGraphNode> & {
    kind: WorkflowGraphNode['kind'];
    name: string;
  },
): WorkflowGraphNode {
  return {
    id: `${overrides.kind}-${overrides.name}`,
    kind: overrides.kind,
    name: overrides.name,
    status: overrides.status ?? 'Completed',
    events: [],
  };
}

describe('resolveApprovalStepStatus', () => {
  const signalApproval: TemporalWorkflowApprovalSpec = {
    searchAttribute: 'ApprovalPending',
    approve: { kind: 'signal', name: 'approve' },
    reject: { kind: 'signal', name: 'reject' },
  };

  const updateApproval: TemporalWorkflowApprovalSpec = {
    searchAttribute: 'ApprovalPending',
    approve: { kind: 'update', name: 'approveRelease' },
    reject: { kind: 'update', name: 'rejectRelease' },
  };

  it('maps completed reject signal and update to danger + Rejected', () => {
    expect(
      resolveApprovalStepStatus(
        makeNode({ kind: 'signal', name: 'reject' }),
        signalApproval,
      ),
    ).toEqual({ tone: 'danger', label: 'Rejected' });

    expect(
      resolveApprovalStepStatus(
        makeNode({ kind: 'update', name: 'rejectRelease' }),
        updateApproval,
      ),
    ).toEqual({ tone: 'danger', label: 'Rejected' });
  });

  it('maps completed approve signal and update to success + Approved', () => {
    expect(
      resolveApprovalStepStatus(
        makeNode({ kind: 'signal', name: 'approve' }),
        signalApproval,
      ),
    ).toEqual({ tone: 'success', label: 'Approved' });

    expect(
      resolveApprovalStepStatus(
        makeNode({ kind: 'update', name: 'approveRelease' }),
        updateApproval,
      ),
    ).toEqual({ tone: 'success', label: 'Approved' });
  });

  it('uses approve.label or Submitted for single-action spec.approval without reject', () => {
    expect(
      resolveApprovalStepStatus(
        makeNode({ kind: 'signal', name: 'humanAnswer' }),
        {
          searchAttribute: 'ApprovalPending',
          approve: {
            kind: 'signal',
            name: 'humanAnswer',
            label: 'Send Reply',
          },
        },
      ),
    ).toEqual({ tone: 'success', label: 'Send Reply' });

    expect(
      resolveApprovalStepStatus(
        makeNode({ kind: 'signal', name: 'humanAnswer' }),
        {
          searchAttribute: 'ApprovalPending',
          approve: { kind: 'signal', name: 'humanAnswer' },
        },
      ),
    ).toEqual({ tone: 'success', label: 'Submitted' });
  });

  it('returns undefined for kind mismatch, non-approval signals, non-completed steps, or missing spec.approval', () => {
    expect(
      resolveApprovalStepStatus(
        makeNode({ kind: 'update', name: 'reject' }),
        signalApproval,
      ),
    ).toBeUndefined();
    expect(
      resolveApprovalStepStatus(
        makeNode({ kind: 'signal', name: 'otherSignal' }),
        signalApproval,
      ),
    ).toBeUndefined();
    expect(
      resolveApprovalStepStatus(
        makeNode({ kind: 'signal', name: 'reject', status: 'Running' }),
        signalApproval,
      ),
    ).toBeUndefined();
    expect(
      resolveApprovalStepStatus(
        makeNode({ kind: 'activity', name: 'reject' }),
        signalApproval,
      ),
    ).toBeUndefined();
    expect(
      resolveApprovalStepStatus(
        makeNode({ kind: 'signal', name: 'reject' }),
        undefined,
      ),
    ).toBeUndefined();
  });
});

describe('temporalApprovalStepExtension hook integration', () => {
  function Probe(props: {
    context: TemporalStepContext;
    step: WorkflowGraphNode;
  }) {
    const data = temporalApprovalStepExtension.useWorkflowData!(props.context);
    const status = temporalApprovalStepExtension.stepStatus!(props.step, {
      ...props.context,
      data,
    });
    return (
      <div data-testid="probe">
        {status ? `${status.tone}:${status.label}` : 'default'}
      </div>
    );
  }

  it('resolves spec.approval from catalogApi and styles reject/approve steps', async () => {
    const catalogApi: Partial<CatalogApi> = {
      getEntities: jest.fn().mockResolvedValue({
        items: [
          {
            apiVersion: TEMPORAL_WORKFLOW_API_VERSION,
            kind: TEMPORAL_WORKFLOW_KIND,
            metadata: { name: 'deploy-prod', namespace: 'default' },
            spec: {
              owner: 'group:default/platform',
              workflowType: 'deployWorkflow',
              approval: {
                approve: { kind: 'signal', name: 'approve' },
                reject: { kind: 'signal', name: 'reject' },
              },
            },
          },
        ],
      }),
    };
    const configApi = mockApis.config({
      data: { temporal: { connection: { defaultNamespace: 'default' } } },
    });

    const context: TemporalStepContext = {
      workflow: {
        namespace: 'default',
        workflowType: 'deployWorkflow',
        workflowId: 'wf-1',
        runId: 'run-1',
      },
    };

    const { rerender } = render(
      <TestApiProvider
        apis={[
          [catalogApiRef, catalogApi],
          [configApiRef, configApi],
        ]}
      >
        <Probe
          context={context}
          step={makeNode({ kind: 'signal', name: 'reject' })}
        />
      </TestApiProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('probe')).toHaveTextContent('danger:Rejected');
    });

    // Cached lookup: switching to approve step does not fire another catalog call
    rerender(
      <TestApiProvider
        apis={[
          [catalogApiRef, catalogApi],
          [configApiRef, configApi],
        ]}
      >
        <Probe
          context={context}
          step={makeNode({ kind: 'signal', name: 'approve' })}
        />
      </TestApiProvider>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent('success:Approved');
    expect(catalogApi.getEntities).toHaveBeenCalledTimes(1);
  });

  it('falls back cleanly when catalogApi is absent or entity has no spec.approval', async () => {
    const context: TemporalStepContext = {
      workflow: {
        namespace: 'default',
        workflowType: 'plainWorkflow',
        workflowId: 'wf-2',
        runId: 'run-2',
      },
    };
    render(
      <TestApiProvider apis={[]}>
        <Probe
          context={context}
          step={makeNode({ kind: 'signal', name: 'reject' })}
        />
      </TestApiProvider>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent('default');
  });
});
