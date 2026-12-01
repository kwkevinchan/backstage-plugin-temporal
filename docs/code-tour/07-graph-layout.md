# Code tour 7: Graph layout

English | [繁體中文](../zh-TW/code-tour/07-graph-layout.md)

- **Covered paths**:
  - `plugins/temporal/src/components/graph/WorkflowGraph.tsx`
  - `plugins/temporal/src/components/graph/layout.ts`
  - `plugins/temporal/src/components/graph/eventGroups.ts`
  - `plugins/temporal/src/components/graph/stackLayout.ts`
  - `plugins/temporal/src/components/graph/frameEdge.ts`
  - `plugins/temporal/src/components/graph/geometry.ts`
  - `plugins/temporal/src/components/graph/edgeKind.ts`
  - `plugins/temporal/src/components/graph/GraphCanvas.tsx`
  - `plugins/temporal/src/components/graph/StepNode.tsx`
  - `plugins/temporal/src/components/graph/GroupNode.tsx`
  - `plugins/temporal/src/components/styles/graph.module.css`
  - `plugins/temporal/src/components/graph/layoutBaseline.ts`
- **Reference commit**: `f120ea7`
- **Reading depth**: `behavior`

## Question

How is a workflow step graph laid out?

## Summary

Graph layout runs synchronously in pure TypeScript files with zero React or
`@xyflow` imports, enforced by `dependency-cruiser`. First, `visibleSteps`
filters internal steps and preserves reachability, and step extensions may add
extra edges (such as LLM tool-call edges).
Next, `layoutGroupedSteps` plans nested Event Group frames under strict box and
compound budgets, collapsing closed groups and stacking multi-round frames.
Before calling dagre, `layoutGraph` checks `CHAIN_LAYOUT_LIMIT` (1,200) and
`ARROW_LAYOUT_LIMIT` (2,400) and throws `RangeError` to fall back to the Steps
tab. Finally, `StepCanvas` and `GraphCanvas` route frame-aware orthogonal
arrows inside an isolated CSS stacking context (`isolation: isolate`) so nodes
never paint over dialogs.

## Narrative

A developer opens a workflow run that has nested Event Groups representing
multi-round AI iterations. The frontend hides internal workflow tasks, decides
which nested groups stay expanded within the frame budget, and stacks each
round vertically inside its outer frame. It measures the longest chain and
total arrow count before handing the graph to dagre so pathological graphs
degrade safely to the Steps tab. After dagre assigns coordinates, helper passes
align rows, wrap wide graphs to fit the container, and route arrows cleanly
outside frame borders. React Flow renders the result inside an isolated graph
container so modal dialogs always float above the canvas.

## Diagram

![Pure TypeScript layout pipeline and React Flow canvas rendering](../images/code-tour-07-graph-layout.excalidraw.svg)

## Step-by-step

1. **Filter visible steps and apply step extensions.**
   - **What**: `WorkflowGraph` calls `visibleSteps` (via `hideSteps`) to drop internal steps and hidden markers, bridging `A → X → B` without transitive shortcuts. It then asks each registered `TemporalStepExtensionDef` for `extraEdges` between visible steps and for custom node sizes via `nodeSize`. The core adds no LLM edges itself: with the optional `temporal-module-llm` installed, `temporalLlmStepExtension` links each model call to its tool calls with edges styled dashed by `temporal-llm-tool-edge`, and enlarges model-call and tool-call boxes.
   - **Why**: Keeps layout clean while preserving true execution order, and keeps module-specific edges and sizes out of the core layout code.
   - **Where**:
     - `plugins/temporal/src/components/graph/WorkflowGraph.tsx#WorkflowGraph`
     - `plugins/temporal/src/components/graph/layout.ts#visibleSteps`
     - `plugins/temporal-react/src/extensions.ts#TemporalStepExtensionDef`
     - `plugins/temporal-module-llm/src/components/llmStepExtension.tsx#temporalLlmStepExtension`
2. **Plan nested Event Groups within budgets.**
   - **What**: `layoutGroupedSteps` builds `groupTree`, runs `planGroups` (`MAX_GROUP_DEPTH = 5`, auto-collapsing depth ≥ 3), and enforces `FRAME_LIMIT` (300) and `FRAME_BUDGET` (200). When `nodes × (2 × depth + 1) > COMPOUND_LIMIT` (1,000), it demotes all frames to tags.
   - **Why**: Prevents deeply nested or huge loops from creating unreadable compound graphs.
   - **Where**:
     - `plugins/temporal/src/components/graph/eventGroups.ts#layoutGroupedSteps`
     - `plugins/temporal/src/components/graph/eventGroups.ts#planGroups`
     - `plugins/temporal/src/components/graph/eventGroups.ts#FRAME_LIMIT`
3. **Collapse closed groups and identify stacked frames.**
   - **What**: Collapses closed groups into summary nodes while dropping back-edges to preserve a DAG. Hides `framableSource` signals already shown on frame headers and marks multi-child frames for vertical stacking.
   - **Why**: Turns iterative loops into compact, readable stacked bands.
   - **Where**:
     - `plugins/temporal/src/components/graph/eventGroups.ts#framableSource`
     - `plugins/temporal/src/components/graph/stackLayout.ts#layoutStacked`
