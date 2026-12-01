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

import { act, render, screen } from '@testing-library/react';
import type { NodeProps } from '@xyflow/react';
import type {
  WorkflowGraphNode,
  WorkflowNodeStatus,
} from '@kwkevinchan/backstage-plugin-temporal-common';
import { StepExtensionsProvider } from '../StepExtensionsContext';
import { StepNode, type StepFlowNode } from './StepNode';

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
});
