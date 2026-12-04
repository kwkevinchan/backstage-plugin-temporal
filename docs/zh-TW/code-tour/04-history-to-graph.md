# 程式導讀 4：事件紀錄到流程圖

[English](../../code-tour/04-history-to-graph.md) | 繁體中文

- **涵蓋路徑**：
  - `plugins/temporal-backend/src/services/WorkflowHistoryReader.ts`
  - `plugins/temporal-backend/src/services/graphSteps.ts`
  - `plugins/temporal-backend/src/services/graphProgress.ts`
  - `plugins/temporal-backend/src/services/graph.ts`
  - `plugins/temporal-backend/src/services/eventGroups.ts`
  - `plugins/temporal-backend/src/services/stepStatus.ts`
  - `plugins/temporal-backend-module-llm/src/service/`
  - `plugins/temporal-backend/src/services/convert.ts`
  - `plugins/temporal-backend/src/lib/payloads.ts`
  - `plugins/temporal-backend/src/lib/storageReference.ts`
- **對照 commit**：`df66215`
- **讀法等級**：`structure`（讀結構）

## 問題

事件紀錄怎麼變成流程圖和進度？

## 結論

後端以同一套步驟摺疊邏輯將事件紀錄轉成兩種產物：詳細頁流程圖與清單頁進度摘要。`WorkflowHistoryReader` 在固定事件數上限內分頁讀取歷史，截斷時重用快取的結束事件。`readSteps` 單次掃描把相關事件摺成步驟節點，並疊上 `describe` 回傳的 Pending Activity。詳細頁流程圖還會跑後端模組經 `temporalGraphExtensionPoint` 註冊的 graph enricher（例如選用的 LLM 模組）。接著由 `EventGroupCollector` 彙總群組，並以雙指標計算上限 5,000 條箭頭。清單進度則略過 Payload、enricher、群組與箭頭，並將已結束 Run 的結果快取在記憶體中。

## 敘述

一筆 AI 流程先後重試了一個不穩定的 Activity、等待 Timer、啟動子流程，並標記了巢狀 Event Group。開發者打開詳細頁時，後端最多讀取 5,000 筆事件。同一工作從排定、開始到完成的多筆事件，會摺成單一步驟方塊。接著合併 `describe` 的 Pending Activity，讓重試中的步驟顯示嘗試次數與前次錯誤。若裝了 `temporal-backend-module-llm`，它的 graph enricher 會辨識模型與工具呼叫，並彙總各 Event Group 的 token 用量。最後依區間補上循序與平行箭頭。

## 流程圖

![從事件紀錄建構流程圖與進度摘要的管線](../images/code-tour-04-history-to-graph.excalidraw.svg)

## 逐步解釋

1. **在上限內分頁讀取事件紀錄。**
   - **做什麼**：`WorkflowHistoryReader.readStepEvents` 最多讀取 `MAX_STEP_EVENTS`（流程圖 5,000 筆、清單進度 1,000 筆）與 `MAX_HISTORY_PAGES`（100 頁）。失敗流程若截斷，重用 `keepCloseEvent` 快取的結束事件。
   - **為什麼**：防止龐大歷史撐爆記憶體或逾時，同時保留正確的失敗摘要。
   - **在哪裡**：
     - `plugins/temporal-backend/src/services/WorkflowHistoryReader.ts#WorkflowHistoryReader`
     - `plugins/temporal-backend/src/services/WorkflowHistoryReader.ts#keepCloseEvent`
2. **單次掃描摺疊步驟並疊加 Pending Activity。**
   - **做什麼**：`readSteps` 將 Activity、Timer、子流程、Update、Signal 與 Pause／Unpause 事件摺成帶 `[first, last]` 區間的步驟。`details: true` 時把 Payload 解成 `DecodedPayload`（優先識別 External Storage 參照，其次 JSON，否則標為 `undecodable: true`），並透過 `pendingActivityState` 疊上 Pending Activity。
   - **為什麼**：讓流程圖與清單進度共用同一份步驟定義，又讓清單路徑免去 Payload 解碼開銷。
   - **在哪裡**：
     - `plugins/temporal-backend/src/services/graphSteps.ts#readSteps`
     - `plugins/temporal-backend/src/services/convert.ts#decodePayloads`
     - `plugins/temporal-backend/src/lib/storageReference.ts#referenceOf`
     - `plugins/temporal-common/src/types.ts#DecodedPayload`
