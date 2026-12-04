# 程式導讀 3：操作請求

[English](../../code-tour/03-operation-request.md) | 繁體中文

- **涵蓋路徑**：
  - `plugins/temporal-backend/src/routes/controlRoutes.ts`
  - `plugins/temporal-backend/src/routes/shared.ts`
  - `plugins/temporal-backend/src/services/WorkflowCommands.ts`
  - `plugins/temporal-backend/src/repositories/TemporalWriteRepository.ts`
  - `plugins/temporal-backend/src/repositories/errors.ts`
  - `plugins/temporal-backend/src/services/ScheduleOwnership.ts`
  - `plugins/temporal-backend/src/repositories/TemporalScheduleRepository.ts`
- **對照 commit**：`df66215`
- **讀法等級**：`line-by-line`（逐行讀）

## 問題

一個操作請求怎麼檢查權限、找執行鏈、寫稽核？

## 結論

每個操作在權限與參數驗證前就先建稽核事件，被拒或不合法的嘗試都會留下紀錄。路由先沿用讀取路徑載入流程，再對主實體與比對到的 `TemporalWorkflow` 實體檢查操作權限。針對執行鏈的操作（Cancel、Terminate、Update）改帶 `firstExecutionRunId`，確保打到最新 Run 且不會誤傷另一條執行鏈。`WorkflowCommands` 負責狀態檢查與白名單，`TemporalWriteRepository` 負責期限與錯誤轉換。Pause／Unpause 路由只在 `temporal.control.pauseEnabled` 為 `true` 時掛載，遇到未支援的伺服器時回傳 HTTP 501。

## 敘述

維運人員在未結束的流程詳細頁按下 **Cancel** 並確認對話框。瀏覽器送出 `POST` 取消請求。後端先用消毒後的網址參數建立稽核事件，再載入流程確認讀取權限。接著在歸屬實體上檢查 `temporal.workflow.cancel`，並取出執行鏈的 `firstRunId`。寫入 repository 帶著操作者的 Backstage 身分呼叫 Temporal 取消 API，把執行鏈已結束或換鏈的錯誤轉成 409。最後稽核事件記為成功，路由回傳 HTTP 202。

## 流程圖

![操作請求的權限檢查、執行鏈定位與稽核流程](../images/code-tour-03-operation-request.excalidraw.svg)

## 逐步解釋

1. **最先建立稽核事件。**
   - **做什麼**：`audited` 在載入流程與解析 body 前，先用 `requestWorkflowMeta(req)` 建立稽核事件。無效或過長參數改記為 `<invalid>`（`INVALID_AUDIT_VALUE`）。
   - **為什麼**：被拒或格式錯誤的請求仍會留下乾淨、不受注入的稽核紀錄。
   - **在哪裡**：
     - `plugins/temporal-backend/src/routes/controlRoutes.ts#createControlRouter`
     - `plugins/temporal-backend/src/routes/shared.ts#audited`
     - `plugins/temporal-backend/src/routes/shared.ts#requestWorkflowMeta`
     - `plugins/temporal-backend/src/routes/shared.ts#INVALID_AUDIT_VALUE`
2. **載入流程並確認讀取權限。**
   - **做什麼**：呼叫 `loadRequestWorkflow` 驗證呼叫者身分、檢查路徑 ID、執行讀取／清單授權並取得流程詳情與 `workflow.firstRunId`。
   - **為什麼**：與讀取共用同一套歸屬與 Namespace 檢查，也在授權通過前不洩漏自訂操作 ID 是否存在。
   - **在哪裡**：`plugins/temporal-backend/src/routes/shared.ts#loadRequestWorkflow`
3. **檢查操作權限（必要時雙重實體授權）。**
   - **做什麼**：`authorizeOnWorkflow` 在 `context.entityRef` 上檢查 `temporal.workflow.cancel`；若 `matchedEntityRef` 不同，兩邊都要通過。沒帶 `?entityRef=` 時，會先重新驗證 Search Attribute 裡的 `workflow.entityRef`，或要求無條件 `ALLOW`。
   - **為什麼**：避免透過相依 Component 繞過 `TemporalWorkflow` 的較嚴政策，也防止偽造 Search Attribute。
   - **在哪裡**：`plugins/temporal-backend/src/routes/shared.ts#authorizeOnWorkflow`
4. **定位執行鏈並補齊稽核中繼資料。**
   - **做什麼**：有 `firstRunId` 時組出含 `firstExecutionRunId` 的 `WorkflowChainRef`（否則退回單一 `runId`），再用 `workflowMeta` 補上 `workflowType`、`scope` 與 `firstRunId`。
   - **為什麼**：即使流程已 Continue-As-New，Cancel、Terminate 與 Update 仍會打中同一條執行鏈的現行 Run，不會誤打新鏈。
   - **在哪裡**：
     - `plugins/temporal-backend/src/routes/shared.ts#workflowMeta`
     - `plugins/temporal-backend/src/repositories/TemporalWriteRepository.ts#WorkflowChainRef`
