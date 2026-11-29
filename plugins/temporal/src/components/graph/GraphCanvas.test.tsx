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

import { waitFor } from '@testing-library/react';
import { renderInTestApp } from '@backstage/test-utils';
import {
  Edge,
  getSmoothStepPath,
  Handle,
  Node,
  NodeProps,
  Position,
  ReactFlowProvider,
} from '@xyflow/react';
import type { WorkflowGraphResponse } from '@kwkevinchan/backstage-plugin-temporal-common';
import { graphResponse } from '../../testData';
import { flowNodeBase, GraphCanvas } from './GraphCanvas';
import {
  layoutSteps,
  NODE_HEIGHT,
  NODE_WIDTH,
  StepGraphLayout,
} from './layout';
import { WorkflowGraph } from './WorkflowGraph';

/** `graphResponse` with the ID of a step replaced. */
function withStepId(from: string, to: string): WorkflowGraphResponse {
  const rename = (id: string) => (id === from ? to : id);
  return {
    ...graphResponse,
    nodes: graphResponse.nodes.map(n => ({ ...n, id: rename(n.id) })),
    edges: graphResponse.edges.map(e => ({
      ...e,
      source: rename(e.source),
      target: rename(e.target),
    })),
  };
}

describe('GraphCanvas', () => {
  const original = Element.prototype.scrollIntoView;
  let scrolled: Element[];

  beforeEach(() => {
    scrolled = [];
    Element.prototype.scrollIntoView = function scrollIntoView(this: Element) {
      scrolled.push(this);
    };
  });

  afterEach(() => {
    Element.prototype.scrollIntoView = original;
  });

  it.each([
    ['a newline', 'activity-5\nx'],
    ['a carriage return and a form feed', 'activity-5\r\fx'],
    ['quotes, a backslash and brackets', 'activity-5"]\\[x'],
  ])('scrolls to a selected box whose ID has %s', async (_, id) => {
    await renderInTestApp(
      <WorkflowGraph
        graph={withStepId('activity-5', id)}
        selectedId={id}
        onSelect={() => {}}
      />,
    );
    await waitFor(() => expect(scrolled).toHaveLength(1));
    expect(scrolled[0].getAttribute('data-id')).toBe(id);
  });

  it('shows the React Flow attribution, apart from the view buttons', async () => {
    await renderInTestApp(
      <WorkflowGraph graph={graphResponse} onSelect={() => {}} />,
    );
    const attribution = document.querySelector('.react-flow__attribution');
    expect(attribution).not.toBeNull();
    expect(attribution).toHaveClass('bottom', 'left');
    expect(attribution!.querySelector('a')).toHaveAttribute(
      'href',
      expect.stringContaining('reactflow.dev'),
    );
    expect(document.querySelector('.react-flow__controls')).toHaveClass(
      'bottom',
      'right',
    );
  });
});

describe('arrows into a later row', () => {
  type SidesNode = Node<{ source: Position; target: Position }, 'sides'>;
  function SidesBox({ data }: NodeProps<SidesNode>) {
    return (
      <div>
        <Handle type="target" position={data.target} />
        <Handle type="source" position={data.source} />
      </div>
    );
  }
  const nodeTypes = { sides: SidesBox };
  const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
  const steps = ids.map(id => ({ id }));
  const arrows = ids.slice(1).map((id, i) => ({ source: ids[i], target: id }));

  /** The paths on screen of a wrapped chain, by the ID of their arrow. */
  async function draw(source: Position, target: Position) {
    const layout = layoutSteps(steps, arrows, 700) as StepGraphLayout;
    expect(layout.rowGaps).toHaveLength(2);
    const nodes: SidesNode[] = ids.map(id => ({
      ...flowNodeBase(layout, id),
      type: 'sides',
      data: { source, target },
    }));
    const edges: Edge[] = arrows.map(e => ({
      id: `${e.source}->${e.target}`,
      ...e,
      type: 'smoothstep',
    }));
    await renderInTestApp(
      <ReactFlowProvider>
        <div style={{ width: 700, height: 400 }}>
          <GraphCanvas<SidesNode>
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            layout={layout}
            layoutKey="wrapped"
            onSelect={() => {}}
          />
        </div>
      </ReactFlowProvider>,
    );
    await waitFor(() =>
      expect(document.querySelectorAll('.react-flow__edge')).toHaveLength(5),
    );
    return {
      layout,
      paths: new Map(
        [...document.querySelectorAll('.react-flow__edge')].map(edge => [
          edge.getAttribute('data-id')!,
          {
            type: [...edge.classList]
              .find(c => c.startsWith('react-flow__edge-'))
              ?.replace('react-flow__edge-', ''),
            d: edge
              .querySelector('path.react-flow__edge-path')!
              .getAttribute('d'),
          },
        ]),
      ),
    };
  }

  /** Where an arrow leaves or enters a box, at the middle of a side. */
  function end(layout: StepGraphLayout, id: string, side: Position) {
    const { x, y } = layout.positions.get(id)!;
    return {
      [Position.Left]: { x, y: y + NODE_HEIGHT / 2 },
      [Position.Right]: { x: x + NODE_WIDTH, y: y + NODE_HEIGHT / 2 },
      [Position.Top]: { x: x + NODE_WIDTH / 2, y },
      [Position.Bottom]: { x: x + NODE_WIDTH / 2, y: y + NODE_HEIGHT },
    }[side];
  }

  it.each([
    [Position.Right, Position.Left],
    [Position.Bottom, Position.Top],
    [Position.Right, Position.Top],
    [Position.Left, Position.Right],
  ])(
    'turn in the gap between the rows, from the %s side to the %s side',
    async (sourcePosition, targetPosition) => {
      const { layout, paths } = await draw(sourcePosition, targetPosition);
      const [first, second] = layout.rowGaps!;
      for (const [id, centerY] of [
        ['a->b', undefined],
        ['b->c', first],
        ['c->d', undefined],
        ['d->e', second],
        ['e->f', undefined],
      ] as const) {
        const [from, to] = id.split('->');
        const source = end(layout, from, sourcePosition);
        const target = end(layout, to, targetPosition);
        expect([id, paths.get(id)]).toEqual([
          id,
          {
            type: centerY === undefined ? 'smoothstep' : 'rowGap',
            d: getSmoothStepPath({
              sourceX: source.x,
              sourceY: source.y,
              sourcePosition,
              targetX: target.x,
              targetY: target.y,
              targetPosition,
              centerY,
            })[0],
          },
        ]);
      }
    },
  );
});
