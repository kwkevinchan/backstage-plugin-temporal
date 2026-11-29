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

import { screen, within } from '@testing-library/react';
import { renderInTestApp } from '@backstage/test-utils';

import { DefinitionGraph } from './DefinitionGraph';
import type { DefinitionGraph as Graph } from './dslGraph';

function tasks(ids: string[]): Graph['nodes'] {
  return ids.map(id => ({
    id,
    kind: 'call' as const,
    title: id,
    subtitle: '',
    badges: [],
  }));
}

describe('DefinitionGraph layout errors', () => {
  it('draws a small definition', async () => {
    const graph: Graph = {
      nodes: tasks(['a', 'b']),
      edges: [{ id: 'a->b', source: 'a', target: 'b', kind: 'next' }],
    };
    await renderInTestApp(
      <DefinitionGraph graph={graph} onSelect={() => {}} />,
    );
    const region = screen.getByTestId('definition-graph');
    expect(region).toBeInTheDocument();
    expect(
      within(region).queryByTestId('temporal-error'),
    ).not.toBeInTheDocument();
  });

  it('shows a layout error instead of breaking when there are too many arrows', async () => {
    // 50×50 arrows is past the step-graph arrow cap, so layout throws
    // before dagre. The page must show the error rather than crash.
    const batch = 50;
    const left = Array.from({ length: batch }, (_, i) => `a${i}`);
    const right = Array.from({ length: batch }, (_, i) => `b${i}`);
    const edges: Graph['edges'] = [];
    for (const source of left) {
      for (const target of right) {
        edges.push({
          id: `${source}->${target}`,
          source,
          target,
          kind: 'next',
        });
      }
    }
    await renderInTestApp(
      <DefinitionGraph
        graph={{ nodes: tasks([...left, ...right]), edges }}
        onSelect={() => {}}
      />,
    );
    const alert = within(screen.getByTestId('definition-graph')).getByTestId(
      'temporal-error',
    );
    expect(alert).toHaveTextContent('The graph could not be laid out');
    expect(alert).toHaveTextContent(
      'This definition has too many arrows to lay out as a graph.',
    );
  });
});
