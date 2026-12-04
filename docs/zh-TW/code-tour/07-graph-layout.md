# 程式導讀 7：流程圖排版

[English](../../code-tour/07-graph-layout.md) | 繁體中文

- **涵蓋路徑**：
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
- **對照 commit**：`df66215`
- **讀法等級**：`behavior`（看行為不看算式）

## 問題

一張流程圖怎麼排出來？

## 結論

流程圖排版在純 TypeScript 檔案裡同步執行，完全不匯入 React 或 `@xyflow`，並由 `dependency-cruiser` 守住邊界。首先 `visibleSteps` 隱藏內部步驟並保留可達性，步驟擴充可再補上額外箭頭（例如 LLM 工具呼叫箭頭）。接著 `layoutGroupedSteps` 在外框與複合節點上限內規劃巢狀 Event Group，收合已關閉群組並垂直堆疊多輪外框。呼叫 dagre 前，`layoutGraph` 會檢查 `CHAIN_LAYOUT_LIMIT`（1,200）與 `ARROW_LAYOUT_LIMIT`（2,400），超過即拋 `RangeError` 讓畫面退回 Steps 分頁。最後 `GraphCanvas` 在帶 `isolation: isolate` 的容器內繪製 React Flow 畫布，避免節點壓過對話框。

## 敘述

開發者點開一筆帶多輪巢狀 Event Group 的 AI 流程。前端先濾掉內部 Workflow Task、依預算決定哪些巢狀群組展開，並把每一輪垂直堆疊在外框內。交給 dagre 計算前，先量最長鏈與總箭頭數，避免極端圖卡死瀏覽器。dagre 算出座標後，後續步驟負責對齊列高、替過寬的圖換列，並讓箭頭從外框外圍直角進出。最後 React Flow 在隔離堆疊上下文的容器內渲染畫布，讓確認與操作對話框永遠浮在上方。

## 流程圖

![純 TypeScript 排版管線與 React Flow 渲染流程](../images/code-tour-07-graph-layout.excalidraw.svg)

## 逐步解釋

1. **過濾可見步驟並套用步驟擴充。**
   - **做什麼**：`WorkflowGraph` 呼叫 `visibleSteps`（經 `hideSteps`）移除內部步驟與隱藏標記，橋接 `A → X → B` 且不產生多餘捷徑。接著向每個已註冊的 `TemporalStepExtensionDef` 取得可見步驟之間的 `extraEdges`，並以 `nodeSize` 取得自訂節點尺寸。核心本身不加 LLM 箭頭：裝了選用的 `temporal-module-llm` 時，`temporalLlmStepExtension` 會把每個模型呼叫連到它的工具呼叫（以 `temporal-llm-tool-edge` 畫成虛線），並放大模型呼叫與工具呼叫方塊。
   - **為什麼**：保持圖面簡潔，同時保留真實執行順序，也讓模組專屬的箭頭與尺寸不進核心排版程式。
   - **在哪裡**：
     - `plugins/temporal/src/components/graph/WorkflowGraph.tsx#WorkflowGraph`
     - `plugins/temporal/src/components/graph/layout.ts#visibleSteps`
     - `plugins/temporal-react/src/extensions.ts#TemporalStepExtensionDef`
     - `plugins/temporal-module-llm/src/components/llmStepExtension.tsx#temporalLlmStepExtension`
2. **在預算內規劃巢狀 Event Group。**
   - **做什麼**：`layoutGroupedSteps` 建立 `groupTree`，經 `planGroups` 套用深度上限（5 層，3 層以上預設收合）、`FRAME_LIMIT`（300）與 `FRAME_BUDGET`（200）。若 `nodes × (2 × depth + 1) > 1000`（`COMPOUND_LIMIT`），則全部降級成標籤。
   - **為什麼**：避免過深或過大的迴圈產生無法閱讀的複合外框。
   - **在哪裡**：
     - `plugins/temporal/src/components/graph/eventGroups.ts#layoutGroupedSteps`
     - `plugins/temporal/src/components/graph/eventGroups.ts#planGroups`
     - `plugins/temporal/src/components/graph/eventGroups.ts#FRAME_LIMIT`
3. **收合已關群組並辨識堆疊外框。**
   - **做什麼**：將收合群組折成單一摘要節點，並丟棄回邊以維持 DAG。同時隱藏已顯示於外框標題的 `framableSource` Signal，將含多個子群組的外框標為垂直堆疊。
   - **為什麼**：把多輪迴圈排成緊湊易讀的縱向帶狀區塊。
   - **在哪裡**：
     - `plugins/temporal/src/components/graph/eventGroups.ts#framableSource`
     - `plugins/temporal/src/components/graph/stackLayout.ts#layoutStacked`
