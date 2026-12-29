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

import { useMemo } from 'react';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { Edge, MarkerType, ReactFlowProvider } from '@xyflow/react';
import { Flex } from '@backstage/ui';
import {
  ErrorAlert,
  flowNodeBase,
  GraphCanvas,
  GraphFullscreenButton,
  graphHeight,
  layoutSteps,
  useIsGraphFullscreen,
  useSettledWidth,
} from '@kwkevinchan/backstage-plugin-temporal/ui';
import { tp } from '../styles';

import { DefinitionFlowNode, DefinitionNode } from './DefinitionNode';
import type { DefinitionGraph as Graph } from './dslGraph';
import type { DefinitionOverlay } from './overlay';
import { temporalZigflowTranslationRef } from '../../translation';

const nodeTypes = { task: DefinitionNode };

export interface DefinitionGraphProps {
  graph: Graph;
  overlay?: DefinitionOverlay;
  selectedId?: string;
  onSelect(id: string | undefined): void;
}

/**
 * The tasks of a definition as boxes and arrows, laid out and drawn like
 * the step graph of a run. With an overlay, the boxes take the colors of
 * the run: done, running, failed, not reached.
 */
export function DefinitionGraph(props: DefinitionGraphProps) {
  const { graph, overlay, selectedId, onSelect } = props;
  const { t } = useTranslationRef(temporalZigflowTranslationRef);
  const [areaRef, layoutWidth] = useSettledWidth();
  const laidOut = useMemo(() => {
    try {
      return {
        ok: true as const,
        layout: layoutSteps(graph.nodes, graph.edges, layoutWidth, {
          direction: 'TB' as const,
        }),
      };
    } catch (err) {
      // The same cap as the step graph. A definition this dense must not
      // take down the page; the YAML beside the graph stays up.
      if (!(err instanceof RangeError)) throw err;
      return { ok: false as const };
    }
  }, [graph, layoutWidth]);
  const layout = laidOut.ok ? laidOut.layout : undefined;
  const layoutKey = laidOut.ok
    ? `${graph.nodes.length}:${graph.edges.length}:${laidOut.layout.width}x${laidOut.layout.height}`
    : 'layout-error';

  const nodes: DefinitionFlowNode[] = useMemo(
    () =>
      layout
        ? graph.nodes.map(node => ({
            ...flowNodeBase(layout, node.id),
            type: 'task' as const,
            data: {
              node,
              mark:
                node.pointer && node.id === node.pointer
                  ? overlay?.marks.get(node.pointer)
                  : undefined,
              selected: node.id === selectedId,
              onSelect,
            },
          }))
        : [],
    [graph, layout, overlay, selectedId, onSelect],
  );

  const edges: Edge[] = useMemo(
    () =>
      graph.edges.map(edge => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        type: 'smoothstep',
        label: edge.label,
        // Theme tokens, so labels follow the light and the dark theme.
        labelStyle: {
          fill: 'var(--bui-fg-secondary)',
          fontFamily: 'var(--bui-font-regular)',
          fontSize: 12,
        },
        labelBgStyle: { fill: 'var(--bui-bg-neutral-1)' },
        labelBgPadding: [4, 2] as [number, number],
        markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16 },
        className: tp(`tp-def-edge-${edge.kind}`),
        focusable: false,
      })),
    [graph],
  );

  const fullscreen = useIsGraphFullscreen();
  const minHeight = layout
    ? graphHeight(layout, layoutWidth ?? layout.width)
    : undefined;
  return (
    <ReactFlowProvider>
      <div className={tp('tp-graph-column')}>
        <Flex
          className={tp('tp-graph-toolbar')}
          align="center"
          justify="end"
          gap="2"
        >
          <GraphFullscreenButton />
        </Flex>
        <div
          ref={areaRef}
          className={tp('tp-graph')}
          // Full screen: the graph takes the height of the window instead.
          style={
            fullscreen || minHeight === undefined ? undefined : { minHeight }
          }
          role="region"
          aria-label="Definition graph"
          data-testid="definition-graph"
        >
          {laidOut.ok ? (
            <div className={tp('tp-graph-canvas')}>
              <GraphCanvas<DefinitionFlowNode>
                nodes={nodes}
                edges={edges}
                nodeTypes={nodeTypes}
                layout={laidOut.layout}
                layoutKey={layoutKey}
                layoutWidth={layoutWidth}
                selectedId={selectedId}
                onSelect={onSelect}
              />
            </div>
          ) : (
            <div style={{ padding: 12 }}>
              <ErrorAlert
                title={t('definitionGraph.layoutError')}
                error={new Error(t('definitionGraph.tooManyArrows'))}
              />
            </div>
          )}
        </div>
      </div>
    </ReactFlowProvider>
  );
}
