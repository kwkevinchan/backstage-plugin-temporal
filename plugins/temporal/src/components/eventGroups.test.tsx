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
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  renderInTestApp,
  TestApiProvider,
  mockApis,
} from '@backstage/test-utils';
import { coreExtensionData } from '@backstage/frontend-plugin-api';
import {
  createExtensionTester,
  renderInTestApp as renderInNewApp,
} from '@backstage/frontend-test-utils';
import { EntityProvider } from '@backstage/plugin-catalog-react';
import { permissionApiRef } from '@backstage/plugin-permission-react';
import type { WorkflowGraphResponse } from '@kwkevinchan/backstage-plugin-temporal-common';
import { temporalApiRef } from '@kwkevinchan/backstage-plugin-temporal-react';
import temporalPlugin from '../alpha';
import { EntityTemporalContentPage } from './EntityTemporalContent';
import { WorkflowGraph } from './graph/WorkflowGraph';
import { groupHues } from './graph/eventGroups';
import type { GroupViews } from './graph/eventGroups';
import { entity, failedWorkflow, mockTemporalApi } from '../testData';
import { agentGraph } from '../testGraphs/agentGraph';
import { codecLoopGraph } from '../testGraphs/codecLoopGraph';
import { loopGraph } from '../testGraphs/loopGraph';
import { parallelGraph } from '../testGraphs/parallelGraph';

const PATH = '/namespaces/default/workflows/groups-1/runs/run-1';

function groupApi(graph: WorkflowGraphResponse) {
  const api = mockTemporalApi();
  const start = graph.nodes.find(n => n.kind === 'workflowStarted');
  const end = graph.nodes.find(n => n.kind === 'workflowClosed');
  api.getWorkflow.mockResolvedValue({
    ...failedWorkflow,
    status: 'Completed',
    workflowId: 'groups-1',
    runId: 'run-1',
    startTime: start?.startTime ?? start?.endTime,
    closeTime: end?.endTime ?? end?.startTime,
    failure: undefined,
    pendingActivities: [],
  });
  api.getWorkflowGraph.mockResolvedValue(graph);
  return api;
}

function render(graph: WorkflowGraphResponse) {
  const api = groupApi(graph);
  return renderInTestApp(
    <TestApiProvider
      apis={[
        [temporalApiRef, api],
        [permissionApiRef, mockApis.permission()],
      ]}
    >
      <EntityProvider entity={entity}>
        <EntityTemporalContentPage />
      </EntityProvider>
    </TestApiProvider>,
    { routeEntries: [PATH] },
  );
}

/** The graph without any event group, as from a run without them. */
function withoutGroups(graph: WorkflowGraphResponse): WorkflowGraphResponse {
  const { eventGroups: _groups, ...rest } = graph;
  return {
    ...rest,
    nodes: graph.nodes.map(({ groups: _g, ...node }) => node),
  };
}

const graphButtons = () =>
  within(screen.getByTestId('workflow-graph'))
    .getAllByRole('button')
    .map(b => b.getAttribute('aria-label'))
    .filter(label => label && !/zoom|fit view/i.test(label));

const roundKey = (n: number) => `label:loop:draft-review:${n}`;

