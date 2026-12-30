# 程式導讀 9：選用模組

[English](../../code-tour/09-modules.md) | 繁體中文

- **涵蓋路徑**：
  - `plugins/temporal-node/src/client.ts`
  - `plugins/temporal-module-approvals/src/`
  - `plugins/temporal-backend-module-zigflow/src/`
  - `plugins/temporal-module-zigflow/src/`
  - `plugins/scaffolder-backend-module-temporal/src/`
  - `plugins/scaffolder-module-temporal/src/`
  - `plugins/temporal-backend-module-actions/src/`
  - `plugins/temporal-backend-module-llm/src/`
  - `plugins/temporal-module-llm/src/`
  - `plugins/temporal/src/ui.ts`
- **對照 commit**：`df66215`
- **讀法等級**：`line-by-line`（逐行讀）

## 問題

Approvals、Zigflow、Scaffolder、Actions、LLM 模組怎麼接到核心？

## 結論

八個選用模組一律透過公開介面接到核心外掛。介面包含 `temporal-common`、`temporal-node`、`temporal-react`、`temporal/ui` 與 `temporalPlugin`（Zigflow 舊系統分頁）。每組模組皆有對應的獨立深入導讀：

- **Approvals（[程式導讀 11](11-module-approvals.md)）**：讀取 `TemporalWorkflow` 的 `spec.approval`，透過 `temporalApiRef` 查詢並送出簽核，並用 `temporal/ui` 顯示表單與 Payload。
- **Scaffolder（[程式導讀 12](12-module-scaffolder.md)）**：後端透過 `TemporalPluginClient` 帶 `onBehalfOf` token 呼叫 `/api/temporal/...`，因此套用核心權限與稽核（預設 `allowServiceWrites: false`）。前端提供流程選擇器與任務完成後自動跳轉至 `temporalWorkflowUrl`。
- **Actions Registry（[程式導讀 13](13-module-actions.md)）**：透過 `TemporalPluginClient` 開放 5 個 AI／MCP 動作，同樣套用核心權限與稽核（預設 `allowServiceWrites: false`）。`get-workflow` 會過濾 Payload 並遮蔽 5xx 錯誤。
- **Zigflow（[程式導讀 14](14-module-zigflow.md)）**：後端掛在 `pluginId: 'temporal'`，透過 `temporalAccessServiceRef` 授權並以沙盒讀取定義檔。前端用 `temporal/ui` 將執行狀態疊加到 YAML 定義圖。
- **LLM（[程式導讀 15](15-module-llm.md)）**：後端透過 `temporalGraphExtensionPoint` 與 `temporalHistoryStepsServiceRef` 擴充圖表與模型呼叫路由。前端以步驟擴充接進流程圖、側欄與時間軸。

## 敘述

開發者在 Backstage 軟體範本裡用流程選擇器啟動核准流程，接著等待核准並開啟 **Definition** 分頁檢視 YAML 定義。Scaffolder 後端動作先確認啟動者是一般使用者，再代表該使用者透過 HTTP 呼叫核心後端啟動流程。流程執行期間，簽核人在 `/temporal-approvals` 檢視摘要查詢並送出核准，同時 `temporal:workflow:wait` 持續輪詢狀態與 `ApprovalPending` 屬性，即使流程被暫停也不會誤判結束。使用者切換到 **Definition** 分頁時，Zigflow 後端驗證權限與網址白名單，並在安全上限內解析 YAML。前端則將執行中步驟的狀態上色疊加在定義圖上。

## 流程圖

![Approvals、Scaffolder、Actions、Zigflow 與 LLM 模組對接核心外掛的流程](../images/code-tour-09-modules.excalidraw.svg)

## 逐步解釋

1. **挑選流程、執行 Scaffolder 啟動動作並在完成後自動跳轉。**
   - **做什麼**：`TemporalWorkflowPicker` 以目前登入者身分透過 `temporalApiRef` 列出流程。執行 `createTemporalWorkflowStartAction`（`temporal:workflow:start`）時，除非 `temporal.scaffolder.allowServiceWrites` 為 `true`，否則拒絕非使用者主體，通過後在 `ctx.checkpoint` 內以確定性 Workflow ID、`REJECT_DUPLICATE` 與選用 `approvers` 啟動流程。當任務輸出 `temporalWorkflowUrl` 時，`TemporalTemplateOutputs`（舊系統）或 `temporalTasksAutoRedirectExtension`（`./alpha`）以 `extractSafeTemporalRedirectTarget` 確認是指向 Temporal 頁面的同源 `http(s)` 網址、去掉 app basename 後跳轉。
   - **為什麼**：防止 service token 繞過使用者政策、避免重試時重複啟動，並在阻絕開放式轉址的前提下直接帶使用者看流程。
   - **在哪裡**：
     - `plugins/scaffolder-module-temporal/src/components/TemporalWorkflowPicker.tsx#TemporalWorkflowPicker`
     - `plugins/scaffolder-module-temporal/src/components/TemporalTaskRedirectObserver.tsx#TemporalTemplateOutputs`
     - `plugins/scaffolder-module-temporal/src/alpha.ts#temporalTasksAutoRedirectExtension`
     - `plugins/scaffolder-backend-module-temporal/src/module.ts#scaffolderTemporalModule`
     - `plugins/scaffolder-backend-module-temporal/src/actions.ts#createTemporalWorkflowStartAction`