3. **執行選用的 graph enricher（例如 LLM 模型與工具呼叫）。**
   - **做什麼**：`buildWorkflowGraph` 對後端模組經 `temporalGraphExtensionPoint` 加入的每個 `TemporalGraphEnricher` 呼叫 `enrichSteps`。enricher 拋錯時以 `onEnricherError` 回報，核心流程圖照常建出。選用的 `temporal-backend-module-llm` 註冊 `createLlmGraphEnricher`，其中 `readLlmSteps` 透過 `readModelCall` 與 `readToolCall` 依序呼叫 adapter（`vercelAiSdkAdapter`、`openaiAgentsAdapter`），把結果寫進 `node.extensions.llm`。工具步驟以 `toolCallId` 或有界推論配對（上限 `MAX_INFERRED_TOOL_REQUESTS = 2000`、`canonicalJson` 深度上限 64）。
   - **為什麼**：核心流程圖不含特定 SDK 的解析。沒有 AI 流程的 app 完全不必帶 LLM 程式，adapter 也只留在模組內部。
   - **在哪裡**：
     - `plugins/temporal-backend/src/services/graph.ts#buildWorkflowGraph`
     - `plugins/temporal-node/src/alpha.ts#temporalGraphExtensionPoint`
     - `plugins/temporal-backend-module-llm/src/service/llmGraphEnricher.ts#createLlmGraphEnricher`
     - `plugins/temporal-backend-module-llm/src/service/llm/llm.ts#readLlmSteps`
     - `plugins/temporal-backend-module-llm/src/service/llm/LlmAdapters.ts#readModelCall`
     - `plugins/temporal-backend-module-llm/src/service/llm/vercelAiSdk.ts#vercelAiSdkAdapter`
     - `plugins/temporal-backend-module-llm/src/service/llm/openaiAgents.ts#openaiAgentsAdapter`
4. **建立 Event Group 巢狀階層與統計。**
   - **做什麼**：`EventGroupCollector.build` 用 `inferEventGroupParents` 推導父子關係，套用上限（`MAX_EVENT_GROUPS = 1000`、`MAX_GROUPS_PER_STEP = 32`），由 `stepsStatus` 算出群組狀態。有群組時再執行各 enricher 的 `enrichEventGroups`。LLM enricher 把 token 用量與模型呼叫次數寫進 `group.extensions.llm`。
   - **為什麼**：提供可收合的迴圈與階段外框，同時防止無限巢狀。模組專屬統計也因此不進核心群組模型。
   - **在哪裡**：
     - `plugins/temporal-backend/src/services/eventGroups.ts#EventGroupCollector`
     - `plugins/temporal-backend/src/services/eventGroups.ts#inferEventGroupParents`
     - `plugins/temporal-backend/src/services/stepStatus.ts#stepsStatus`
5. **計算執行狀態、合成 `Waiting` 節點與目前進度文字。**
   - **做什麼**：`readRunState` 濾掉內部 Workflow Task，以 `waitingHint` 讀取 `*Pending` Search Attribute。若執行中流程未截斷且無未結束步驟，會補上合成 `Waiting` 節點。最後統計 `STEP_KINDS` 產出 `current` 摘要（如 `Paused` 或 `Failed at …`）。
   - **為什麼**：讓使用者一眼看出執行中流程正在等什麼，不留空白。
   - **在哪裡**：
     - `plugins/temporal-backend/src/services/graphProgress.ts#readRunState`
     - `plugins/temporal-backend/src/services/graphProgress.ts#waitingHint`
     - `plugins/temporal-backend/src/services/graphProgress.ts#buildWorkflowProgress`
