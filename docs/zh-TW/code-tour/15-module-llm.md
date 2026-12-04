# 程式導讀 15：LLM 模組

[English](../../code-tour/15-module-llm.md) | 繁體中文

- **涵蓋路徑**：
  - `plugins/temporal-backend-module-llm/src/module.ts`
  - `plugins/temporal-backend-module-llm/src/router.ts`
  - `plugins/temporal-backend-module-llm/src/service/llmGraphEnricher.ts`
  - `plugins/temporal-backend-module-llm/src/service/LlmWorkflowQueries.ts`
  - `plugins/temporal-backend-module-llm/src/service/llm/`
  - `plugins/temporal-module-llm/src/index.ts`
  - `plugins/temporal-module-llm/src/alpha.tsx`
  - `plugins/temporal-module-llm/src/api.ts`
  - `plugins/temporal-module-llm/src/components/llmStepExtension.tsx`
  - `plugins/temporal-module-llm/src/components/LlmPanel.tsx`
- **對照 commit**：`5284fd2`
- **讀法等級**：`line-by-line`（逐行讀）

## 問題

LLM 前後端模組怎麼辨識模型呼叫、提供完整詳情路由，並擴充流程圖、側欄與時間軸？

## 結論

LLM 模組只透過 `temporal-node/alpha` 與 `temporal-react` 的擴充介面接到核心外掛。

- **流程圖擴充器**：`temporalModuleLlm` 在 `temporalGraphExtensionPoint` 註冊 `createLlmGraphEnricher`，替模型呼叫、工具呼叫與 Event Group 加上 `extensions.llm`。
- **詳情路由**：後端掛載 `GET .../runs/:runId/llm-calls/:eventId`，經 `temporalAccessServiceRef` 授權並經 `temporalHistoryStepsServiceRef` 讀取解析步驟。
- **前端步驟擴充**：`temporalLlmStepExtension`（舊系統）與 `temporalLlmStepExtensionBlueprint`（`./alpha`）繪製模型卡片、工具虛線邊與時間軸 token 欄位。
- **缺裝提示**：`LlmPanel` 透過 `LlmCallClient` 抓完整紀錄，只在前端裝模組時以 `LLM_MODULE_MISSING_MESSAGE` 提示。

## 敘述

工程師在 Backstage 打開一筆 AI 代理流程執行。`temporal-backend` 處理 `/graph` 時，已註冊的 LLM 擴充器以 `vercelAiSdkAdapter` 與 `openaiAgentsAdapter` 掃描解析後的步驟。它會把模型名稱、token 用量與推斷的工具邊寫進 `extensions.llm`。前端的 `temporalLlmStepExtension` 隨即畫出模型卡片與虛線邊。點選模型呼叫後，`LlmPanel` 透過 `LlmCallClient` 呼叫 `GET .../llm-calls/:eventId` 顯示提示詞、回應與工具參數。

## 流程圖

![LLM 後端流程圖擴充器、模型呼叫詳情路由與前端步驟擴充流程](../images/code-tour-15-module-llm.excalidraw.svg)

## 逐步解釋

1. **在 `temporalGraphExtensionPoint` 註冊流程圖擴充器。**
   - **做什麼**：`temporalModuleLlm` 在後端啟動時呼叫 `temporalGraphExtensionPoint.addGraphEnricher(createLlmGraphEnricher())`。
   - **為什麼**：讓核心 `/graph` 回應帶上 LLM 摘要，同時不讓 `temporal-backend` 耦合任何 AI SDK。
   - **在哪裡**：
     - `plugins/temporal-backend-module-llm/src/module.ts#temporalModuleLlm`
     - `plugins/temporal-backend-module-llm/src/service/llmGraphEnricher.ts#createLlmGraphEnricher`
2. **透過配接器辨識模型與工具呼叫。**
   - **做什麼**：`readLlmSteps` 在解析後的歷史步驟上執行 `vercelAiSdkAdapter` 與 `openaiAgentsAdapter`（`readModelCall`、`readToolCall`），並限制推斷工具請求上限（`MAX_INFERRED_TOOL_REQUESTS_PER_CALL = 500`、`MAX_INFERRED_TOOL_REQUESTS = 2000`）。
   - **為什麼**：支援多種 AI 代理框架，並避免超長歷史造成配對爆量。
   - **在哪裡**：
     - `plugins/temporal-backend-module-llm/src/service/llm/llm.ts#readLlmSteps`
     - `plugins/temporal-backend-module-llm/src/service/llm/vercelAiSdk.ts#vercelAiSdkAdapter`
     - `plugins/temporal-backend-module-llm/src/service/llm/openaiAgents.ts#openaiAgentsAdapter`
3. **將 `extensions.llm` 摘要寫入節點與群組。**
   - **做什麼**：`summarizeModelCall` 把模型名稱、耗時、token 用量與工具呼叫中繼資料寫入步驟節點的 `extensions.llm`。`createLlmGraphEnricher` 的 `enrichEventGroups` 再彙總 token 用量與呼叫次數到 Event Group。
   - **為什麼**：維持 `/graph` 回應精簡，同時提供卡片與時間軸所需的統計欄位。
   - **在哪裡**：
     - `plugins/temporal-backend-module-llm/src/service/llm/llm.ts#summarizeModelCall`
     - `plugins/temporal-backend-module-llm/src/service/llmGraphEnricher.ts#createLlmGraphEnricher`