2. **代表原呼叫者轉發 HTTP 請求。**
   - **做什麼**：`TemporalPluginClient` 呼叫 `auth.getPluginRequestToken({ onBehalfOf, targetPluginId: 'temporal' })` 換發目標外掛 token，再送 HTTP 請求至 `/api/temporal/...`。若控制路由未掛載，會將 404 轉成 `CONTROL_DISABLED_MESSAGE`。
   - **為什麼**：讓所有權限、Namespace 白名單、Search Attribute 與稽核集中在 `temporal-backend`。
   - **在哪裡**：
     - `plugins/temporal-node/src/client.ts#TemporalPluginClient`
     - `plugins/temporal-node/src/client.ts#CONTROL_DISABLED_MESSAGE`
3. **等待完成或 Search Attribute 並送出核准。**
   - **做什麼**：`createTemporalWorkflowWaitAction`（`temporal:workflow:wait`）用 `resolveWorkflowNamespace` 解析 Namespace，並以指數退避（5 秒至 30 秒，最長 3,600 秒）輪詢。輪詢會跟隨 `ContinuedAsNew` 鏈、對 `Paused` 保持等待，並將 `true` 與 `[true]` 都視為布林屬性成立。`temporal:workflow:signal` 與 `temporal:workflow:update` 套用相同的 `allowServiceWrites` 檢查。
   - **為什麼**：相容未定型 TypeScript SDK 寫入的 `[true]` 屬性，並妥善支援長時間人工核准。
   - **在哪裡**：
     - `plugins/scaffolder-backend-module-temporal/src/actions.ts#createTemporalWorkflowWaitAction`
     - `plugins/scaffolder-backend-module-temporal/src/actions.ts#createTemporalWorkflowSignalAction`
     - `plugins/scaffolder-backend-module-temporal/src/actions.ts#createTemporalWorkflowUpdateAction`
     - `plugins/temporal-node/src/workflowNamespace.ts#resolveWorkflowNamespace`
4. **透過 Backstage actions registry 開放 AI／MCP 動作。**
   - **做什麼**：`temporalActionsModule` 經由 `registerTemporalActions` 註冊 5 個動作（`list-workflows`、`get-workflow`、`start-workflow`、`signal-workflow`、`update-workflow`）。預設擋下非使用者寫入，`get-workflow` 過濾 Payload 與 stack trace，並對代理程式隱藏 5xx 內部細節。
   - **為什麼**：讓 AI agent 與 MCP client 走跟人類完全一致的授權與稽核管線。
   - **在哪裡**：
     - `plugins/temporal-backend-module-actions/src/module.ts#temporalActionsModule`
     - `plugins/temporal-backend-module-actions/src/actions.ts#registerTemporalActions`
5. **以沙盒安全讀取 Zigflow YAML 定義檔。**
   - **做什麼**：`temporalModuleZigflow` 掛載 `GET /entities/:kind/:namespace/:name/definition`，透過 `temporalAccessServiceRef` 檢查 `temporal.workflow.read`。接著用 `resolveDefinitionTarget` 驗證目標（拒絕控制字元與 `%3f`／`%23`），並套用 `temporal.definitions.allow`、`readFileLimited`（`realpath` + `O_NOFOLLOW`）、快取、限流與 `parseDefinition`（`MAX_ALIAS_COUNT = 20`）。
   - **為什麼**：在不耦合 `temporal-backend` 內部實作的前提下，阻擋 SSRF、符號連結競態與 YAML 炸彈。
   - **在哪裡**：
     - `plugins/temporal-backend-module-zigflow/src/module.ts#temporalModuleZigflow`
     - `plugins/temporal-backend-module-zigflow/src/service/definition.ts#DefinitionReader`
     - `plugins/temporal-backend-module-zigflow/src/service/definitionTarget.ts#resolveDefinitionTarget`
     - `plugins/temporal-backend-module-zigflow/src/service/definitionYaml.ts#parseDefinition`
