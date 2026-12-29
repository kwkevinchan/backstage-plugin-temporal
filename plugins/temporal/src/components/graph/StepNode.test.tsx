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

import { act, screen } from '@testing-library/react';
import type { NodeProps } from '@xyflow/react';
import type {
  WorkflowGraphNode,
  WorkflowNodeStatus,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import { StepDrawer } from '../StepDrawer';
import { StepExtensionsProvider } from '../StepExtensionsContext';
import { Bar } from '../timeline/TimelineRows';
import { TimelineTooltip } from '../timeline/TimelineTooltip';
import { StepNode, type StepFlowNode } from './StepNode';
import { render } from '../../__testUtils__/render';

jest.mock('@xyflow/react', () => ({
  Handle: () => null,
  Position: {
    Top: 'top',
    Bottom: 'bottom',
    Left: 'left',
    Right: 'right',
  },
}));

function makeNodeProps(
  step: WorkflowGraphNode,
  workflowRunning = true,
): NodeProps<StepFlowNode> {
  return {
    id: step.id,
    type: 'step',
    data: {
      step,
      selected: false,
      onSelect: jest.fn(),
      workflowRunning,
    },
    selected: false,
    isConnectable: false,
    zIndex: 0,
    positionAbsoluteX: 0,
    positionAbsoluteY: 0,
    dragging: false,
    deletable: false,
    selectable: false,
    draggable: false,
  };
}

describe('StepNode', () => {
  it('refreshes open deadline countdown text every 10 seconds and clears its timer on unmount', () => {
    jest.useFakeTimers();
    const base = Date.parse('2026-01-01T00:00:00Z');
    jest.setSystemTime(base);
    try {
      const step: WorkflowGraphNode = {
        id: 'timer-5',
        kind: 'timer',
        name: 'Timer 50s',
        status: 'Waiting',
        events: [],
        deadline: {
          time: new Date(base + 50_000).toISOString(),
          kind: 'fires',
        },
      };
      const { unmount } = render(<StepNode {...makeNodeProps(step)} />);
      expect(screen.getByText('Fires in 50s')).toBeInTheDocument();
      expect(jest.getTimerCount()).toBe(1);

      act(() => {
        jest.advanceTimersByTime(10_000);
      });
      expect(screen.getByText('Fires in 40s')).toBeInTheDocument();

      unmount();
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });

  it('does not start a countdown timer for closed steps', () => {
    jest.useFakeTimers();
    try {
      const step: WorkflowGraphNode = {
        id: 'timer-5',
        kind: 'timer',
        name: 'Timer 50s',
        status: 'Completed',
        events: [],
        deadline: {
          time: '2026-01-01T00:00:50Z',
          kind: 'fires',
        },
        startTime: '2026-01-01T00:00:00Z',
        endTime: '2026-01-01T00:00:50Z',
      };
      render(<StepNode {...makeNodeProps(step)} />);
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });

  function makeStep(
    status: WorkflowNodeStatus,
    extra: Partial<WorkflowGraphNode> = {},
  ): WorkflowGraphNode {
    return {
      id: 'step-1',
      kind: 'timer',
      name: 'Timer 50s',
      status,
      events: [],
      ...extra,
    };
  }

  // Terminated and Canceled are closed workflow statuses: graph.status is
  // not Running, so WorkflowGraph passes workflowRunning false.
  it.each(['Terminated', 'Canceled'] as const)(
    'does not pulse a Waiting step on a %s workflow',
    () => {
      render(<StepNode {...makeNodeProps(makeStep('Waiting'), false)} />);
      expect(screen.getByTestId('step-step-1')).toHaveAttribute(
        'data-active',
        'false',
      );
    },
  );

  it('does not pulse a step left Running or Retrying after the workflow closed', () => {
    for (const status of ['Running', 'Retrying'] as const) {
      const { unmount } = render(
        <StepNode {...makeNodeProps(makeStep(status), false)} />,
      );
      expect(screen.getByTestId('step-step-1')).toHaveAttribute(
        'data-active',
        'false',
      );
      unmount();
    }
  });

  it('pulses Running and Retrying steps while the workflow is running', () => {
    for (const status of ['Running', 'Retrying'] as const) {
      const { unmount } = render(
        <StepNode {...makeNodeProps(makeStep(status), true)} />,
      );
      expect(screen.getByTestId('step-step-1')).toHaveAttribute(
        'data-active',
        'true',
      );
      unmount();
    }
  });

  it('keeps a Waiting step dashed and not pulsing while the workflow is running', () => {
    render(<StepNode {...makeNodeProps(makeStep('Waiting'), true)} />);
    const node = screen.getByTestId('step-step-1');
    expect(node).toHaveAttribute('data-active', 'false');
    expect(node).toHaveAttribute('data-dashed', 'true');
  });

  it('passes active only while the workflow is running to a matching step extension', () => {
    const customStep = makeStep('Running', {
      id: 'custom-1',
      kind: 'activity',
      name: 'read_file',
    });
    const extension = {
      id: 'custom',
      matches: (s: { id: string }) => s.id === 'custom-1',
      renderNode: ({
        step,
        active,
      }: {
        step: { id: string };
        active: boolean;
      }) => (
        <button
          type="button"
          data-testid={`step-${step.id}`}
          data-active={active}
        >
          custom
        </button>
      ),
    };
    const { unmount } = render(
      <StepExtensionsProvider value={[extension]}>
        <StepNode {...makeNodeProps(customStep, true)} />
      </StepExtensionsProvider>,
    );
    expect(screen.getByTestId('step-custom-1')).toHaveAttribute(
      'data-active',
      'true',
    );
    unmount();
    render(
      <StepExtensionsProvider value={[extension]}>
        <StepNode {...makeNodeProps(customStep, false)} />
      </StepExtensionsProvider>,
    );
    expect(screen.getByTestId('step-custom-1')).toHaveAttribute(
      'data-active',
      'false',
    );
  });

  it('applies stepStatus tone and label overrides from a matching extension and preserves defaults otherwise', () => {
    const signalStep = makeStep('Completed', {
      id: 'sig-reject',
      kind: 'signal',
      name: 'reject',
    });
    const otherStep = makeStep('Completed', {
      id: 'sig-other',
      kind: 'signal',
      name: 'notify',
    });
    const approvalConfig = { rejectName: 'reject' };
    const extension = {
      id: 'semantic-status',
      matches: (s: WorkflowGraphNode) => s.kind === 'signal',
      useWorkflowData: () => approvalConfig,
      stepStatus: (
        s: WorkflowGraphNode,
        ctx?: { data?: unknown },
      ): { tone: 'danger'; label: string } | undefined => {
        const cfg = ctx?.data as { rejectName?: string } | undefined;
        if (s.name === cfg?.rejectName) {
          return { tone: 'danger', label: 'Rejected' };
        }
        return undefined;
      },
    };

    render(
      <StepExtensionsProvider
        value={[extension]}
        context={{
          workflow: {
            namespace: 'default',
            workflowType: 'deployWorkflow',
            workflowId: 'wf-1',
            runId: 'run-1',
          },
        }}
      >
        <StepNode {...makeNodeProps(signalStep, false)} />
        <StepNode {...makeNodeProps(otherStep, false)} />
      </StepExtensionsProvider>,
    );

    const rejectNode = screen.getByTestId('step-sig-reject');
    expect(rejectNode.className).toContain('tp-tone-danger');
    expect(rejectNode).toHaveTextContent('Rejected · Signal');
    expect(rejectNode).toHaveAttribute('aria-label', 'reject, Rejected');

    const otherNode = screen.getByTestId('step-sig-other');
    expect(otherNode.className).toContain('tp-tone-success');
    expect(otherNode).toHaveTextContent('Completed · Signal');
  });

  it('applies stepStatus tone and label overrides in StepDrawer, Timeline Bar, and TimelineTooltip', () => {
    const rejectStep = makeStep('Completed', {
      id: 'sig-reject',
      kind: 'signal',
      name: 'reject',
      startTime: '2026-01-01T00:00:10Z',
    });
    const extension = {
      id: 'semantic-status',
      matches: (s: WorkflowGraphNode) => s.kind === 'signal',
      stepStatus: (s: WorkflowGraphNode) =>
        s.name === 'reject'
          ? { tone: 'danger' as const, label: 'Rejected' }
          : undefined,
    };
    const row = {
      id: rejectStep.id,
      node: rejectStep,
      shape: 'point' as const,
      at: Date.parse('2026-01-01T00:00:10Z'),
      span: {
        start: Date.parse('2026-01-01T00:00:10Z'),
        end: Date.parse('2026-01-01T00:00:10Z'),
      },
      tone: 'success' as const,
      open: false,
      dashed: false,
      retries: 0,
    };

    render(
      <StepExtensionsProvider value={[extension]}>
        <StepDrawer
          step={rejectStep}
          nodes={[rejectStep]}
          workflowRef={{
            namespace: 'default',
            workflowId: 'wf-1',
            runId: 'run-1',
          }}
          workflowHref={() => '#'}
          onClose={jest.fn()}
          onSelectStep={jest.fn()}
        />
        <Bar
          row={row}
          win={{
            start: Date.parse('2026-01-01T00:00:00Z'),
            end: Date.parse('2026-01-01T00:01:00Z'),
          }}
          selected={false}
          onSelect={jest.fn()}
          onHover={jest.fn()}
          onLeave={jest.fn()}
        />
        <TimelineTooltip row={row} x={0} y={0} above={false} />
      </StepExtensionsProvider>,
    );

    const drawer = screen.getByTestId('step-drawer');
    expect(drawer).toHaveTextContent('Rejected');
    expect(drawer.querySelector('.tp-tone-danger')).not.toBeNull();

    const bar = screen.getByTestId('timeline-bar-sig-reject');
    expect(bar).toHaveAttribute('data-tone', 'danger');
    expect(bar.className).toContain('tp-tone-danger');
    expect(bar).toHaveAttribute('aria-label', 'reject, Rejected');

    const tooltip = screen.getByTestId('timeline-tooltip');
    expect(tooltip).toHaveTextContent('Rejected');
  });
});