4. **Enforce dagre safety caps and compute coordinates.**
   - **What**: In LR mode, `layoutGraph` invokes `layoutStacked` for stacked frames and checks `CHAIN_LAYOUT_LIMIT` (1,200) and `ARROW_LAYOUT_LIMIT` (2,400) before calling dagre. Exceeding either cap throws `RangeError`, causing `WorkflowGraph` to show a fallback notice directing users to the Steps tab.
   - **Why**: Prevents V8 stack overflows on long chains and multi-second freezes on dense parallel batches.
   - **Where**:
     - `plugins/temporal/src/components/graph/layout.ts#layoutGraph`
     - `plugins/temporal/src/components/graph/layout.ts#CHAIN_LAYOUT_LIMIT`
     - `plugins/temporal/src/components/graph/layout.ts#ARROW_LAYOUT_LIMIT`
5. **Wrap wide graphs and verify frame overlap fallback.**
   - **What**: Post-dagre passes align rows, place frames (`FRAME_PADDING`, `FRAME_TOP`), and wrap wide LR graphs via `wrapColumns` without splitting outermost frames. If frames still cover unrelated nodes, `layoutGroupedSteps` retries up to twice by demoting offending frames, or falls back to unframed layout.
   - **Why**: Guarantees readable zoom levels and guarantees the canvas never renders corrupted overlapping boxes.
   - **Where**:
     - `plugins/temporal/src/components/graph/layout.ts#wrapColumns`
     - `plugins/temporal/src/components/graph/layout.ts#clearArrowsThrough`
     - `plugins/temporal/src/components/graph/geometry.ts#FRAME_TOP`
6. **Build React Flow elements and route frame-aware arrows.**
   - **What**: Layers nodes bottom-to-top (`GroupFrameNode`, `StepNode`/`GroupNode`, `GroupTagNode`), tints edges via `endpointKindTint`, and attaches `frameInsets` (`FRAME_GAP = 20`). `routeRowGaps` shares one horizontal gap line across wrapped rows and spreads stacked side channels by `EDGE_LANE_GAP` (10).
   - **Why**: Keeps arrows entering frames orthogonally and avoids visual clutter along stacked sides.
   - **Where**:
     - `plugins/temporal/src/components/graph/frameEdge.ts#frameInsets`
     - `plugins/temporal/src/components/graph/frameEdge.ts#routeRowGaps`
     - `plugins/temporal/src/components/graph/frameEdge.ts#frameEdgePath`
     - `plugins/temporal/src/components/graph/edgeKind.ts#endpointKindTint`
7. **Render inside an isolated stacking context.**
   - **What**: `GraphCanvas` renders React Flow inside `.tp-graph` (`isolation: isolate`) and sets the viewport with `initialViewport` and `useSettledWidth`. `StepNode` pulses only when `graph.status === 'Running'` and the step is active.
   - **Why**: Prevents React Flow's internal z-index layers from painting over Backstage dialogs, and stops pulsing on closed or paused workflows.
   - **Where**:
     - `plugins/temporal/src/components/graph/GraphCanvas.tsx#GraphCanvas`
     - `plugins/temporal/src/components/graph/StepNode.tsx#StepNode`
     - `plugins/temporal/src/components/graph/GroupNode.tsx#GroupFrameNode`
     - `plugins/temporal/src/components/styles/graph.module.css#tp-graph`

## Rules

| Rule                                                                                                                   | Guarding test                                                                                                                                                                    |
| ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pure-TS layout modules import no React and no `@xyflow/*`                                                              | `.dependency-cruiser.cjs` (`yarn lint:deps`)                                                                                                                                     |
| `visibleSteps` preserves reachability without shortcuts; `wrapColumns` fits available width                            | `plugins/temporal/src/components/graph/layout.test.ts`                                                                                                                           |
| `CHAIN_LAYOUT_LIMIT` (1,200) and `ARROW_LAYOUT_LIMIT` (2,400) throw `RangeError` before dagre and show a safe fallback | `plugins/temporal/src/components/graph/layout.test.ts`, `plugins/temporal/src/components/graph/WorkflowGraph.layoutError.test.tsx`                                               |
| Unframed LR and TB coordinates match `layoutBaseline.ts` exactly                                                       | `plugins/temporal/src/components/graph/eventGroups.test.ts`                                                                                                                      |
| Nested Event Group budgets, collapse rules, and overlap fallback hold on recorded `testGraphs/`                        | `plugins/temporal/src/components/graph/eventGroups.test.ts`, `plugins/temporal/src/components/eventGroups.test.tsx`, `plugins/temporal/src/components/graph/stackLayout.test.ts` |
| Arrow routing stays within seeded bounds (`KNOWN_PROBLEMS` and `KNOWN_PREEXISTING_THROUGH_BOXES`) across 150 seeds     | `plugins/temporal/src/components/graph/frameEdge.test.ts`, `plugins/temporal/src/components/graph/edgeArrows.test.tsx`                                                           |
| Closed and paused workflows never pulse active step nodes                                                              | `plugins/temporal/src/components/graph/StepNode.test.tsx`                                                                                                                        |

## Related

- [Glossary](../glossary.md)
- [Code tour 4: Event History to step graph](04-history-to-graph.md)
- [Code tour 6: Frontend data flow](06-frontend-data.md)
- [Code tour 9: Optional modules](09-modules.md)