6. **建立並排版 Zigflow 定義圖。**
   - **做什麼**：`EntityTemporalDefinitionContentPage` 將 `DefinitionClient` 作為 `DefinitionSource` 注入 `DefinitionContent`。`buildDefinitionGraph` 將 Serverless Workflow 任務轉成節點與邊，`DefinitionGraph` 呼叫 `temporal/ui` 的 `layoutSteps`（TB 方向）與 `GraphCanvas`，捕捉 `RangeError` 以維持 YAML 檢視可用。
   - **為什麼**：重用核心畫布元件，同時讓顯示元件與傳輸層解耦。
   - **在哪裡**：
     - `plugins/temporal-module-zigflow/src/components/definition/DefinitionContentPage.tsx#EntityTemporalDefinitionContentPage`
     - `plugins/temporal-module-zigflow/src/components/definition/dslGraph.ts#buildDefinitionGraph`
     - `plugins/temporal-module-zigflow/src/components/definition/DefinitionGraph.tsx#DefinitionGraph`
     - `plugins/temporal/src/ui.ts#layoutSteps`
7. **把即時執行狀態疊加到定義圖。**
   - **做什麼**：`DefinitionContent` 透過 `temporalApiRef` 抓取近期執行與選定 Run 的流程圖，並用 `taskIdentities` 建立確定性任務對應（略過同名歧義）。再以 `overlayRun` 為節點上色，歷史截斷時將未對應任務標成 `Unknown`。
   - **為什麼**：讓靜態 YAML 定義直接對映實際的 Temporal 執行進度。
   - **在哪裡**：
     - `plugins/temporal-module-zigflow/src/components/definition/DefinitionContent.tsx#DefinitionContent`
     - `plugins/temporal-module-zigflow/src/components/definition/overlay.ts#taskIdentities`
     - `plugins/temporal-module-zigflow/src/components/definition/overlay.ts#overlayRun`
8. **辨識並檢視 LLM 模型與工具呼叫。**
   - **做什麼**：`temporalModuleLlm` 透過 `temporalGraphExtensionPoint` 加入 `createLlmGraphEnricher`，讓流程圖的模型呼叫、工具呼叫步驟與 Event Group 帶上 `extensions.llm`。它也掛上 `GET .../runs/:runId/llm-calls/:eventId`，以 `temporalAccessServiceRef.loadWorkflow` 授權，並在 `LlmWorkflowQueries.llmCall` 中經 `temporalHistoryStepsServiceRef` 讀取解析好的步驟。前端的 `temporalLlmStepExtension`（舊系統用 `stepExtensions` prop，新前端系統用 `temporalLlmStepExtensionBlueprint`）負責畫模型呼叫方塊、工具呼叫虛線箭頭、時間軸圖示與 token 欄位，`LlmPanel` 則透過 `LlmCallClient` 取得完整紀錄。
   - **為什麼**：沒有 AI 流程的 app 兩個套件都不必裝；兩個模組只透過 `temporal-node/alpha` 與 `temporal-react` 的介面運作，只裝前端模組時會顯示明確的 `LLM_MODULE_MISSING_MESSAGE`。
   - **在哪裡**：
     - `plugins/temporal-backend-module-llm/src/module.ts#temporalModuleLlm`
     - `plugins/temporal-backend-module-llm/src/router.ts#createRouter`
     - `plugins/temporal-backend-module-llm/src/service/LlmWorkflowQueries.ts#LlmWorkflowQueries`
     - `plugins/temporal-module-llm/src/components/llmStepExtension.tsx#temporalLlmStepExtension`
     - `plugins/temporal-module-llm/src/components/LlmPanel.tsx#LlmPanel`
     - `plugins/temporal-module-llm/src/api.ts#LlmCallClient`
9. **在 `/temporal-approvals` 集中檢視與簽核待審流程。**
   - **做什麼**：`TemporalApprovalsPage`（或 `./alpha` 的 `temporalApprovalsPage`，以及首頁用的 `TemporalPendingApprovalsCard`）掃描含 `spec.approval` 的 `TemporalWorkflow` 實體，透過 `temporalApiRef` 依各 `searchAttribute` 查詢執行中的待審流程，並結合登入者 `ownershipEntityRefs` 與 `approvers`／`initiator` 屬性支援 **Awaiting my approval**、**Initiated by me** 與 **All pending** 三種篩選。點開列後由 `ApprovalDrawer` 執行選用 `summaryQuery`，並透過 `temporalApiRef` 送出 `approve` 或 `reject` 訊息；送出時由 `temporal-backend` 檢查 `temporal.workflow.signal` 或 `temporal.workflow.update`，沒有權限時抽屜顯示 403 錯誤。
   - **為什麼**：不需額外後端模組即可提供統一簽核收件匣，且所有簽核動作照走 `temporal-backend` 既有權限與稽核。
   - **在哪裡**：
     - `plugins/temporal-module-approvals/src/alpha.tsx#temporalApprovalsPage`
     - `plugins/temporal-module-approvals/src/components/TemporalApprovalsPage.tsx#TemporalApprovalsPage`
     - `plugins/temporal-module-approvals/src/components/ApprovalDrawer.tsx#ApprovalDrawer`
     - `plugins/temporal-module-approvals/src/components/TemporalPendingApprovalsCard.tsx#TemporalPendingApprovalsCard`

