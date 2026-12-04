# 程式導讀 12：Scaffolder 模組

[English](../../code-tour/12-module-scaffolder.md) | 繁體中文

- **涵蓋路徑**：
  - `plugins/scaffolder-module-temporal/src/index.ts`
  - `plugins/scaffolder-module-temporal/src/alpha.ts`
  - `plugins/scaffolder-module-temporal/src/components/TemporalWorkflowPicker.tsx`
  - `plugins/scaffolder-module-temporal/src/components/TemporalTaskRedirectObserver.tsx`
  - `plugins/scaffolder-backend-module-temporal/src/module.ts`
  - `plugins/scaffolder-backend-module-temporal/src/actions.ts`
  - `plugins/temporal-node/src/client.ts`
  - `plugins/temporal-node/src/workflowNamespace.ts`
- **對照 commit**：`5284fd2`
- **讀法等級**：`line-by-line`（逐行讀）

## 問題

Scaffolder 前後端模組怎麼挑選流程、代理執行動作、等待完成並自動跳轉？

## 結論

兩個 Scaffolder 模組不直連 Temporal gRPC，而是透過公開邊界串接 Backstage 軟體範本。

- **流程選擇器**：`TemporalWorkflowPicker` 以登入者身分透過 `temporalApiRef` 查詢流程，並依 `workflowId` 去重。
- **代理後端動作**：`scaffolderTemporalModule` 註冊 4 個 `temporal:workflow:*` 動作，經 `TemporalPluginClient` 帶 `onBehalfOf` token 呼叫 `/api/temporal/...`。
- **寫入防護**：寫入動作預設拒絕非使用者主體（`temporal.scaffolder.allowServiceWrites: false`），唯讀 `wait` 允許服務主體呼叫。
- **任務自動跳轉**：範本定義 `output.temporalWorkflowUrl` 時，前端驗證同源 `http(s)` 網址並跳轉至流程頁。

## 敘述

開發者在軟體範本中透過 `TemporalWorkflowPicker` 挑選流程並執行範本。Scaffolder 後端執行 `temporal:workflow:start`，確認呼叫者是一般使用者，再於 `ctx.checkpoint` 內以 `REJECT_DUPLICATE` 啟動流程，輸出 `workflowUrl`（連同 `namespace`、`workflowId`、`runId`）。標準 Software Template 會在範本 `output` 對應 `temporalWorkflowUrl: ${{ steps.<id>.output.workflowUrl }}`。只有 `kind: TemporalTemplate` 會自動補上 `output.temporalWorkflowUrl`。前端跳轉監聽器隨即驗證網址同源並直接開啟新流程頁。需要等待簽核的範本則執行 `temporal:workflow:wait`，以指數退避跨過 `ContinuedAsNew` 與 `Paused` 狀態。

## 流程圖

![Scaffolder 前端流程選擇器、後端動作、TemporalPluginClient 代理與任務自動跳轉](../images/code-tour-12-module-scaffolder.excalidraw.svg)

## 逐步解釋

1. **在範本表單中挑選流程。**
   - **做什麼**：`TemporalWorkflowPicker` 以登入者身分查詢 `temporalApiRef`，套用選用的 `entityRef` 與狀態篩選，並依 `workflowId` 去重。`alpha.ts` 匯出 `temporalWorkflowPickerFormField`，`index.ts` 匯出 `TemporalWorkflowPickerFieldExtension`。
   - **為什麼**：讓表單只列出登入者有權讀取的流程，且不依賴核心 `temporal` 套件。
   - **在哪裡**：
     - `plugins/scaffolder-module-temporal/src/components/TemporalWorkflowPicker.tsx#TemporalWorkflowPicker`
     - `plugins/scaffolder-module-temporal/src/alpha.ts#temporalWorkflowPickerFormField`
     - `plugins/scaffolder-module-temporal/src/index.ts#TemporalWorkflowPickerFieldExtension`
2. **以寫入防護與 checkpoint 啟動流程。**
   - **做什麼**：`createTemporalWorkflowStartAction`（`temporal:workflow:start`）在 `temporal.scaffolder.allowServiceWrites` 非 `true` 時拒絕非使用者主體。通過後在 `ctx.checkpoint` 內以確定性 Workflow ID、`REJECT_DUPLICATE` 與選用 `approvers` 啟動流程，並輸出 `namespace`、`workflowId`、`runId` 與 `workflowUrl`。
   - **為什麼**：防止 service token 繞過使用者權限政策，並避免步驟重試時重複啟動。
   - **在哪裡**：
     - `plugins/scaffolder-backend-module-temporal/src/module.ts#scaffolderTemporalModule`
     - `plugins/scaffolder-backend-module-temporal/src/actions.ts#createTemporalWorkflowStartAction`