describe('event groups on the workflow page', () => {
  it('draws the loop as a frame with its rounds collapsed, ×3', async () => {
    await render(loopGraph);
    const loop = await screen.findByTestId(
      'group-frame-label:loop:draft-review',
    );
    const title = within(loop).getByRole('button', { expanded: true });
    expect(title).toHaveTextContent('Loop draft-review×3');
    expect(within(loop).getByTestId('group-facts')).toHaveTextContent(
      /^Completed · \d+s$/,
    );
    // The rounds are a row of collapsed boxes with their steps counted.
    for (const n of [1, 2, 3]) {
      const round = screen.getByTestId(`group-${roundKey(n)}`);
      expect(round).toHaveAttribute('aria-expanded', 'false');
      expect(round).toHaveTextContent(`draft-review · round ${n}`);
      expect(round).toHaveTextContent(/Completed · \ds · 3 steps/);
    }
    // A collapsed box is a stop of the Tab key itself, so the view can follow
    // it to a box that is out of sight.
    expect(
      screen.getByTestId(`group-${roundKey(1)}`).closest('.react-flow__node'),
    ).toHaveAttribute('tabindex', '0');
    expect(screen.queryByTestId('step-activity-5')).not.toBeInTheDocument();
    // A group of one step, and the group of the signal handler with a
    // button to the signal.
    expect(screen.getByTestId('group-frame-label:wrap-up')).toBeInTheDocument();
    const signal = screen.getByTestId('group-frame-event:29');
    expect(signal).toHaveAttribute('data-kind', 'event');
    expect(signal).toHaveTextContent('hint (29)');
    // Inside the graph, clicks are plain events, as in the loop tests.
    fireEvent.click(
      within(signal).getByRole('button', {
        name: 'Show the signal that started this group',
      }),
    );
    expect(await screen.findByTestId('step-drawer')).toHaveTextContent('hint');
  });

  it('expands and collapses a group from the graph, with the keyboard too', async () => {
    await render(loopGraph);
    const round = await screen.findByTestId(`group-${roundKey(2)}`);
    fireEvent.click(round);
    const frame = await screen.findByTestId(`group-frame-${roundKey(2)}`);
    expect(screen.getByTestId('step-activity-22')).toBeInTheDocument();
    expect(screen.getByTestId('step-activity-43')).toBeInTheDocument();
    // The step of the signal ran between the steps of the round: it stays
    // out of the round's frame, in its own group.
    expect(screen.getByTestId('step-activity-33')).toBeInTheDocument();
    // The view goes to the group the user opened; only a group picked in
    // the tab is marked.
    expect(screen.getByTestId('workflow-graph')).toHaveAttribute(
      'data-focus',
      `group:${roundKey(2)}`,
    );
    expect(frame).toHaveAttribute('data-focused', 'false');
    // A frame is not a stop of the Tab key; its buttons are. Panning to it
    // would centre on the whole frame, not on its title bar.
    expect(frame.closest('.react-flow__node')).not.toHaveAttribute('tabindex');

    // Collapsing the loop hides every round in it.
    const collapse = within(
      screen.getByTestId('group-frame-label:loop:draft-review'),
    ).getByRole('button', { name: /^Collapse Event group Loop draft-review/ });
    collapse.focus();
    await userEvent.keyboard('{Enter}');
    const loop = await screen.findByTestId('group-label:loop:draft-review');
    expect(screen.getByTestId('workflow-graph')).toHaveAttribute(
      'data-focus',
      'group:label:loop:draft-review',
    );
    expect(loop).toHaveAttribute('data-selected', 'false');
    expect(loop).toHaveAccessibleName(
      /^Event group Loop draft-review, 3 groups, completed, \d+s, 9 steps, collapsed$/,
    );
    expect(
      screen.queryByTestId(`group-${roundKey(1)}`),
    ).not.toBeInTheDocument();
    expect(screen.queryByTestId('step-activity-22')).not.toBeInTheDocument();
    loop.focus();
    await userEvent.keyboard('{Enter}');
    await screen.findByTestId('group-frame-label:loop:draft-review');
    // The round opened before is open again.
    expect(
      screen.getByTestId(`group-frame-${roundKey(2)}`),
    ).toBeInTheDocument();
  });

  it('shows extension summaries on event group frames and collapsed boxes', async () => {
    const ext = {
      id: 'summary-ext',
      matches: (s: WorkflowGraphResponse['nodes'][number]) =>
        s.name === 'invokeModel',
      renderNode: ({
        step,
        onSelect,
      }: {
        step: WorkflowGraphResponse['nodes'][number];
        onSelect: (id: string) => void;
      }) => (
        <button
          type="button"
          data-testid={`step-${step.id}`}
          aria-label={`Custom step ${step.id}`}
          onClick={() => onSelect(step.id)}
        >
          custom:{step.id}
        </button>
      ),
      eventGroupSummary: (g: { key: string }) => {
        if (g.key === 'label:loop:agent') return 'total summary';
        if (g.key === 'label:loop:agent:1') return 'round 1 summary';
        return undefined;
      },
    };
    const api = groupApi(agentGraph);
    await renderInTestApp(
      <TestApiProvider
        apis={[
          [temporalApiRef, api],
          [permissionApiRef, mockApis.permission()],
        ]}
      >
        <EntityProvider entity={entity}>
          <EntityTemporalContentPage stepExtensions={[ext]} />
        </EntityProvider>
      </TestApiProvider>,
      { routeEntries: [PATH] },
    );
    const loop = await screen.findByTestId('group-frame-label:loop:agent');
    expect(within(loop).getByTestId('group-facts')).toHaveTextContent(
      /Completed · .* · total summary$/,
    );
    const round = screen.getByTestId('group-label:loop:agent:1');
    expect(round).toHaveTextContent('round 1 summary');
    fireEvent.click(round);
    const frame = await screen.findByTestId('group-frame-label:loop:agent:1');
    expect(frame).toHaveTextContent('round 1 summary');
    expect(
      screen
        .getAllByRole('button')
        .filter(b => /^Custom step/.test(b.getAttribute('aria-label') ?? '')),
    ).toHaveLength(3);
  });

  it('labels the steps of groups that share steps with another frame', async () => {
    await render(parallelGraph);
    await screen.findByTestId('group-frame-label:par:a');
    expect(screen.getByTestId('group-frame-label:par:b')).toBeInTheDocument();
    expect(
      screen.getByTestId('group-frame-label:par:a:sub'),
    ).toBeInTheDocument();
    // Tag X shares a step with Parallel A without being inside it.
    expect(
      screen.queryByTestId('group-frame-label:tag:x'),
    ).not.toBeInTheDocument();
    expect(
      screen.getByTestId('group-tag-activity-52#groups'),
    ).toHaveTextContent('Tag X');
    // The tab says how the graph shows each group.
    await userEvent.click(screen.getByRole('tab', { name: 'Event Groups' }));
    expect(
      await screen.findByTestId('group-row-note-label:tag:x'),
    ).toHaveTextContent('Labels on its steps in the graph');
    expect(
      screen.queryByTestId('group-row-note-label:par:a'),
    ).not.toBeInTheDocument();
  });

  it('says when a group the user expands has no room, until the next press', async () => {
    // 40 groups of 10 steps; 30 of them opened by the user hold 300 boxes.
    const count = 400;
    const ids = [
      'start',
      ...Array.from({ length: count }, (_, i) => `a${i + 1}`),
      'end',
    ];
    const big: WorkflowGraphResponse = {
      status: 'Completed',
      nodes: ids.map(id => ({
        id,
        kind: 'activity' as const,
        name: id,
        status: 'Completed' as const,
        events: [],
      })),
      edges: ids
        .slice(1)
        .map((id, i) => ({ id: `e${i}`, source: ids[i], target: id })),
      completedSteps: count,
      totalSteps: count,
      truncated: false,
      eventGroups: Array.from({ length: 40 }, (_, g) => ({
        key: `label:g${g}`,
        kind: 'label' as const,
        id: `g${g}`,
        name: `Group ${g}`,
        nodeIds: Array.from({ length: 10 }, (__, j) => `a${g * 10 + j + 1}`),
        children: [],
        status: 'Completed' as const,
      })),
    };
    const changes: [string, boolean | undefined][] = [];
    function Graph() {
      const [views, setViews] = useState<GroupViews>(
        Object.fromEntries(
          Array.from({ length: 30 }, (_, g) => [`label:g${g}`, true]),
        ),
      );
      return (
        <WorkflowGraph
          graph={big}
          onSelect={() => {}}
          groupViews={views}
          onGroupViewChange={(key, expanded) => {
            changes.push([key, expanded]);
            setViews(({ [key]: _old, ...rest }) =>
              expanded === undefined ? rest : { ...rest, [key]: expanded },
            );
          }}
        />
      );
    }
    await renderInTestApp(<Graph />);
    // Each press lays out 300 boxes in frames: slow on a busy machine.
    const slow = { timeout: 15_000 };
    const box = await screen.findByTestId('group-label:g35', {}, slow);
    fireEvent.click(box);
    expect(
      await screen.findByTestId('group-notice', {}, slow),
    ).toHaveTextContent(
      '“Group 35” could not be expanded: the groups you expanded already hold 300 boxes.',
    );
    // The request is dropped: it holds no place.
    expect(changes).toEqual([
      ['label:g35', true],
      ['label:g35', undefined],
    ]);
    // Pressing the graph clears the line; pressing the group again shows it
    // again.
    fireEvent.pointerDown(screen.getByTestId('workflow-graph'));
    expect(screen.queryByTestId('group-notice')).not.toBeInTheDocument();
    fireEvent.pointerDown(screen.getByTestId('group-label:g35'));
    fireEvent.click(screen.getByTestId('group-label:g35'));
    expect(
      await screen.findByTestId('group-notice', {}, slow),
    ).toBeInTheDocument();
  }, 60_000);

  it('brings the box of a step selected in a collapsed group into view', async () => {
    await renderInTestApp(
      <WorkflowGraph
        graph={loopGraph}
        selectedId="activity-22"
        onSelect={() => {}}
      />,
    );
    const round = await screen.findByTestId(`group-${roundKey(2)}`);
    expect(round).toHaveAttribute('data-selected', 'true');
    expect(round).toHaveAccessibleName(/, has the selected step$/);
    expect(screen.getByTestId('workflow-graph')).toHaveAttribute(
      'data-focus',
      `group:${roundKey(2)}`,
    );
  });

  it('draws the frame of a signal group in place of the signal', async () => {
    await render(loopGraph);
    const frame = await screen.findByTestId('group-frame-event:29');
    // The frame stands for the signal: no box of its own.
    expect(screen.queryByTestId('step-signal-29')).not.toBeInTheDocument();
    expect(
      document.querySelector(
        '[data-testid^="rf__edge-"][data-testid*="signal-29"]',
      ),
    ).toBeNull();
    expect(frame).toHaveAttribute('data-selected', 'false');
    const collapse = within(frame).getByRole('button', {
      name: /^Collapse Event group of a signal hint \(29\)/,
    });
    const source = within(frame).getByRole('button', {
      name: 'Show the signal that started this group',
    });
    expect(source).toHaveAttribute('aria-pressed', 'false');
    // After the button that collapses the frame, with the keyboard too.
    expect(
      collapse.compareDocumentPosition(source) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    source.focus();
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByTestId('step-drawer')).toHaveTextContent('hint');
    expect(frame).toHaveAttribute('data-selected', 'true');
    expect(source).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('workflow-graph')).toHaveAttribute(
      'data-focus',
      'group:event:29',
    );

    // Collapsed, the group is a box and the signal is drawn again, still
    // selected; expanded again, the frame is.
    fireEvent.click(collapse);
    const signal = await screen.findByTestId('step-signal-29');
    expect(signal).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('step-drawer')).toHaveTextContent('hint');
    fireEvent.click(screen.getByTestId('group-event:29'));
    const open = await screen.findByTestId('group-frame-event:29');
    expect(screen.queryByTestId('step-signal-29')).not.toBeInTheDocument();
    expect(open).toHaveAttribute('data-selected', 'true');
    expect(screen.getByTestId('step-drawer')).toHaveTextContent('hint');

    // The other views still list the signal.
    await userEvent.click(screen.getByRole('tab', { name: 'Timeline' }));
    expect(
      await screen.findByTestId('timeline-bar-signal-29'),
    ).toBeInTheDocument();
  });

  it('selects the frame of a signal group for the signal selected from the start', async () => {
    const selected: (string | undefined)[] = [];
    await renderInTestApp(
      <WorkflowGraph
        graph={loopGraph}
        selectedId="signal-29"
        onSelect={id => selected.push(id)}
      />,
    );
    const frame = await screen.findByTestId('group-frame-event:29');
    expect(frame).toHaveAttribute('data-selected', 'true');
    expect(screen.queryByTestId('step-signal-29')).not.toBeInTheDocument();
    expect(screen.getByTestId('workflow-graph')).toHaveAttribute(
      'data-focus',
      'group:event:29',
    );
    fireEvent.click(
      within(frame).getByRole('button', {
        name: 'Show the signal that started this group',
      }),
    );
    expect(selected).toEqual(['signal-29']);
  });

  it('names what the buttons of a frame do, by the step that started it', async () => {
    // The loop with the signal as a failed update, and a group started by
    // the start of the run.
    const update: WorkflowGraphResponse = {
      ...loopGraph,
      nodes: loopGraph.nodes.map(n =>
        n.id === 'signal-29' ? { ...n, kind: 'update', status: 'Failed' } : n,
      ),
      eventGroups: [
        ...loopGraph.eventGroups!.map(g =>
          g.key === 'event:29'
            ? { ...g, key: 'update:u1', kind: 'update' as const }
            : g,
        ),
      ],
    };
    const { unmount } = await renderInTestApp(
      <WorkflowGraph graph={update} onSelect={() => {}} />,
    );
    // A failed update stays a box of its own, with its status.
    expect(await screen.findByTestId('step-signal-29')).toHaveAttribute(
      'data-status',
      'Failed',
    );
    const frame = screen.getByTestId('group-frame-update:u1');
    expect(frame).not.toHaveAttribute('data-selected', 'true');
    expect(
      within(frame).getByRole('button', {
        name: 'Show the update that started this group',
      }),
    ).not.toHaveAttribute('aria-pressed');
    unmount();

    const started: WorkflowGraphResponse = {
      ...loopGraph,
      eventGroups: loopGraph.eventGroups!.map(g =>
        g.key === 'label:wrap-up'
          ? {
              ...g,
              key: 'event:1',
              kind: 'event' as const,
              sourceNodeId: 'start',
            }
          : g,
      ),
    };
    const second = await renderInTestApp(
      <WorkflowGraph graph={started} onSelect={() => {}} />,
    );
    expect(await screen.findByTestId('step-start')).toBeInTheDocument();
    expect(
      within(screen.getByTestId('group-frame-event:1')).getByRole('button', {
        name: 'Show the event that started this group',
      }),
    ).toBeInTheDocument();
    // The frame of the signal stands for it: its name says that it only
    // collapses the frame.
    const hint = within(screen.getByTestId('group-frame-event:29'));
    const collapse = hint.getByRole('button', { name: /^Collapse / });
    expect(collapse).toHaveAccessibleName(
      /\. The next button shows the signal$/,
    );
    expect(collapse).toHaveAttribute(
      'title',
      'Collapse. The button at the end of the title bar shows the signal.',
    );
    second.unmount();
  });

  it('shows the ID of a group whose label is encoded, with a note', async () => {
    await render(codecLoopGraph);
    const loop = await screen.findByTestId(
      'group-frame-label:loop:draft-review',
    );
    expect(loop).toHaveTextContent('loop:draft-review');
    expect(within(loop).getByTestId('group-label-unreadable')).toHaveAttribute(
      'title',
      expect.stringContaining('payload codec'),
    );
  });

  it('says when the backend left out event groups', async () => {
    await render({ ...loopGraph, eventGroupsTruncated: true });
    expect(
      await screen.findByText(
        'The run has more event groups than the backend reads; some groups are left out.',
      ),
    ).toBeInTheDocument();
  });

  it('draws a run without event groups as before', async () => {
    const plain = withoutGroups(loopGraph);
    await render(plain);
    await screen.findByTestId('step-activity-5');
    // Every step that is not internal, and nothing else.
    expect(graphButtons()).toHaveLength(
      plain.nodes.filter(n => !n.internal).length,
    );
    expect(document.querySelector('[data-testid^="group-"]')).toBeNull();
    expect(
      screen.queryByRole('tab', { name: 'Event Groups' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/more event groups/)).not.toBeInTheDocument();
  });

  it('draws the arrows into frames around the frames, styled as before', async () => {
    // The wrap-up step runs: the arrow into its frame moves.
    const running: WorkflowGraphResponse = {
      ...loopGraph,
      status: 'Running',
      nodes: loopGraph.nodes.map(n =>
        n.id === 'activity-66' ? { ...n, status: 'Running' } : n,
      ),
    };
    const { unmount } = await renderInTestApp(
      <WorkflowGraph graph={running} onSelect={() => {}} />,
    );
    const into = await screen.findByTestId(
      `rf__edge-group:${roundKey(3)}->activity-66`,
    );
    expect(into).toHaveClass('react-flow__edge-frameEdge', 'animated');
    expect(into.getAttribute('class')).toMatch(/tp-edge-active/);
    // It turns outside the frame of the step, then goes straight into it.
    const d = into.querySelector('path')!.getAttribute('d')!;
    const end = d.match(/L(-?[\d.]+) (-?[\d.]+)$/)!;
    const before = d
      .slice(0, -end[0].length)
      .match(/(-?[\d.]+)[ ,](-?[\d.]+)$/)!;
    expect(Number(before[2])).toBe(Number(end[2]));
    expect(Number(end[1]) - Number(before[1])).toBeGreaterThan(20);
    unmount();

    // Extension-supplied edges in an open round keep their own style.
    const customExt = {
      id: 'test-links',
      matches: () => false,
      extraEdges: (nodes: typeof agentGraph.nodes) =>
        nodes
          .filter(n => n.id === 'activity-17')
          .map(n => ({
            id: `activity-11->${n.id}`,
            source: 'activity-11',
            target: n.id,
            className: 'custom-extra-edge',
          })),
    };
    await renderInTestApp(
      <WorkflowGraph
        graph={agentGraph}
        onSelect={() => {}}
        groupViews={{ 'label:loop:agent:1': true }}
        stepExtensions={[customExt]}
      />,
    );
    const customEdge = document.querySelector('.custom-extra-edge')!;
    expect(customEdge).toHaveClass('react-flow__edge-frameEdge');
    expect(customEdge.getAttribute('class')).toMatch(/tp-edge-custom/);
  });

  it('colors arrows by the kind of the step they lead to', async () => {
    const { unmount } = await renderInTestApp(
      <WorkflowGraph graph={withoutGroups(loopGraph)} onSelect={() => {}} />,
    );
    const cls = (id: string) =>
      screen.getByTestId(`rf__edge-${id}`).getAttribute('class') ?? '';
    expect(cls('start->activity-5')).toMatch(/tp-edge-kind-activity/);
    expect(cls('activity-5->timer-11')).toMatch(/tp-edge-kind-timer/);
    expect(cls('activity-22->signal-29')).toMatch(/tp-edge-kind-message/);
    expect(cls('activity-72->end')).not.toMatch(/tp-edge-kind-/);
    unmount();
  });

  it('keeps the kind class off a label group and on a signal group', async () => {
    // Default layout: the loop frame is open, its rounds are collapsed.
    // An arrow into a collapsed round (a label group) stays gray. The
    // wrap-up step sits after the loop, so the arrow out of the last
    // round is a label-group endpoint on the source side only.
    const { unmount } = await renderInTestApp(
      <WorkflowGraph graph={loopGraph} onSelect={() => {}} />,
    );
    const edges = [...document.querySelectorAll('[data-testid^="rf__edge-"]')];
    const intoRound = edges.find(el =>
      /rf__edge-.*->group:label:loop:draft-review:/.test(
        el.getAttribute('data-testid') ?? '',
      ),
    );
    expect(intoRound).toBeTruthy();
    expect(intoRound!.getAttribute('class')).not.toMatch(/tp-edge-kind-/);
    unmount();
  });

  it('gives each outermost group a color, the same for the groups inside', async () => {
    const hues = () =>
      Object.fromEntries(
        [...document.querySelectorAll('[data-hue]')]
          .filter(e => e.closest('[data-testid="workflow-graph"]'))
          .map(e => [
            e.getAttribute('data-testid'),
            e.getAttribute('data-hue'),
          ]),
      );
    const { unmount } = await renderInTestApp(
      <WorkflowGraph graph={loopGraph} onSelect={() => {}} />,
    );
    const first = hues();
    expect(first).toEqual({
      'group-frame-label:loop:draft-review': '1',
      [`group-${roundKey(1)}`]: '1',
      [`group-${roundKey(2)}`]: '1',
      [`group-${roundKey(3)}`]: '1',
      // The group of the signal handler has the color of messages.
      'group-frame-event:29': 'message',
      // The next outermost group has the next color.
      'group-frame-label:wrap-up': '2',
    });
    unmount();
    // The same run, drawn again: the same colors.
    await renderInTestApp(
      <WorkflowGraph graph={loopGraph} onSelect={() => {}} />,
    );
    expect(hues()).toEqual(first);
  });

  it('gives the label of a group without a box its color', async () => {
    await renderInTestApp(
      <WorkflowGraph graph={parallelGraph} onSelect={() => {}} />,
    );
    // Tag X shares a step with Parallel A: a label, in the color of its
    // first group.
    const tag = await screen.findByTestId('group-tag-activity-52#groups');
    expect(tag).toHaveTextContent(/^Tag X/);
    expect(tag.getAttribute('data-hue')).toBe(
      String(groupHues(parallelGraph.eventGroups).get('label:tag:x')),
    );
  });

  it('takes the colors in turn, the fifth group the first one again', async () => {
    const t = (n: number) =>
      new Date(Date.UTC(2026, 0, 1, 0, 0, n)).toISOString();
    const ids = ['start', ...Array.from({ length: 7 }, (_, i) => `a${i}`)];
    const graph: WorkflowGraphResponse = {
      status: 'Completed',
      nodes: ids.map((id, i) => ({
        id,
        kind: i === 0 ? 'workflowStarted' : 'activity',
        name: id,
        status: 'Completed',
        startTime: t(i),
        endTime: t(i + 1),
        events: [],
      })),
      edges: ids.slice(1).map((id, i) => ({
        id: `${ids[i]}->${id}`,
        source: ids[i],
        target: id,
      })),
      completedSteps: 7,
      totalSteps: 7,
      truncated: false,
      eventGroups: Array.from({ length: 7 }, (_, i) => ({
        key: `label:g${i}`,
        kind: 'label' as const,
        id: `g${i}`,
        name: `Group ${i}`,
        nodeIds: [`a${i}`],
        children: [],
        status: 'Completed' as const,
        startTime: t(i + 1),
        endTime: t(i + 2),
      })),
    };
    await renderInTestApp(<WorkflowGraph graph={graph} onSelect={() => {}} />);
    expect(
      Array.from({ length: 7 }, (_, i) =>
        screen.getByTestId(`group-frame-label:g${i}`).getAttribute('data-hue'),
      ),
    ).toEqual(['1', '2', '3', '4', '1', '2', '3']);
  });

  it('shows the color of each group in the tab and the timeline', async () => {
    await render(loopGraph);
    await userEvent.click(
      await screen.findByRole('tab', { name: 'Event Groups' }),
    );
    const dot = (row: HTMLElement) =>
      row.querySelector('[data-hue]')?.getAttribute('data-hue');
    expect(
      dot(await screen.findByTestId('group-row-label:loop:draft-review')),
    ).toBe('1');
    expect(dot(screen.getByTestId(`group-row-${roundKey(2)}`))).toBe('1');
    expect(dot(screen.getByTestId('group-row-event:29'))).toBe('message');
    expect(dot(screen.getByTestId('group-row-label:wrap-up'))).toBe('2');
    await userEvent.click(screen.getByRole('tab', { name: 'Timeline' }));
    expect(dot(await screen.findByTestId('timeline-group-label:wrap-up'))).toBe(
      '2',
    );
    expect(dot(screen.getByTestId(`timeline-group-${roundKey(1)}`))).toBe('1');
  });

  it('lists the groups in the Event Groups tab and shows one in the graph', async () => {
    await render(loopGraph);
    await userEvent.click(
      await screen.findByRole('tab', { name: 'Event Groups' }),
    );
    const table = await screen.findByRole('grid', { name: 'Event groups' });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(
      rows.map(r => r.querySelector('[data-group-level]')?.textContent),
    ).toEqual([
      'Loop draft-review',
      'draft-review · round 1',
      'draft-review · round 2',
      'draft-review · round 3',
      'hint (29)',
      'Wrap-up',
    ]);
    expect(
      rows.map(r =>
        r.querySelector('[data-group-level]')?.getAttribute('data-group-level'),
      ),
    ).toEqual(['0', '1', '1', '1', '0', '0']);
    expect(rows[0]).toHaveTextContent(/^Loop draft-reviewLabelCompleted93/);
    expect(rows[4]).toHaveTextContent(/^hint \(29\)SignalCompleted1/);

    // A round opens in the graph and is brought into view.
    await userEvent.click(within(rows[2]).getByText('draft-review · round 2'));
    const frame = await screen.findByTestId(`group-frame-${roundKey(2)}`);
    await waitFor(() => expect(frame).toHaveAttribute('data-focused', 'true'));
    expect(screen.getByTestId('step-activity-22')).toBeInTheDocument();
    // Pressing the graph clears the mark.
    fireEvent.pointerDown(screen.getByTestId('workflow-graph'));
    await waitFor(() => expect(frame).toHaveAttribute('data-focused', 'false'));
  });

  it('opens the groups of a step picked in the Steps tab', async () => {
    await render(loopGraph);
    await screen.findByTestId(`group-${roundKey(3)}`);
    await userEvent.click(screen.getByRole('tab', { name: 'Steps' }));
    const steps = await screen.findAllByText('review');
    await userEvent.click(steps[steps.length - 1]);
    await screen.findByTestId(`group-frame-${roundKey(3)}`);
    expect(screen.getByTestId('step-activity-60')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('groups the timeline by event group, indented, rounds collapsed', async () => {
    await render(loopGraph);
    await userEvent.click(await screen.findByRole('tab', { name: 'Timeline' }));
    const loop = await screen.findByTestId(
      'timeline-group-label:loop:draft-review',
    );
    expect(within(loop).getByRole('button')).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(loop).toHaveTextContent('Loop draft-review ×3');
    const round = screen.getByTestId(`timeline-group-${roundKey(1)}`);
    expect(within(round).getByRole('button')).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(round).toHaveTextContent('draft-review · round 1 · 3 steps');
    expect(screen.queryByTestId('timeline-bar-activity-5')).toBeNull();
    await userEvent.click(within(round).getByRole('button'));
    expect(screen.getByTestId('timeline-bar-activity-5')).toBeInTheDocument();
    // Collapse all, expand all.
    await userEvent.click(
      screen.getByRole('button', { name: 'Collapse groups' }),
    );
    expect(screen.queryByTestId(`timeline-group-${roundKey(1)}`)).toBeNull();
    await userEvent.click(
      screen.getByRole('button', { name: 'Expand groups' }),
    );
    expect(screen.getByTestId('timeline-bar-activity-60')).toBeInTheDocument();
  });

  it('shows the groups in the new frontend system too', async () => {
    for (const id of ['entity-content:temporal', 'page:temporal']) {
      const element = createExtensionTester(
        temporalPlugin.getExtension(id as 'page:temporal'),
      ).get(coreExtensionData.reactElement);
      const { unmount } = renderInNewApp(
        <EntityProvider entity={entity}>{element}</EntityProvider>,
        {
          apis: [
            [temporalApiRef, groupApi(loopGraph)],
            [permissionApiRef, mockApis.permission()],
          ],
          initialRouteEntries: [
            '/namespaces/default/workflows/groups-1/runs/run-1',
          ],
        },
      );
      expect(
        await screen.findByTestId(
          'group-frame-label:loop:draft-review',
          {},
          { timeout: 10_000 },
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('tab', { name: 'Event Groups' }),
      ).toBeInTheDocument();
      unmount();
    }
  });
});