4. **檢查 dagre 安全上限並計算座標。**
   - **做什麼**：LR 模式下，`layoutGraph` 對堆疊外框呼叫 `layoutStacked`，並在進入 dagre 前檢查 `CHAIN_LAYOUT_LIMIT`（1,200）與 `ARROW_LAYOUT_LIMIT`（2,400）。超限拋出 `RangeError`，`WorkflowGraph` 改顯示提示引導使用者看 Steps 分頁。
   - **為什麼**：防範長鏈撐爆 V8 呼叫堆疊，也避免密集平行批次讓瀏覽器卡住數秒。
   - **在哪裡**：
     - `plugins/temporal/src/components/graph/layout.ts#layoutGraph`
     - `plugins/temporal/src/components/graph/layout.ts#CHAIN_LAYOUT_LIMIT`
     - `plugins/temporal/src/components/graph/layout.ts#ARROW_LAYOUT_LIMIT`
5. **過寬換列並執行重疊防呆。**
   - **做什麼**：dagre 完成後對齊列、放置外框（`FRAME_PADDING`、`FRAME_TOP`），再用 `wrapColumns` 替過寬的 LR 圖換列（不切斷最外層外框）。若偵測到外框遮住無關節點，最多降級重試兩次，否則退回無框排版。
   - **為什麼**：確保縮放比例易讀，且絕不畫出互相蓋住的破圖。
   - **在哪裡**：
     - `plugins/temporal/src/components/graph/layout.ts#wrapColumns`
     - `plugins/temporal/src/components/graph/layout.ts#clearArrowsThrough`
     - `plugins/temporal/src/components/graph/geometry.ts#FRAME_TOP`
6. **轉成 React Flow 節點並規劃避框箭頭。**
   - **做什麼**：依序疊放 `GroupFrameNode`、`StepNode`／`GroupNode`、`GroupTagNode`，以 `endpointKindTint` 上色並加上 `frameInsets`（外框外 `FRAME_GAP = 20`）。再由 `routeRowGaps` 讓跨列箭頭共用水平中線，堆疊側邊通道按 `EDGE_LANE_GAP`（10）分散。
   - **為什麼**：確保箭頭垂直進出外框且側邊回流線不重疊。
   - **在哪裡**：
     - `plugins/temporal/src/components/graph/frameEdge.ts#frameInsets`
     - `plugins/temporal/src/components/graph/frameEdge.ts#routeRowGaps`
     - `plugins/temporal/src/components/graph/frameEdge.ts#frameEdgePath`
     - `plugins/temporal/src/components/graph/edgeKind.ts#endpointKindTint`
7. **在隔離堆疊上下文內渲染畫布。**
   - **做什麼**：`GraphCanvas` 在 `.tp-graph`（`isolation: isolate`）內繪製 React Flow，依 `initialViewport` 與 `useSettledWidth` 定位視口；`StepNode` 只在 `graph.status === 'Running'` 且步驟進行中時閃動。
   - **為什麼**：避免 React Flow 內部 z-index 蓋住 Backstage 對話框，並讓已結束或暫停流程停止閃動。
   - **在哪裡**：
     - `plugins/temporal/src/components/graph/GraphCanvas.tsx#GraphCanvas`
     - `plugins/temporal/src/components/graph/StepNode.tsx#StepNode`
     - `plugins/temporal/src/components/graph/GroupNode.tsx#GroupFrameNode`
     - `plugins/temporal/src/components/styles/graph.module.css#tp-graph`

## 規則表

| 規則                                                                                               | 守住它的測試                                                                                                                                                                     |
| -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 純 TypeScript 排版檔不匯入 React 或 `@xyflow/*`                                                    | `.dependency-cruiser.cjs`（`yarn lint:deps`）                                                                                                                                    |
| `visibleSteps` 保留可達性且無多餘捷徑；`wrapColumns` 符合容器寬度                                  | `plugins/temporal/src/components/graph/layout.test.ts`                                                                                                                           |
| `CHAIN_LAYOUT_LIMIT`（1,200）與 `ARROW_LAYOUT_LIMIT`（2,400）在 dagre 前拋 `RangeError` 並安全降級 | `plugins/temporal/src/components/graph/layout.test.ts`、`plugins/temporal/src/components/graph/WorkflowGraph.layoutError.test.tsx`                                               |
| 無框 LR 與 TB 座標與 `layoutBaseline.ts` 完全一致                                                  | `plugins/temporal/src/components/graph/eventGroups.test.ts`                                                                                                                      |
| 巢狀 Event Group 預算、收合規則與重疊降級在錄製的 `testGraphs/` 成立                               | `plugins/temporal/src/components/graph/eventGroups.test.ts`、`plugins/temporal/src/components/eventGroups.test.tsx`、`plugins/temporal/src/components/graph/stackLayout.test.ts` |
| 150 組隨機種子下的箭頭路由皆在 `KNOWN_PROBLEMS` 與 `KNOWN_PREEXISTING_THROUGH_BOXES` 上界內        | `plugins/temporal/src/components/graph/frameEdge.test.ts`、`plugins/temporal/src/components/graph/edgeArrows.test.tsx`                                                           |
| 已結束與暫停中流程的步驟節點不閃動                                                                 | `plugins/temporal/src/components/graph/StepNode.test.tsx`                                                                                                                        |

## 延伸

- [名詞表](../glossary.md)
- [程式導讀 4：事件紀錄到流程圖](04-history-to-graph.md)
- [程式導讀 6：前端資料流](06-frontend-data.md)
- [程式導讀 9：選用模組](09-modules.md)