4. **驗證詳情路由參數並授權。**
   - **做什麼**：`createRouter` 掛載 `GET /namespaces/:namespace/workflows/:workflowId/runs/:runId/llm-calls/:eventId`，驗證 `eventId` 並經 `temporalAccessServiceRef.loadWorkflow` 檢查讀取權限。
   - **為什麼**：套用與核心單一 Run 路由完全一致的實體歸屬與讀取授權。
   - **在哪裡**：
     - `plugins/temporal-backend-module-llm/src/router.ts#createRouter`
5. **經由 `temporalHistoryStepsServiceRef` 讀取解析步驟。**
   - **做什麼**：`LlmWorkflowQueries.llmCall` 呼叫 `temporalHistoryStepsServiceRef`，依核心外掛的事件上限與解碼器讀取歷史並取出指定模型呼叫。
   - **為什麼**：不重複實作歷史分頁，也不匯入 `temporal-backend` 內部程式。
   - **在哪裡**：
     - `plugins/temporal-backend-module-llm/src/service/LlmWorkflowQueries.ts#LlmWorkflowQueries`
6. **回傳完整呼叫詳情並保護截斷與錯誤資訊。**
   - **做什麼**：路由回傳 `record`（若有原始資料則含 `raw`）。當 Payload 尚未完成、經編解碼器編碼或位於 External Storage 時，改回傳 `unavailable`／`external`。收到 404 時註明歷史是否截斷，5xx 時遮蔽內部細節。
   - **為什麼**：在紀錄缺少、外部儲存或歷史截斷時能說明原因，且不外洩伺服器錯誤細節。
   - **在哪裡**：
     - `plugins/temporal-backend-module-llm/src/router.ts#createRouter`
     - `plugins/temporal-backend-module-llm/src/service/LlmWorkflowQueries.ts#LlmWorkflowQueries`
7. **在兩套前端系統註冊步驟擴充。**
   - **做什麼**：舊前端透過 `stepExtensions` prop 傳入 `temporalLlmStepExtension`。新前端系統安裝 `temporalLlmStepExtensionBlueprint`（`temporal-step-extension:temporal/llm`）。
   - **為什麼**：沒有 AI 流程的 app 兩套套件都不必裝，且新舊前端共用同一份擴充定義。
   - **在哪裡**：
     - `plugins/temporal-module-llm/src/index.ts#temporalLlmStepExtension`
     - `plugins/temporal-module-llm/src/alpha.tsx#temporalLlmStepExtensionBlueprint`
     - `plugins/temporal-module-llm/src/components/llmStepExtension.tsx#temporalLlmStepExtension`
8. **繪製模型卡片、工具虛線邊與時間軸欄位。**
   - **做什麼**：`temporalLlmStepExtension` 繪製模型呼叫方塊（`llmBoxTitle`、`llmStatsText`）、工具呼叫虛線邊（由 `temporal-llm-tool-edge` class 搭配 CSS 樣式呈現）與時間軸 token 欄位（`tokensText`）。
   - **為什麼**：在核心流程圖與時間軸內直接呈現 AI 推理與工具呼叫步驟。
   - **在哪裡**：
     - `plugins/temporal-module-llm/src/components/llmStepExtension.tsx#temporalLlmStepExtension`
     - `plugins/temporal-module-llm/src/components/llmText.ts#llmStatsText`
9. **在 `LlmPanel` 檢視完整模型呼叫紀錄。**
   - **做什麼**：`LlmPanel` 透過 `LlmCallClient` 抓取完整紀錄，於 `MAX_TEXT_CHARS`（50,000）與 `MAX_ITEMS`（200）處截斷顯示。收到代表缺少後端模組的原始 404 時，顯示 `LLM_MODULE_MISSING_MESSAGE`。
   - **為什麼**：避免超長提示詞拖慢瀏覽器，並在漏裝後端模組時給出明確提示。
   - **在哪裡**：
     - `plugins/temporal-module-llm/src/components/LlmPanel.tsx#LlmPanel`
     - `plugins/temporal-module-llm/src/api.ts#LlmCallClient`
     - `plugins/temporal-module-llm/src/api.ts#LLM_MODULE_MISSING_MESSAGE`

## 規則表

| 規則                                                                                     | 守住它的測試                                                                                                                                                                                        |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| LLM 模型呼叫路由驗證 `eventId`、檢查讀取權限、404 時註明截斷並遮蔽 5xx 內部細節          | `plugins/temporal-backend-module-llm/src/router.test.ts`、`plugins/temporal-backend-module-llm/src/llmRoutes.test.ts`、`plugins/temporal-backend-module-llm/src/service/LlmWorkflowQueries.test.ts` |
| 流程圖擴充器辨識 Vercel AI SDK 與 OpenAI Agents 呼叫，並限制推斷工具連結上限             | `plugins/temporal-backend-module-llm/src/service/llm/llm.test.ts`                                                                                                                                   |
| LLM 前端模組在兩套前端系統註冊步驟擴充，並在原始 404 時顯示 `LLM_MODULE_MISSING_MESSAGE` | `plugins/temporal-module-llm/src/alpha.test.tsx`、`plugins/temporal-module-llm/src/components/llm.test.tsx`                                                                                         |

## 延伸

- [名詞表](../glossary.md)
- [程式導讀 9：選用模組總覽](09-modules.md)
- [程式導讀 4：事件紀錄到流程圖](04-history-to-graph.md)
- [任務 13：檢視 LLM 模型與工具呼叫](../user-guide/13-inspect-llm-calls.md)
