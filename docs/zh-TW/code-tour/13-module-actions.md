# 程式導讀 13：Actions Registry 模組

[English](../../code-tour/13-module-actions.md) | 繁體中文

- **涵蓋路徑**：
  - `plugins/temporal-backend-module-actions/src/index.ts`
  - `plugins/temporal-backend-module-actions/src/module.ts`
  - `plugins/temporal-backend-module-actions/src/actions.ts`
  - `plugins/temporal-node/src/client.ts`
- **對照 commit**：`5284fd2`
- **讀法等級**：`line-by-line`（逐行讀）

## 問題

`temporal-backend-module-actions` 怎麼安全地把 Temporal 操作開放給 AI 助理與 MCP 用戶端？

## 結論

`temporal-backend-module-actions` 透過 `TemporalPluginClient` 在 Backstage Actions Registry 註冊 5 個動作。

- **唯讀動作**：`list-workflows` 與 `get-workflow` 標記為 `readOnly`，使用者與服務主體都能呼叫。
- **寫入防護**：`start-workflow`、`signal-workflow` 與 `update-workflow` 預設拒絕非使用者主體，除非 `temporal.actions.allowServiceWrites` 為 `true`。
- **代理授權**：所有呼叫皆經 `TemporalPluginClient` 帶 `onBehalfOf` token，由 `temporal-backend` 執行權限與稽核。
- **輸出消毒**：`get-workflow` 過濾原始 Payload 與 stack trace，全部動作皆遮蔽 5xx 內部細節。

## 敘述

透過 MCP 連線的 AI 助理呼叫 `get-workflow` 查詢失敗的執行。`temporalActionsModule` 驗證輸入後，帶著登入者的 `onBehalfOf` token 呼叫 `/api/temporal/...`，取得執行詳情與步驟摘要。回傳給助理前，`actions.ts` 移除 Payload 內容與 stack trace，避免敏感資料進入模型上下文。若助理在 `allowServiceWrites` 為 `false` 時以 service token 呼叫 `signal-workflow`，模組在接觸 `temporal-backend` 前就直接拒絕。

## 流程圖

![Actions Registry 模組的寫入防護、TemporalPluginClient 代理與輸出消毒流程](../images/code-tour-13-module-actions.excalidraw.svg)

## 逐步解釋

1. **在後端啟動時註冊 5 個動作。**
   - **做什麼**：`temporalActionsModule` 注入 `actionsRegistry`（`actionsRegistryServiceRef`）、`discovery`、`auth`、`config` 與 `catalog`，再呼叫 `registerTemporalActions`。
   - **為什麼**：不需匯入 `temporal-backend`，即可讓 AI 助理與 MCP 用戶端操作 Temporal。
   - **在哪裡**：
     - `plugins/temporal-backend-module-actions/src/module.ts#temporalActionsModule`
     - `plugins/temporal-backend-module-actions/src/actions.ts#registerTemporalActions`
2. **提供唯讀查詢動作。**
   - **做什麼**：`list-workflows` 必填 `entityRef`，列出該 catalog 實體近期的流程執行。`get-workflow` 讀取執行中繼資料，並以 `STEP_KINDS`、`RUNNING` 與 `FAILED` 整理步驟摘要。
   - **為什麼**：提供精簡的流程狀態，不把冗長的原始 Event History 塞進模型上下文。
   - **在哪裡**：
     - `plugins/temporal-backend-module-actions/src/actions.ts#STEP_KINDS`
     - `plugins/temporal-backend-module-actions/src/actions.ts#RUNNING`
     - `plugins/temporal-backend-module-actions/src/actions.ts#FAILED`
3. **預設擋下非使用者的寫入動作。**
   - **做什麼**：`start-workflow`、`signal-workflow` 與 `update-workflow` 檢查呼叫者憑證，除非 `temporal.actions.allowServiceWrites` 為 `true`，否則拒絕非使用者主體。訊息名稱上限為 `MAX_MESSAGE_NAME_LENGTH`（200）。
   - **為什麼**：避免未授權的服務 token 在無人確認下修改流程狀態。
   - **在哪裡**：
     - `plugins/temporal-backend-module-actions/src/actions.ts#registerTemporalActions`
     - `plugins/temporal-backend-module-actions/src/actions.ts#MAX_MESSAGE_NAME_LENGTH`
