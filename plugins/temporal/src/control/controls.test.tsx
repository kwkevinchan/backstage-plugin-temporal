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

import { useState } from 'react';
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes, useParams } from 'react-router-dom';
import { configApiRef, identityApiRef } from '@backstage/core-plugin-api';
import {
  mockApis,
  renderInTestApp,
  TestApiProvider,
} from '@backstage/test-utils';
import { temporalApiRef } from '@kwkevinchan/backstage-plugin-temporal-react';
import {
  temporalWorkflowUpdatePermission,
  type WorkflowDetail,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import {
  entity,
  failedWorkflow,
  mockTemporalApi,
  workflowEntity,
} from '../testData';
import { TemporalClient } from '../api';
import { StartWorkflowButton } from './StartWorkflow';
import { WorkflowControls } from './WorkflowControls';
import { ScheduleControls } from './ScheduleControls';
import { createTemporalControlActionDef } from './index';

type DenyRule = string | { permission: string; resourceRef: string };

// usePermission caches results across tests; this one answers from `denied`.
let denied: DenyRule[] = [];
// The resource of every permission check, to see what the buttons check.
let checkedRefs = new Set<string | undefined>();
jest.mock('@backstage/plugin-permission-react', () => ({
  usePermission: (input: {
    permission: { name: string };
    resourceRef?: string;
  }) => ({
    loading: (checkedRefs.add(input.resourceRef), false),
    allowed: !denied.some(rule =>
      typeof rule === 'string'
        ? rule === input.permission.name
        : rule.permission === input.permission.name &&
          rule.resourceRef === input.resourceRef,
    ),
  }),
}));

const running: WorkflowDetail = { ...failedWorkflow, status: 'Running' };
const ref = {
  namespace: running.namespace,
  workflowId: running.workflowId,
  runId: running.runId,
};
const entityRef = 'component:default/orders';
function Opened() {
  const { workflowId } = useParams();
  return <p>Opened {workflowId}</p>;
}

function render(
  element: JSX.Element,
  options?: {
    deny?: DenyRule[];
    control?: object;
    messageDefinitions?: object;
  },
) {
  const api = {
    ...mockTemporalApi(),
    getWorkflowMessageDefinitions: jest.fn().mockResolvedValue(
      options?.messageDefinitions ?? {
        signals: [{ name: 'addNote' }],
        updates: [],
        queries: [{ name: 'state' }],
      },
    ),
  };
  denied = options?.deny ?? [];
  checkedRefs = new Set();
  return {
    api,
    ...renderInTestApp(
      <TestApiProvider
        apis={[
          [temporalApiRef, api],
          [
            identityApiRef,
            mockApis.identity({ userEntityRef: 'user:default/alice' }),
          ],
          [
            configApiRef,
            mockApis.config({
              data: { temporal: { control: options?.control ?? {} } },
            }),
          ],
        ]}
      >
        <Routes>
          <Route path="/" element={element} />
          <Route path="/wf/:workflowId" element={<Opened />} />
        </Routes>
      </TestApiProvider>,
    ),
  };
}

const href = (r: { workflowId: string }) => `/wf/${r.workflowId}`;

describe('WorkflowControls', () => {
  it('shows the operations of a running workflow', async () => {
    render(
      <WorkflowControls
        workflow={running}
        entity={entity}
        reload={jest.fn()}
        workflowHref={href}
      />,
    );
    for (const name of ['Signal…', 'Update…', 'Cancel']) {
      expect(await screen.findByRole('button', { name })).toBeEnabled();
    }
    expect(screen.getByRole('button', { name: 'Terminate' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Rerun' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
  });

  it('shows Pause for a running workflow when pause is enabled', async () => {
    const reload = jest.fn();
    const { api } = render(
      <WorkflowControls
        workflow={running}
        entity={entity}
        reload={reload}
        workflowHref={href}
      />,
      { control: { pauseEnabled: true } },
    );
    expect(await screen.findByRole('button', { name: 'Pause' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Unpause' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Rerun' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Pause' }));
    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByText('Pause this workflow?'),
    ).toBeInTheDocument();
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: /Reason/ }),
      'deploy window',
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Pause' }),
    );
    await waitFor(() => expect(reload).toHaveBeenCalled());
    expect(api.pauseWorkflow).toHaveBeenCalledWith(
      ref,
      { reason: 'deploy window' },
      { entityRef },
    );
  });

  it('shows the operations of a paused workflow and disables Update', async () => {
    const paused: WorkflowDetail = { ...running, status: 'Paused' };
    const { api } = render(
      <WorkflowControls
        workflow={paused}
        entity={entity}
        reload={jest.fn()}
        workflowHref={href}
      />,
      { control: { pauseEnabled: true } },
    );
    for (const name of ['Unpause', 'Signal…', 'Cancel', 'Terminate']) {
      expect(await screen.findByRole('button', { name })).toBeEnabled();
    }
    expect(screen.getByRole('button', { name: 'Update…' })).toBeDisabled();
    expect(
      screen.getByTitle('A paused workflow does not accept updates'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rerun' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Unpause' }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Unpause',
      }),
    );
    await waitFor(() =>
      expect(api.unpauseWorkflow).toHaveBeenCalledWith(ref, {}, { entityRef }),
    );
  });

  it('disables Pause without temporal.workflow.pause', async () => {
    render(
      <WorkflowControls
        workflow={running}
        entity={entity}
        reload={jest.fn()}
        workflowHref={href}
      />,
      {
        control: { pauseEnabled: true },
        deny: ['temporal.workflow.pause'],
      },
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Pause' })).toBeDisabled(),
    );
  });

  it('shows rerun for a closed workflow', async () => {
    render(
      <WorkflowControls
        workflow={failedWorkflow}
        entity={entity}
        reload={jest.fn()}
        workflowHref={href}
      />,
    );
    expect(await screen.findByRole('button', { name: 'Rerun' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Signal…' })).toBeNull();
  });

  it('disables operations without permission and says why', async () => {
    render(
      <WorkflowControls
        workflow={running}
        entity={entity}
        reload={jest.fn()}
        workflowHref={href}
      />,
      { deny: ['temporal.workflow.terminate'] },
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Terminate' })).toBeDisabled(),
    );
    expect(
      await screen.findByTitle(/You do not have permission to terminate/),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled();
  });

  const relatedWf: WorkflowDetail = {
    ...running,
    workflowEntityRef: 'temporalworkflow:default/order-workflow',
  };

  it('disables an operation when denied on the matched workflowEntityRef', async () => {
    render(
      <WorkflowControls
        workflow={relatedWf}
        entity={entity}
        reload={jest.fn()}
        workflowHref={href}
      />,
      {
        deny: [
          {
            permission: 'temporal.workflow.terminate',
            resourceRef: 'temporalworkflow:default/order-workflow',
          },
        ],
      },
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Terminate' })).toBeDisabled(),
    );
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled();
  });

  it('disables an operation when denied on the opened entity even when workflowEntityRef is allowed', async () => {
    render(
      <WorkflowControls
        workflow={relatedWf}
        entity={entity}
        reload={jest.fn()}
        workflowHref={href}
      />,
      {
        deny: [
          {
            permission: 'temporal.workflow.terminate',
            resourceRef: entityRef,
          },
        ],
      },
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Terminate' })).toBeDisabled(),
    );
  });

  it('enables an operation when allowed on both the opened entity and workflowEntityRef', async () => {
    render(
      <WorkflowControls
        workflow={relatedWf}
        entity={entity}
        reload={jest.fn()}
        workflowHref={href}
      />,
    );
    expect(
      await screen.findByRole('button', { name: 'Terminate' }),
    ).toBeEnabled();
  });

  it('does not check permissions on workflowTypeEntityRef, which is only for a link', async () => {
    const typeRef = 'temporalworkflow:default/order-workflow';
    render(
      <WorkflowControls
        workflow={{ ...running, workflowTypeEntityRef: typeRef }}
        entity={entity}
        reload={jest.fn()}
        workflowHref={href}
      />,
      {
        deny: [
          { permission: 'temporal.workflow.terminate', resourceRef: typeRef },
        ],
      },
    );
    expect(
      await screen.findByRole('button', { name: 'Terminate' }),
    ).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled();
    expect(checkedRefs.has(typeRef)).toBe(false);
    expect(checkedRefs.has(entityRef)).toBe(true);
  });

  it('sends a signal with JSON arguments', async () => {
    const reload = jest.fn();
    const { api } = render(
      <WorkflowControls
        workflow={running}
        entity={entity}
        reload={reload}
        workflowHref={href}
      />,
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Signal…' }),
    );
    const name = await screen.findByRole('combobox', { name: /Signal name/ });
    await waitFor(() => expect(name).toHaveValue('addNote'));
    const args = screen.getByRole('textbox', { name: 'Arguments (JSON)' });
    await userEvent.clear(args);
    await userEvent.click(args);
    await userEvent.paste('["hello"');
    expect(screen.getByRole('button', { name: 'Send signal' })).toBeDisabled();
    await userEvent.paste(']');
    await userEvent.click(screen.getByRole('button', { name: 'Send signal' }));
    expect(await screen.findByText('Signal addNote sent')).toBeInTheDocument();
    expect(api.signalWorkflow).toHaveBeenCalledWith(
      ref,
      { name: 'addNote', args: ['hello'] },
      { entityRef },
    );
    expect(reload).toHaveBeenCalled();
  });

  it('fills the JSON field with the example of a described message definition', async () => {
    const { api } = render(
      <WorkflowControls
        workflow={running}
        entity={entity}
        reload={jest.fn()}
        workflowHref={href}
      />,
      {
        messageDefinitions: {
          signals: [
            {
              name: 'addNote',
              description: 'Adds a note to the ticket',
              example: { text: 'hello', by: '' },
              userField: 'by',
            },
          ],
          updates: [],
          queries: [],
        },
      },
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Signal…' }),
    );
    expect(
      await screen.findByText('Adds a note to the ticket'),
    ).toBeInTheDocument();
    const args = screen.getByRole('textbox', { name: 'Arguments (JSON)' });
    await waitFor(() =>
      expect(JSON.parse((args as HTMLTextAreaElement).value)).toEqual({
        text: 'hello',
        by: 'user:default/alice',
      }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Send signal' }));
    expect(await screen.findByText('Signal addNote sent')).toBeInTheDocument();
    expect(api.signalWorkflow).toHaveBeenCalledWith(
      ref,
      { name: 'addNote', args: [{ text: 'hello', by: 'user:default/alice' }] },
      { entityRef },
    );
  });

  it('shows a form for a message definition with an input schema', async () => {
    const { api } = render(
      <WorkflowControls
        workflow={running}
        entity={entity}
        reload={jest.fn()}
        workflowHref={href}
      />,
      {
        messageDefinitions: {
          signals: [],
          updates: [
            {
              name: 'approve',
              inputSchema: {
                type: 'object',
                required: ['comment'],
                properties: {
                  approved: { type: 'boolean', title: 'Approved' },
                  comment: { type: 'string', title: 'Comment' },
                  by: { type: 'string', title: 'By' },
                },
              },
              example: { approved: false },
              userField: 'by',
            },
          ],
          queries: [],
        },
      },
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Update…' }),
    );
    expect(await screen.findByTestId('message-form')).toBeInTheDocument();
    expect(
      screen.queryByRole('textbox', { name: 'Arguments (JSON)' }),
    ).toBeNull();
    const by = screen.getByRole('textbox', { name: 'By' });
    await waitFor(() => expect(by).toHaveValue('user:default/alice'));
    expect(by).toHaveAttribute('readonly');
    const send = screen.getByRole('button', { name: 'Send update' });
    // The comment is required.
    await waitFor(() => expect(send).toBeDisabled());
    await userEvent.click(screen.getByRole('checkbox', { name: 'Approved' }));
    await userEvent.type(
      screen.getByRole('textbox', { name: /Comment/ }),
      'Looks good',
    );
    await waitFor(() => expect(send).toBeEnabled());
    await userEvent.click(send);
    expect(api.updateWorkflow).toHaveBeenCalledWith(
      ref,
      {
        name: 'approve',
        args: [
          { approved: true, comment: 'Looks good', by: 'user:default/alice' },
        ],
        updateId: expect.any(String),
      },
      { entityRef },
    );
  });

  it('shows a form for a message definition whose argument is a string', async () => {
    const { api } = render(
      <WorkflowControls
        workflow={running}
        entity={entity}
        reload={jest.fn()}
        workflowHref={href}
      />,
      {
        messageDefinitions: {
          signals: [
            {
              name: 'addNote',
              inputSchema: { type: 'string', title: 'Note', minLength: 1 },
              example: 'Called the customer',
            },
          ],
          updates: [],
          queries: [],
        },
      },
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Signal…' }),
    );
    const note = await screen.findByRole('textbox', { name: /Note/ });
    // Not `root`: that is the ID of the element the app is mounted in.
    expect(note.id).not.toBe('root');
    expect(document.querySelectorAll(`[id="${note.id}"]`)).toHaveLength(1);
    await waitFor(() => expect(note).toHaveValue('Called the customer'));
    await userEvent.clear(note);
    await userEvent.type(note, 'Checked the tray');
    await userEvent.click(screen.getByRole('button', { name: 'Send signal' }));
    expect(await screen.findByText('Signal addNote sent')).toBeInTheDocument();
    expect(api.signalWorkflow).toHaveBeenCalledWith(
      ref,
      { name: 'addNote', args: ['Checked the tray'] },
      { entityRef },
    );
  });

  it('shows the result and the error of an update', async () => {
    const { api } = render(
      <WorkflowControls
        workflow={running}
        entity={entity}
        reload={jest.fn()}
        workflowHref={href}
      />,
      { control: { allowedUpdates: ['setPriority'] } },
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Update…' }),
    );
    const name = await screen.findByRole('combobox', { name: /Update name/ });
    expect(name).toHaveValue('setPriority');
    api.updateWorkflow.mockResolvedValueOnce({ result: { priority: 'high' } });
    await userEvent.click(screen.getByRole('button', { name: 'Send update' }));
    expect(
      await screen.findByTestId('workflow-update-result'),
    ).toHaveTextContent('priority');
    // A ResponseError: the backend's message is shown, not the status.
    api.updateWorkflow.mockRejectedValueOnce(
      Object.assign(new Error('Request failed with 400 Bad Request'), {
        body: { error: { message: 'priority is invalid' } },
      }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Send update' }));
    expect(await screen.findByText('priority is invalid')).toBeInTheDocument();
  });

  it('keeps the update ID while a failed update is sent again, and changes it with the input', async () => {
    const { api } = render(
      <WorkflowControls
        workflow={running}
        entity={entity}
        reload={jest.fn()}
        workflowHref={href}
      />,
      { control: { allowedUpdates: ['setPriority'] } },
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Update…' }),
    );
    await screen.findByRole('combobox', { name: /Update name/ });
    const send = () =>
      userEvent.click(screen.getByRole('button', { name: 'Send update' }));
    api.updateWorkflow.mockRejectedValueOnce(
      Object.assign(new Error('timed out'), { statusCode: 503 }),
    );
    await send();
    await screen.findByText('timed out');
    await send();
    await screen.findByTestId('workflow-update-result');
    const [first, second] = api.updateWorkflow.mock.calls.map(
      (call: any[]) => call[1].updateId,
    );
    expect(first).toEqual(expect.any(String));
    expect(second).toBe(first);
    // After a success the same input is a new update.
    await send();
    await waitFor(() => expect(api.updateWorkflow).toHaveBeenCalledTimes(3));
    expect(api.updateWorkflow.mock.calls[2][1].updateId).not.toBe(first);
    // A failed update with other arguments gets another ID.
    api.updateWorkflow.mockRejectedValueOnce(new Error('rejected'));
    await send();
    await screen.findByText('rejected');
    const failedId = api.updateWorkflow.mock.calls[3][1].updateId;
    fireEvent.change(screen.getByRole('textbox', { name: /Arguments/ }), {
      target: { value: '["high"]' },
    });
    await send();
    await waitFor(() => expect(api.updateWorkflow).toHaveBeenCalledTimes(5));
    expect(api.updateWorkflow.mock.calls[4][1]).toMatchObject({
      name: 'setPriority',
      args: ['high'],
    });
    expect(api.updateWorkflow.mock.calls[4][1].updateId).not.toBe(failedId);
  });

  it('starts a new update ID when the update dialog is opened again', async () => {
    const { api } = render(
      <WorkflowControls
        workflow={running}
        entity={entity}
        reload={jest.fn()}
        workflowHref={href}
      />,
      { control: { allowedUpdates: ['setPriority'] } },
    );
    // The dialog has a close button in its header and one in its footer.
    const closeDialog = async () =>
      userEvent.click(screen.getAllByRole('button', { name: 'Close' }).at(-1)!);
    const sendFromNewDialog = async () => {
      await userEvent.click(
        await screen.findByRole('button', { name: 'Update…' }),
      );
      await screen.findByRole('combobox', { name: /Update name/ });
      await userEvent.click(
        screen.getByRole('button', { name: 'Send update' }),
      );
      await screen.findByTestId('workflow-update-result');
      await closeDialog();
    };
    api.updateWorkflow.mockRejectedValueOnce(new Error('timed out'));
    await userEvent.click(
      await screen.findByRole('button', { name: 'Update…' }),
    );
    await screen.findByRole('combobox', { name: /Update name/ });
    await userEvent.click(screen.getByRole('button', { name: 'Send update' }));
    await screen.findByText('timed out');
    await closeDialog();
    await sendFromNewDialog();
    expect(api.updateWorkflow).toHaveBeenCalledTimes(2);
    expect(api.updateWorkflow.mock.calls[1][1].updateId).not.toBe(
      api.updateWorkflow.mock.calls[0][1].updateId,
    );
  });

  it('clears the result of a message when its name changes', async () => {
    render(
      <WorkflowControls
        workflow={running}
        entity={entity}
        reload={jest.fn()}
        workflowHref={href}
      />,
      { control: { allowedUpdates: ['setPriority', 'other'] } },
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Update…' }),
    );
    const name = await screen.findByRole('combobox', { name: /Update name/ });
    await userEvent.click(screen.getByRole('button', { name: 'Send update' }));
    expect(
      await screen.findByText('Update setPriority done'),
    ).toBeInTheDocument();
    await userEvent.clear(name);
    await userEvent.type(name, 'other');
    expect(screen.queryByTestId('workflow-update-result')).toBeNull();
  });

  it('terminates only with a reason', async () => {
    const { api } = render(
      <WorkflowControls
        workflow={running}
        entity={entity}
        reload={jest.fn()}
        workflowHref={href}
      />,
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Terminate' }),
    );
    await screen.findByRole('dialog');
    expect(
      screen.getAllByRole('button', { name: 'Terminate' }).at(-1),
    ).toBeDisabled();
    await userEvent.type(
      screen.getByRole('textbox', { name: /Reason/ }),
      'stuck',
    );
    await userEvent.click(
      screen.getAllByRole('button', { name: 'Terminate' }).at(-1)!,
    );
    await waitFor(() =>
      expect(api.terminateWorkflow).toHaveBeenCalledWith(
        ref,
        { reason: 'stuck' },
        { entityRef },
      ),
    );
  });

  it('links a refused signal on a run that continued as new to the run it continued as', async () => {
    const reload = jest.fn();
    const hrefOf = (r: { workflowId: string; runId?: string }) =>
      `/wf/${r.workflowId}/${r.runId ?? ''}`;
    const { api } = render(
      <WorkflowControls
        workflow={running}
        entity={entity}
        reload={reload}
        workflowHref={hrefOf}
      />,
    );
    api.signalWorkflow.mockRejectedValueOnce(
      Object.assign(new Error('Request failed with 409 Conflict'), {
        statusCode: 409,
        body: {
          error: {
            name: 'ConflictError',
            message: 'Workflow payment-1 is not running (ContinuedAsNew)',
            continuedAsNewRunId: 'run-3',
          },
        },
      }),
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Signal…' }),
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Send signal' }),
    );
    const notice = await screen.findByTestId('operation-continued-as-new');
    expect(
      within(notice).getByRole('link', {
        name: 'Open the run it continued as',
      }),
    ).toHaveAttribute('href', '/wf/payment-1/run-3');
    expect(
      screen.getByText('Workflow payment-1 is not running (ContinuedAsNew)'),
    ).toBeInTheDocument();
    expect(reload).not.toHaveBeenCalled();
  });

  it('does not show the continued-as-new link on 409 errors for cancel or update', async () => {
    const { api } = render(
      <WorkflowControls
        workflow={running}
        entity={entity}
        reload={jest.fn()}
        workflowHref={(r: { workflowId: string; runId?: string }) =>
          `/wf/${r.workflowId}/${r.runId ?? ''}`
        }
      />,
      { control: { allowedUpdates: ['setPriority'] } },
    );
    api.cancelWorkflow.mockRejectedValueOnce(
      Object.assign(new Error('Request failed with 409 Conflict'), {
        statusCode: 409,
        body: {
          error: {
            name: 'ConflictError',
            message: 'Workflow payment-1 has already ended',
            continuedAsNewRunId: 'run-3',
          },
        },
      }),
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Cancel' }),
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Cancel workflow' }),
    );
    expect(
      await screen.findByText('Workflow payment-1 has already ended'),
    ).toBeInTheDocument();
    expect(
      screen.queryByTestId('operation-continued-as-new'),
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Keep running' }));

    api.updateWorkflow.mockRejectedValueOnce(
      Object.assign(new Error('Request failed with 409 Conflict'), {
        statusCode: 409,
        body: {
          error: {
            name: 'ConflictError',
            message:
              'Workflow payment-1 now belongs to a different execution chain',
            continuedAsNewRunId: 'run-3',
          },
        },
      }),
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Update…' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Send update' }));
    expect(
      await screen.findByText(
        'Workflow payment-1 now belongs to a different execution chain',
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByTestId('operation-continued-as-new'),
    ).not.toBeInTheDocument();
  });

  it('explains execution-chain scope in terminate, cancel and update dialogs for a running workflow', async () => {
    render(
      <WorkflowControls
        workflow={running}
        entity={entity}
        reload={jest.fn()}
        workflowHref={href}
      />,
      { control: { allowedUpdates: ['setPriority'] } },
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Terminate' }),
    );
    expect(
      await screen.findByText(/current running execution/),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Keep running' }));

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(
      await screen.findByText(/current running execution/),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Keep running' }));

    await userEvent.click(screen.getByRole('button', { name: 'Update…' }));
    expect(
      await screen.findByText(/current running execution/),
    ).toBeInTheDocument();
  });

  it('enables update, cancel and terminate on a continued-as-new run with chain wording and hides signal', async () => {
    const continued: WorkflowDetail = {
      ...failedWorkflow,
      status: 'ContinuedAsNew',
      firstRunId: 'run-0',
    };
    render(
      <WorkflowControls
        workflow={continued}
        entity={entity}
        reload={jest.fn()}
        workflowHref={href}
      />,
      { control: { allowedUpdates: ['setPriority'] } },
    );
    for (const name of ['Update…', 'Cancel', 'Terminate', 'Rerun']) {
      expect(await screen.findByRole('button', { name })).toBeEnabled();
    }
    expect(screen.queryByRole('button', { name: 'Signal…' })).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Terminate' }));
    expect(
      await screen.findByText(/This run already continued as new\./),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Keep running' }));

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(
      await screen.findByText(/This run already continued as new\./),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Keep running' }));

    await userEvent.click(screen.getByRole('button', { name: 'Update…' }));
    expect(
      await screen.findByText(/This run already continued as new\./),
    ).toBeInTheDocument();
  });

  it('reloads the page when an operation finds no run', async () => {
    const reload = jest.fn();
    const { api } = render(
      <WorkflowControls
        workflow={running}
        entity={entity}
        reload={reload}
        workflowHref={href}
      />,
    );
    api.signalWorkflow.mockRejectedValueOnce(
      Object.assign(new Error('Request failed with 404 Not Found'), {
        statusCode: 404,
        body: {
          error: {
            name: 'NotFoundError',
            message: 'workflow execution already completed',
          },
        },
      }),
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Signal…' }),
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Send signal' }),
    );
    expect(
      await screen.findByText('workflow execution already completed'),
    ).toBeInTheDocument();
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    expect(
      screen.queryByTestId('operation-continued-as-new'),
    ).not.toBeInTheDocument();
  });

  it('opens the new workflow after a rerun', async () => {
    const { api } = render(
      <WorkflowControls
        workflow={failedWorkflow}
        entity={entity}
        reload={jest.fn()}
        workflowHref={href}
      />,
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Rerun' }));
    await userEvent.click(
      screen.getAllByRole('button', { name: 'Rerun' }).at(-1)!,
    );
    expect(
      await screen.findByText('Opened order-1-rerun-abc'),
    ).toBeInTheDocument();
    expect(api.rerunWorkflow).toHaveBeenCalledWith(ref, {}, { entityRef });
  });
});

describe('the default client', () => {
  it('calls the backend', async () => {
    const fetch = jest.fn(async () => new Response('{}', { status: 200 }));
    denied = [];
    renderInTestApp(
      <TestApiProvider
        apis={[
          [
            temporalApiRef,
            new TemporalClient({
              discoveryApi: mockApis.discovery(),
              fetchApi: { fetch },
            }),
          ],
          [configApiRef, mockApis.config()],
        ]}
      >
        <WorkflowControls
          workflow={running}
          entity={entity}
          reload={jest.fn()}
          workflowHref={href}
        />
      </TestApiProvider>,
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Cancel' }),
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Cancel workflow' }),
    );
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(String((fetch.mock.calls[0] as any[])[0])).toMatch(
      /\/workflows\/payment-1\/runs\/run-2\/cancel\?entityRef=component%3Adefault%2Forders$/,
    );
  });
});

describe('StartWorkflowButton', () => {
  it('starts a workflow of a TemporalWorkflow entity with its example input', async () => {
    const withInput = {
      ...workflowEntity,
      spec: { ...workflowEntity.spec, exampleInput: { orderId: 'o-1' } },
    };
    const { api } = render(
      <StartWorkflowButton entity={withInput} workflowHref={href} />,
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Start workflow' }),
    );
    expect(screen.getByRole('textbox', { name: 'Input (JSON)' })).toHaveValue(
      JSON.stringify([{ orderId: 'o-1' }], null, 2),
    );
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Workflow ID' }),
      'my-run',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(await screen.findByText('Opened started-1')).toBeInTheDocument();
    expect(api.startWorkflow).toHaveBeenCalledWith(
      {
        workflowId: 'my-run',
        workflowType: undefined,
        taskQueue: undefined,
        args: [{ orderId: 'o-1' }],
      },
      { entityRef: 'temporalworkflow:default/order-workflow' },
    );
  });

  it('asks for the task queue of an entity that names none', async () => {
    const { taskQueue, ...specWithoutQueue } = workflowEntity.spec!;
    expect(taskQueue).toBe('orders');
    const { api } = render(
      <StartWorkflowButton
        entity={{ ...workflowEntity, spec: specWithoutQueue }}
        workflowHref={href}
      />,
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Start workflow' }),
    );
    expect(screen.queryByRole('textbox', { name: /Workflow type/ })).toBeNull();
    const start = screen.getByRole('button', { name: 'Start' });
    expect(start).toBeDisabled();
    await userEvent.type(
      screen.getByRole('textbox', { name: /Task queue/ }),
      'jobs',
    );
    await userEvent.click(start);
    await waitFor(() =>
      expect(api.startWorkflow).toHaveBeenCalledWith(
        expect.objectContaining({
          workflowType: undefined,
          taskQueue: 'jobs',
        }),
        { entityRef: 'temporalworkflow:default/order-workflow' },
      ),
    );
  });

  it('asks for the type and the task queue of an entity whose source cannot be read', async () => {
    const { api } = render(
      <StartWorkflowButton
        entity={{ ...workflowEntity, spec: { owner: 'group:default/team-a' } }}
        workflowHref={href}
      />,
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Start workflow' }),
    );
    await userEvent.type(
      screen.getByRole('textbox', { name: /Workflow type/ }),
      'jobWorkflow',
    );
    await userEvent.type(
      screen.getByRole('textbox', { name: /Task queue/ }),
      'jobs',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Start' }));
    await waitFor(() =>
      expect(api.startWorkflow).toHaveBeenCalledWith(
        expect.objectContaining({
          workflowType: 'jobWorkflow',
          taskQueue: 'jobs',
        }),
        { entityRef: 'temporalworkflow:default/order-workflow' },
      ),
    );
  });

  it('asks for the type and the task queue on the Temporal page', async () => {
    const { api } = render(<StartWorkflowButton workflowHref={href} />);
    await userEvent.click(
      await screen.findByRole('button', { name: 'Start workflow' }),
    );
    const start = screen.getByRole('button', { name: 'Start' });
    expect(start).toBeDisabled();
    await userEvent.type(
      screen.getByRole('textbox', { name: /Workflow type/ }),
      'jobWorkflow',
    );
    await userEvent.type(
      screen.getByRole('textbox', { name: /Task queue/ }),
      'jobs',
    );
    await userEvent.click(start);
    await waitFor(() =>
      expect(api.startWorkflow).toHaveBeenCalledWith(
        expect.objectContaining({
          workflowType: 'jobWorkflow',
          taskQueue: 'jobs',
          args: [],
        }),
        { entityRef: undefined },
      ),
    );
  });

  it('is disabled without the start permission', async () => {
    render(
      <StartWorkflowButton entity={workflowEntity} workflowHref={href} />,
      {
        deny: ['temporal.workflow.start'],
      },
    );
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Start workflow' }),
      ).toBeDisabled(),
    );
    expect(
      screen.getByTitle(
        'You do not have permission to start this workflow (temporal.workflow.start)',
      ),
    ).toBeInTheDocument();
  });
});

describe('ControlActionButton', () => {
  it('runs a custom backend action and shows its result', async () => {
    const def = createTemporalControlActionDef({
      actionId: 'escalate',
      label: 'Escalate',
    });
    const reload = jest.fn();
    const Action = def.component;
    const { api } = render(
      <Action
        workflow={running}
        entity={entity}
        reload={reload}
        workflowHref={href}
      />,
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Escalate' }),
    );
    expect(
      await screen.findByTestId('workflow-action-result'),
    ).toHaveTextContent('ok');
    expect(api.runWorkflowAction).toHaveBeenCalledWith(
      ref,
      'escalate',
      undefined,
      { entityRef },
    );
    expect(reload).toHaveBeenCalled();
    expect(def.id).toBe('escalate');
  });

  it('is disabled when the action permission is denied on workflowEntityRef', async () => {
    const def = createTemporalControlActionDef({
      actionId: 'escalate',
      label: 'Escalate',
      permission: temporalWorkflowUpdatePermission,
    });
    const Action = def.component;
    render(
      <Action
        workflow={{
          ...running,
          workflowEntityRef: 'temporalworkflow:default/order-workflow',
        }}
        entity={entity}
        reload={jest.fn()}
        workflowHref={href}
      />,
      {
        deny: [
          {
            permission: 'temporal.workflow.update',
            resourceRef: 'temporalworkflow:default/order-workflow',
          },
        ],
      },
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Escalate' })).toBeDisabled(),
    );
    expect(
      screen.getByTitle(
        'You do not have permission to run this action (temporal.workflow.update)',
      ),
    ).toBeInTheDocument();
  });
});

describe('ScheduleControls', () => {
  const schedule = {
    namespace: 'default',
    scheduleId: 'nightly',
    workflowType: 'orderWorkflow',
    spec: ['every 1h'],
    paused: false,
    nextActionTimes: [],
    recentActions: [],
  };

  it('pauses a schedule after confirming, then reloads', async () => {
    const reload = jest.fn();
    const { api } = render(
      <ScheduleControls schedule={schedule} entity={entity} reload={reload} />,
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Pause' }));
    expect(screen.getByText('Pause this schedule?')).toBeInTheDocument();
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Pause' }),
    );
    await waitFor(() => expect(reload).toHaveBeenCalled());
    expect(api.runScheduleOperation).toHaveBeenCalledWith(
      { namespace: 'default', scheduleId: 'nightly' },
      'pause',
      undefined,
      { entityRef },
    );
  });

  it('sends the reason of a pause or a resume as the note', async () => {
    const { api } = render(
      <ScheduleControls
        schedule={schedule}
        entity={entity}
        reload={jest.fn()}
      />,
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Pause' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: /Reason/ }),
      'maintenance',
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Pause' }),
    );
    await waitFor(() =>
      expect(api.runScheduleOperation).toHaveBeenCalledWith(
        { namespace: 'default', scheduleId: 'nightly' },
        'pause',
        { note: 'maintenance' },
        { entityRef },
      ),
    );
  });

  it('asks for a reason of a resume, not of a run now', async () => {
    render(
      <ScheduleControls
        schedule={{ ...schedule, paused: true }}
        entity={entity}
        reload={jest.fn()}
      />,
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Resume' }),
    );
    expect(
      within(screen.getByRole('dialog')).getByRole('textbox', {
        name: /Reason/,
      }),
    ).toBeInTheDocument();
    await userEvent.click(
      within(screen.getByRole('dialog'))
        .getAllByRole('button', { name: 'Close' })
        .at(-1)!,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Run now' }));
    expect(
      within(screen.getByRole('dialog')).queryByRole('textbox'),
    ).toBeNull();
  });

  it('resumes a paused schedule and runs one now', async () => {
    const { api } = render(
      <ScheduleControls
        schedule={{ ...schedule, paused: true }}
        reload={jest.fn()}
      />,
    );
    expect(await screen.findByRole('button', { name: 'Resume' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Run now' }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Run now',
      }),
    );
    await waitFor(() =>
      expect(api.runScheduleOperation).toHaveBeenCalledWith(
        { namespace: 'default', scheduleId: 'nightly' },
        'trigger',
        undefined,
        { entityRef: undefined },
      ),
    );
  });

  it('is disabled without temporal.workflow.start', async () => {
    render(
      <ScheduleControls
        schedule={schedule}
        entity={entity}
        reload={jest.fn()}
      />,
      { deny: ['temporal.workflow.start'] },
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Run now' })).toBeDisabled(),
    );
    expect(
      screen.getByTitle(
        'You do not have permission to run this schedule (temporal.workflow.start)',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByTitle(
        'You do not have permission to pause this schedule (temporal.workflow.start)',
      ),
    ).toBeInTheDocument();
  });

  it('clears the delayed reload timer when unmounted', async () => {
    const reload = jest.fn();
    function Harness() {
      const [shown, setShown] = useState(true);
      return (
        <>
          <button type="button" onClick={() => setShown(false)}>
            Unmount controls
          </button>
          {shown && (
            <ScheduleControls
              schedule={schedule}
              entity={entity}
              reload={reload}
            />
          )}
        </>
      );
    }

    render(<Harness />);
    await userEvent.click(await screen.findByRole('button', { name: 'Pause' }));
    const confirm = within(screen.getByRole('dialog')).getByRole('button', {
      name: 'Pause',
    });

    jest.useFakeTimers();
    try {
      fireEvent.click(confirm);
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(reload).toHaveBeenCalledTimes(1);

      fireEvent.click(screen.getByRole('button', { name: 'Unmount controls' }));
      act(() => {
        jest.advanceTimersByTime(2000);
      });
      expect(reload).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('with temporal.control.enabled: false', () => {
  const disabled = { control: { enabled: false } };
  const schedule = {
    namespace: 'default',
    scheduleId: 'nightly',
    workflowType: 'orderWorkflow',
    spec: ['every 1h'],
    paused: false,
    nextActionTimes: [],
    recentActions: [],
  };
  const Escalate = createTemporalControlActionDef({
    actionId: 'escalate',
    label: 'Escalate',
  }).component;

  /** Renders the element after a marker and waits for the marker. */
  async function renderAll(element: JSX.Element, control: object) {
    const { api } = render(
      <>
        <p>rendered</p>
        {element}
      </>,
      { control },
    );
    expect(await screen.findByText('rendered')).toBeInTheDocument();
    return { api };
  }

  it.each([
    [
      'the operations of a running workflow',
      <WorkflowControls
        workflow={running}
        entity={entity}
        reload={jest.fn()}
        workflowHref={href}
      />,
    ],
    [
      'Rerun of a closed workflow',
      <WorkflowControls
        workflow={failedWorkflow}
        entity={entity}
        reload={jest.fn()}
        workflowHref={href}
      />,
    ],
    [
      'Start workflow on a TemporalWorkflow entity',
      <StartWorkflowButton entity={workflowEntity} workflowHref={href} />,
    ],
    [
      'Start workflow on the Temporal page',
      <StartWorkflowButton workflowHref={href} />,
    ],
    [
      'a custom action',
      <Escalate
        workflow={running}
        entity={entity}
        reload={jest.fn()}
        workflowHref={href}
      />,
    ],
    [
      'the schedule buttons',
      <ScheduleControls
        schedule={schedule}
        entity={entity}
        reload={jest.fn()}
      />,
    ],
  ])('shows no buttons for %s', async (_name, element) => {
    const { api } = await renderAll(element, disabled.control);
    expect(screen.queryAllByRole('button')).toEqual([]);
    for (const fn of Object.values(api)) expect(fn).not.toHaveBeenCalled();
  });

  it('shows them when enabled is true', async () => {
    await renderAll(
      <WorkflowControls
        workflow={running}
        entity={entity}
        reload={jest.fn()}
        workflowHref={href}
      />,
      { enabled: true },
    );
    expect(
      await screen.findByRole('button', { name: 'Cancel' }),
    ).toBeInTheDocument();
  });
});