5. **執行路由狀態檢查與 `WorkflowCommands` 分派。**
   - **做什麼**：`routes/controlRoutes.ts` 先檢查狀態（`assertCanReceiveSignal`、`assertAcceptsUpdate`、`assertClosed` 及 Pause／Unpause 守衛）。`WorkflowCommands` 再查白名單（`checkSignal`、`checkUpdate`），並以 `backstage:<主體>` 呼叫 `WorkflowCommands.cancel`。
   - **為什麼**：在分派前擋下不合法狀態，並把白名單、Update 輪詢上限與排程歸屬檢查（`ScheduleOwnership.operable`）留在 service 層。
   - **在哪裡**：
     - `plugins/temporal-backend/src/routes/controlRoutes.ts#createControlRouter`
     - `plugins/temporal-backend/src/services/WorkflowCommands.ts#WorkflowCommands`
     - `plugins/temporal-backend/src/services/ScheduleOwnership.ts#ScheduleOwnership`
6. **發出 Temporal 寫入 RPC 並轉換錯誤。**
   - **做什麼**：`TemporalWriteRepository.cancel` 透過 `callTemporal` 在 `TEMPORAL_DEADLINES.operation`（10 秒）內送出取消請求。執行鏈操作用 `mapChainCommandError` 將 `NOT_FOUND` 轉為 409；Pause／Unpause 用 `mapPauseError` 將 `UNIMPLEMENTED` 或未開功能轉為 501。
   - **為什麼**：把執行鏈已結束或換鏈（409）、伺服器不支援暫停（501）與流程不存在（404）明確分開。
   - **在哪裡**：
     - `plugins/temporal-backend/src/repositories/TemporalWriteRepository.ts#TemporalWriteRepository`
     - `plugins/temporal-backend/src/repositories/errors.ts#mapChainCommandError`
     - `plugins/temporal-backend/src/repositories/errors.ts#mapPauseError`
     - `plugins/temporal-backend/src/repositories/errors.ts#mapCommandError`
7. **關閉稽核事件並回傳回應。**
   - **做什麼**：成功時 `audited` 呼叫 `event.success()`（Rerun 補上 `newWorkflowId`／`newRunId`，Start 補上 `workflowId`／`runId`）並回傳 `202 {}`；失敗時呼叫 `event.fail()` 並重拋錯誤。
   - **為什麼**：確保每一筆開啟的稽核事件都記錄最終結果。
   - **在哪裡**：`plugins/temporal-backend/src/routes/shared.ts#audited`

## 規則表

| 規則                                                                                                                       | 守住它的測試                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 每個操作與 Query 在權限與 body 驗證前建立稽核事件；無效參數記為 `<invalid>`                                                | `plugins/temporal-backend/src/controls.test.ts`、`plugins/temporal-backend/src/queryRoutes.test.ts`                                               |
| `entityRef` 與 `matchedEntityRef` 不同時兩邊都查權限；沒帶 `?entityRef=` 時重新驗證 Search Attribute 實體                  | `plugins/temporal-backend/src/controls.test.ts`、`plugins/temporal-backend/src/operationsWithoutEntityRef.test.ts`                                |
| 自訂操作先完成流程載入與授權，才檢查 `actionId` 是否存在                                                                   | `plugins/temporal-backend/src/controls.test.ts`                                                                                                   |
| Cancel、Terminate、Update 優先以 `firstExecutionRunId` 定位執行鏈，並將鏈 `NOT_FOUND` 轉成 `409`                           | `plugins/temporal-backend/src/repositories/TemporalWriteRepository.test.ts`、`plugins/temporal-backend/src/repositories/errors.test.ts`           |
| Pause／Unpause 僅在 `temporal.control.pauseEnabled` 為 `true` 時掛載，要求 `temporal.workflow.pause`，未支援伺服器轉 `501` | `plugins/temporal-backend/src/controls.test.ts`、`plugins/temporal-backend/src/repositories/errors.test.ts`                                       |
| `WorkflowCommands` 檢查 `allowedSignals`／`allowedUpdates`、Update 最多輪詢 5 次、Rerun 濾掉 `Temporal*` 系統屬性          | `plugins/temporal-backend/src/services/WorkflowCommands.test.ts`、`plugins/temporal-backend/src/repositories/TemporalWriteRepository.test.ts`     |
| 排程操作在實體下檢查 `temporal.workflow.start`；無實體時須同時通過 `canListAll` 與無條件 `temporal.workflow.start`         | `plugins/temporal-backend/src/services/ScheduleOwnership.test.ts`、`plugins/temporal-backend/src/repositories/TemporalScheduleRepository.test.ts` |

## 延伸

- [名詞表](../glossary.md)
- [程式導讀 2：讀取請求](02-read-request.md)
- [程式導讀 5：安全邊界](05-security.md)
- [程式導讀 9：選用模組](09-modules.md)