4. **透過 `TemporalPluginClient` 代理請求。**
   - **做什麼**：全部 5 個動作都經由 `TemporalPluginClient` 帶 `onBehalfOf` token 呼叫 `/api/temporal/...`，並把關閉控制路由的 404 轉成 `CONTROL_DISABLED_MESSAGE`。
   - **為什麼**：確保 AI 助理走與人類使用者完全相同的權限政策、Namespace 白名單與稽核紀錄。
   - **在哪裡**：
     - `plugins/temporal-node/src/client.ts#TemporalPluginClient`
     - `plugins/temporal-node/src/client.ts#CONTROL_DISABLED_MESSAGE`
5. **消毒回應內容與 5xx 錯誤。**
   - **做什麼**：`get-workflow` 省略步驟 Payload 與 stack trace。所有動作保留安全的 4xx 訊息，並以固定文字遮蔽 5xx 內部錯誤。只有類型列在 `temporal.actions.resultSummary.workflowTypes`、且狀態為 `Completed` 的執行才會讀取結果，而且只回傳有長度上限的 `summary` 與 `artifacts`。
   - **為什麼**：縮小 prompt injection 攻擊面，避免敏感 Payload 或後端細節外洩至外部 LLM 供應商。
   - **在哪裡**：
     - `plugins/temporal-backend-module-actions/src/actions.ts#registerTemporalActions`
     - `plugins/temporal-backend-module-actions/src/statusExtras.ts#summarizeResult`
6. **告知執行正在等核准。**
   - **做什麼**：執行中且 `ApprovalPending` search attribute 為 true 的流程，`get-workflow` 會回傳 `inputRequired` 與 `awaited`（來自 `ApprovalGroups`，沒有時用該次執行的核准人）。執行結束後兩者都不回傳。執行中且 `ReauthPending` search attribute 為 true 的流程，會回傳 `reauthRequired`。
   - **為什麼**：讓追蹤長時間流程的呼叫方不必自己讀 search attribute，就能顯示該由誰核准。
   - **在哪裡**：
     - `plugins/temporal-backend-module-actions/src/statusExtras.ts#approvalSignalOf`

## 規則表

| 規則                                                                                                | 守住它的測試                                                                                                                                                                                             |
| --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `temporal.actions.allowServiceWrites` 預設 `false`，在 `start`、`signal`、`update` 拒絕非使用者主體 | `plugins/temporal-backend-module-actions/src/actions.test.ts`、`plugins/temporal-backend-module-actions/src/module.test.ts`                                                                              |
| `get-workflow` 過濾步驟摘要中的 Payload 與 stack trace                                              | `plugins/temporal-backend-module-actions/src/actions.test.ts`、`plugins/temporal-backend-module-actions/src/actions.backend.test.ts`                                                                     |
| `get-workflow` 在流程類型未被允許時不讀取結果，且只回傳有長度上限的 `summary` 與安全的 `artifacts`  | `plugins/temporal-backend-module-actions/src/statusExtras.test.ts`、`plugins/temporal-backend-module-actions/src/actions.test.ts`、`plugins/temporal-backend-module-actions/src/actions.backend.test.ts` |
| `inputRequired` 與 `awaited` 只在執行中的流程等核准時出現                                           | `plugins/temporal-backend-module-actions/src/statusExtras.test.ts`、`plugins/temporal-backend-module-actions/src/actions.backend.test.ts`                                                                |
| 遮蔽 5xx 內部細節，同時保留明確的 4xx 驗證與關閉控制訊息                                            | `plugins/temporal-backend-module-actions/src/actions.test.ts`                                                                                                                                            |
| 全部動作透過 `TemporalPluginClient` 將原呼叫者身分代理至 `/api/temporal/...`                        | `plugins/temporal-backend-module-actions/src/actions.backend.test.ts`                                                                                                                                    |

## 延伸

- [名詞表](../glossary.md)
- [程式導讀 9：選用模組總覽](09-modules.md)
- [程式導讀 5：安全邊界](05-security.md)
- [任務 04：安裝選用模組](../user-guide/04-install-optional-modules.md)