3. **透過 `TemporalPluginClient` 代理所有 HTTP 請求。**
   - **做什麼**：`TemporalPluginClient` 呼叫 `auth.getPluginRequestToken({ onBehalfOf, targetPluginId: 'temporal' })` 換發目標外掛 token，再送請求至 `/api/temporal/...`。控制路由未掛載時，將原始 404 轉成 `CONTROL_DISABLED_MESSAGE`。
   - **為什麼**：即使 Scaffolder 跑在獨立後端，權限、Namespace 白名單、Search Attribute 與稽核仍集中在 `temporal-backend`。
   - **在哪裡**：
     - `plugins/temporal-node/src/client.ts#TemporalPluginClient`
     - `plugins/temporal-node/src/client.ts#CONTROL_DISABLED_MESSAGE`
4. **輪詢流程完成或 Search Attribute。**
   - **做什麼**：`createTemporalWorkflowWaitAction`（`temporal:workflow:wait`）用 `resolveWorkflowNamespace` 解析 Namespace，並以指數退避（5 秒至 30 秒，最長 3,600 秒）輪詢。它會追蹤 `ContinuedAsNew` 鏈、對 `Paused` 保持等待，並同時接受 `true` 與 `[true]` 布林屬性。
   - **為什麼**：相容未定型 TypeScript SDK 的 `[true]` 寫法，並安全支援長時間人工簽核。
   - **在哪裡**：
     - `plugins/scaffolder-backend-module-temporal/src/actions.ts#createTemporalWorkflowWaitAction`
     - `plugins/temporal-node/src/workflowNamespace.ts#resolveWorkflowNamespace`
5. **從範本步驟送出 Signal 或 Update。**
   - **做什麼**：`createTemporalWorkflowSignalAction`（`temporal:workflow:signal`）與 `createTemporalWorkflowUpdateAction`（`temporal:workflow:update`）套用相同 `allowServiceWrites` 防護，並檢查訊息名稱長度（`MAX_MESSAGE_NAME_LENGTH = 200`）。
   - **為什麼**：讓所有會改動流程狀態的 Scaffolder 動作遵守同一套寫入安全規則。
   - **在哪裡**：
     - `plugins/scaffolder-backend-module-temporal/src/actions.ts#createTemporalWorkflowSignalAction`
     - `plugins/scaffolder-backend-module-temporal/src/actions.ts#createTemporalWorkflowUpdateAction`
     - `plugins/scaffolder-backend-module-temporal/src/actions.ts#MAX_MESSAGE_NAME_LENGTH`
6. **任務完成時自動跳轉至 `output.temporalWorkflowUrl`。**
   - **做什麼**：`TemporalTemplateOutputs`（舊系統）與 `temporalTasksAutoRedirectExtension`（`./alpha` 子頁包裝）監聽完成任務的範本 `output.temporalWorkflowUrl`。標準 Software Template 需對應 `temporalWorkflowUrl: ${{ steps.<id>.output.workflowUrl }}`。只有 `kind: TemporalTemplate` 會自動補上 `output.temporalWorkflowUrl`。`extractSafeTemporalRedirectTarget` 驗證同源 `http(s)` 網址、去掉 app basename 後在站內導向。
   - **為什麼**：直接帶使用者前往剛啟動的流程，同時阻絕外部開放式轉址與危險協定。
   - **在哪裡**：
     - `plugins/scaffolder-module-temporal/src/components/TemporalTaskRedirectObserver.tsx#extractSafeTemporalRedirectTarget`
     - `plugins/scaffolder-module-temporal/src/components/TemporalTaskRedirectObserver.tsx#TemporalTemplateOutputs`
     - `plugins/scaffolder-module-temporal/src/alpha.ts#temporalTasksAutoRedirectExtension`

## 規則表

| 規則                                                                                               | 守住它的測試                                                                                                                               |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `TemporalPluginClient` 代理原呼叫者 token、轉換 401 與關閉控制 404，並擷取 `continuedAsNewRunIdOf` | `plugins/temporal-node/src/client.test.ts`、`plugins/temporal-backend/src/temporalPluginClient.backend.test.ts`                            |
| `temporal.scaffolder.allowServiceWrites` 預設 `false`；寫入動作拒絕非使用者，唯讀 `wait` 允許      | `plugins/scaffolder-backend-module-temporal/src/actions.test.ts`、`plugins/scaffolder-backend-module-temporal/src/module.test.ts`          |
| `temporal:workflow:wait` 同時接受 `true` 與 `[true]` 布林屬性，且對 `Paused` 保持等待              | `plugins/scaffolder-backend-module-temporal/src/actions.test.ts`、`plugins/scaffolder-backend-module-temporal/src/actions.backend.test.ts` |
| `TemporalWorkflowPicker` 依 `workflowId` 去重並以登入者身分查詢 `temporalApiRef`                   | `plugins/scaffolder-module-temporal/src/picker.test.tsx`、`plugins/scaffolder-module-temporal/src/alpha.test.tsx`                          |
| `extractSafeTemporalRedirectTarget` 只接受同源 `http(s)` 網址並移除 app basename                   | `plugins/scaffolder-module-temporal/src/components/TemporalTaskRedirectObserver.test.tsx`                                                  |

## 延伸

- [名詞表](../glossary.md)
- [程式導讀 9：選用模組總覽](09-modules.md)
- [程式導讀 5：安全邊界](05-security.md)
- [任務 14：從軟體範本啟動流程](../user-guide/14-start-from-template.md)