## 規則表

| 規則                                                                                                                  | 守住它的測試                                                                                                                                                                                                                    |
| --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TemporalPluginClient` 代理原呼叫者 token、轉換 401 與關閉控制 404，並擷取 `continuedAsNewRunIdOf`                    | `plugins/temporal-node/src/client.test.ts`、`plugins/temporal-backend/src/temporalPluginClient.backend.test.ts`                                                                                                                 |
| `temporal.scaffolder.allowServiceWrites` 預設 `false`；寫入動作拒絕非使用者，唯讀 `wait` 允許                         | `plugins/scaffolder-backend-module-temporal/src/actions.test.ts`、`plugins/scaffolder-backend-module-temporal/src/module.test.ts`                                                                                               |
| `temporal:workflow:wait` 同時接受 `true` 與 `[true]` 布林屬性，且對 `Paused` 保持等待                                 | `plugins/scaffolder-backend-module-temporal/src/actions.test.ts`、`plugins/scaffolder-backend-module-temporal/src/actions.backend.test.ts`                                                                                      |
| `temporal.actions.allowServiceWrites` 預設 `false` 保護寫入動作；`get-workflow` 過濾 Payload 與 5xx 細節              | `plugins/temporal-backend-module-actions/src/actions.test.ts`、`plugins/temporal-backend-module-actions/src/module.test.ts`、`plugins/temporal-backend-module-actions/src/actions.backend.test.ts`                              |
| Zigflow 拒絕 `%3f`／`%23`、強制網址白名單、`realpath`/`O_NOFOLLOW`、限流與 YAML `RangeError` 上限                     | `plugins/temporal-backend-module-zigflow/src/service/definition.test.ts`、`plugins/temporal-backend-module-zigflow/src/service/definitionYaml.rangeError.test.ts`、`plugins/temporal-backend-module-zigflow/src/router.test.ts` |
| `DefinitionGraph` 捕捉 `layoutSteps` 拋出的 `RangeError`，且 TB 座標符合 `definitionLayoutBaseline.ts`                | `plugins/temporal-module-zigflow/src/components/definition/DefinitionGraph.test.tsx`、`plugins/temporal-module-zigflow/src/components/definition/definition.test.ts`                                                            |
| Zigflow 分頁元件由 prop 接收 `DefinitionSource`，不自行建立 client                                                    | `.dependency-cruiser.cjs`（`yarn lint:deps`）、`plugins/temporal-module-zigflow/src/components/definition/DefinitionContent.test.tsx`                                                                                           |
| `TemporalWorkflowPicker` 依 `workflowId` 去重，且任務自動跳轉只導向同源的 `http(s)` 網址                              | `plugins/scaffolder-module-temporal/src/picker.test.tsx`、`plugins/scaffolder-module-temporal/src/components/TemporalTaskRedirectObserver.test.tsx`、`plugins/scaffolder-module-temporal/src/alpha.test.tsx`                    |
| LLM 模型呼叫路由驗證 `eventId`、檢查讀取權限、404 時註明截斷，並遮蔽 5xx 內部細節                                     | `plugins/temporal-backend-module-llm/src/router.test.ts`、`plugins/temporal-backend-module-llm/src/llmRoutes.test.ts`、`plugins/temporal-backend-module-llm/src/service/LlmWorkflowQueries.test.ts`                             |
| LLM 前端模組在兩套前端系統都註冊步驟擴充                                                                              | `plugins/temporal-module-llm/src/alpha.test.tsx`、`plugins/temporal-module-llm/src/components/llm.test.tsx`                                                                                                                     |
| `TemporalApprovalsPage` 比對 `spec.approval` 實體、依 `ownershipEntityRefs` 篩選、發送簽核訊息，送出時遇 403 顯示錯誤 | `plugins/temporal-module-approvals/src/components/TemporalApprovalsPage.test.tsx`、`plugins/temporal-module-approvals/src/alpha.test.tsx`                                                                                       |

## 延伸

- [名詞表](../glossary.md)
- [程式導讀 1：套件地圖](01-map.md)
- [程式導讀 5：安全邊界](05-security.md)
- [程式導讀 7：流程圖排版](07-graph-layout.md)