6. **以雙指標掃描建立遞移簡化箭頭。**
   - **做什麼**：`buildWorkflowGraph` 在 `A.last < B.first` 且中間沒有其他步驟 `C` 時連出 `A → B`，以雙指標掃描計算並設上限 `MAX_GRAPH_EDGES`（5,000）。
   - **為什麼**：在密集事件紀錄上以近線性時間清楚呈現循序與平行關係。
   - **在哪裡**：
     - `plugins/temporal-backend/src/services/graph.ts#buildWorkflowGraph`
     - `plugins/temporal-backend/src/services/graph.ts#MAX_GRAPH_EDGES`
7. **補上執行鏈位置或回傳快取進度。**
   - **做什麼**：`WorkflowQueries.graph` 在有執行鏈時補查 `runChain.index` 與 `total`。`WorkflowListQueries.progress` 只執行步驟 1、不解 Payload 的步驟 2 與步驟 5（不跑 enricher），並快取已結束 Run（不快取 `Running`、`Paused`、`Unknown`）。
   - **為什麼**：已結束流程不可變，快取可避免清單重複讀歷史。
   - **在哪裡**：
     - `plugins/temporal-backend/src/services/WorkflowQueries.ts#WorkflowQueries`
     - `plugins/temporal-backend/src/services/WorkflowListQueries.ts#WorkflowListQueries`

## 規則表

| 規則                                                                                                                     | 守住它的測試                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 歷史讀取止於 `MAX_STEP_EVENTS`（5,000）與 `MAX_HISTORY_PAGES`（100），截斷時重用快取結束事件                             | `plugins/temporal-backend/src/services/WorkflowHistoryReader.test.ts`                                                                                                                                                                                                      |
| 步驟摺疊、Pending Activity 疊加、合成 `Waiting` 節點、Pause／Unpause 事件與 `MAX_GRAPH_EDGES`（5,000）上限成立           | `plugins/temporal-backend/src/services/graph.test.ts`、`plugins/temporal-backend/src/services/graphPerformance.test.ts`                                                                                                                                                    |
| `buildWorkflowProgress` 與 `buildWorkflowGraph` 步數與 `current` 一致；已結束 Run 進快取，`Running` 與 `Paused` 不進快取 | `plugins/temporal-backend/src/services/graphProgress.test.ts`、`plugins/temporal-backend/src/services/WorkflowListQueries.progress.test.ts`、`plugins/temporal-backend/src/services/progressCache.test.ts`                                                                 |
| Event Group 遵守上限（1,000 群組、每步 32 群組）、推導父子關係、執行 enricher 且不將 `Paused` 視為已結束                 | `plugins/temporal-backend/src/services/eventGroups.test.ts`、`plugins/temporal-backend/src/eventGroupRoutes.test.ts`                                                                                                                                                       |
| LLM 模組的 adapter 限制推論工具呼叫數量並將 `canonicalJson` 深度限於 64                                                  | `plugins/temporal-backend-module-llm/src/service/llm/adapters.test.ts`、`plugins/temporal-backend-module-llm/src/service/llm/llm.test.ts`、`plugins/temporal-backend-module-llm/src/service/llm/json.test.ts`、`plugins/temporal-backend-module-llm/src/llmRoutes.test.ts` |
| `DecodedPayload` 隱藏無法解碼或加密位元組；External Storage 解析器絕不連線讀取 S3                                        | `plugins/temporal-backend/src/lib/payloads.test.ts`、`plugins/temporal-backend/src/lib/storageReference.test.ts`、`plugins/temporal-backend/src/services/convert.test.ts`                                                                                                  |

## 延伸

- [名詞表](../glossary.md)
- [程式導讀 2：讀取請求](02-read-request.md)
- [程式導讀 7：流程圖排版](07-graph-layout.md)
