# 程式導讀 2：讀取請求

[English](../../code-tour/02-read-request.md) | 繁體中文

- **涵蓋路徑**：
  - `plugins/temporal-backend/src/routes/router.ts`
  - `plugins/temporal-backend/src/routes/params.ts`
  - `plugins/temporal-backend/src/routes/shared.ts`
  - `plugins/temporal-backend/src/access/DefaultTemporalAccessService.ts`
  - `plugins/temporal-backend/src/services/WorkflowQueries.ts`
  - `plugins/temporal-backend/src/services/CatalogWorkflowQueries.ts`
  - `plugins/temporal-backend/src/services/WorkflowListQueries.ts`
  - `plugins/temporal-backend/src/repositories/TemporalReadRepository.ts`
  - `plugins/temporal-backend/src/repositories/temporalCall.ts`
  - `plugins/temporal-backend/src/repositories/errors.ts`
  - `plugins/temporal-node/src/TemporalService.ts`
- **對照 commit**：`df66215`
- **讀法等級**：`structure`（讀結構）

## 問題

一個讀取請求怎麼從路由走到 Temporal？

## 結論

每個讀取請求依序通過路由、授權服務、讀取用的 service 與 repository 四層。路由先驗證網址參數，再交由 `DefaultTemporalAccessService` 載入並授權。權限檢查一定早於 catalog 查詢與 Namespace 白名單檢查，避免無權限者探測資源是否存在。`WorkflowQueries` 每次請求只做一次 `describe`，並快取結束事件供後續重用。所有 Temporal RPC 皆經由 `callTemporal` 執行，統一套用期限、指標、結構化 log 與固定訊息錯誤轉換。

## 敘述

開發者在實體的 Temporal 分頁點開一個 Run。瀏覽器送出帶著 Namespace、Workflow ID、Run ID 與實體參照的 `GET` 請求。後端先取出呼叫者身分，在讀取 catalog 與呼叫 Temporal 之前先檢查 `temporal.workflow.read` 權限。接著確認 Namespace 在白名單內，透過共用 gRPC 連線向 Temporal 呼叫 `describe`。確認該流程歸屬目標實體後，後端補上對應的 `TemporalWorkflow` 實體連結並回傳詳情 JSON。

## 流程圖

![讀取請求從路由走到 Temporal 的流程](../images/code-tour-02-read-request.excalidraw.svg)

## 逐步解釋

1. **比對 HTTP 路由。**
   - **做什麼**：Express 比對 `GET /namespaces/:namespace/workflows/:workflowId/runs/:runId`，呼叫 `loadRequestWorkflow`。
   - **為什麼**：全部單一 Run 讀取路由（包含 `/graph`、`/queries` 與 `/events/:eventId/payloads`）共用同一個載入入口，維持驗證一致。
   - **在哪裡**：
     - `plugins/temporal-backend/src/routes/router.ts#createRouter`
     - `plugins/temporal-backend/src/routes/shared.ts#loadRequestWorkflow`
2. **驗證身分與網址參數。**
   - **做什麼**：取出呼叫者身分，拒絕無效路徑 ID（`.`、`..`、空字串或超過 1,000 字元），並正規化 `entityRef`。
   - **為什麼**：在任何 catalog 或 Temporal 呼叫前擋下不合法輸入。
   - **在哪裡**：
     - `plugins/temporal-backend/src/routes/params.ts#workflowRunRefFromParams`
     - `plugins/temporal-backend/src/routes/params.ts#parseEntityRefParam`
3. **檢查權限並載入 entity context。**
   - **做什麼**：先執行 `authorizeOn(temporalWorkflowReadPermission, entityRef)`，再讀 catalog 並載入最多 20 個相關 `TemporalWorkflow` 實體。
   - **為什麼**：無權限者直接收到 `403`，無法藉錯誤訊息探測實體或 Namespace。
   - **在哪裡**：`plugins/temporal-backend/src/access/DefaultTemporalAccessService.ts#DefaultTemporalAccessService`
4. **檢查 Namespace 白名單。**
   - **做什麼**：確認請求的 Namespace 列在 `temporal.connection.namespaces` 中。
   - **為什麼**：防止後端存取設定範圍外的 Temporal Namespace。
   - **在哪裡**：`plugins/temporal-backend/src/services/EntityWorkflowSources.ts#EntityWorkflowSources`
5. **向 Temporal 讀取流程詳情。**
   - **做什麼**：呼叫 `TemporalReadRepository.describeExecution` 並轉成 `WorkflowDetail`。若為失敗或 `ContinuedAsNew` 狀態，同時讀最後一筆結束事件並透過 `keepCloseEvent` 快取。
   - **為什麼**：每次請求只 `describe` 一次。截斷的失敗流程查詢 `/graph` 時，`WorkflowHistoryReader.readStepEvents` 會重用快取的結束事件。
   - **在哪裡**：
     - `plugins/temporal-backend/src/services/WorkflowQueries.ts#WorkflowQueries`
     - `plugins/temporal-backend/src/services/WorkflowHistoryReader.ts#keepCloseEvent`
6. **透過共用呼叫器執行 gRPC、期限、指標與錯誤轉換。**
   - **做什麼**：`callTemporal` 向 `DefaultTemporalService` 取得共用連線，套用 `TEMPORAL_DEADLINES.read`（10 秒），記錄 `temporal.call.duration` 與 log，並將 gRPC 錯誤轉成固定訊息 HTTP 錯誤。
   - **為什麼**：避免請求無限期掛住，也防止原始伺服器錯誤外洩到瀏覽器。
   - **在哪裡**：
     - `plugins/temporal-backend/src/repositories/TemporalReadRepository.ts#TemporalReadRepository`
     - `plugins/temporal-backend/src/repositories/temporalCall.ts#callTemporal`
     - `plugins/temporal-backend/src/lib/deadlines.ts#TEMPORAL_DEADLINES`
     - `plugins/temporal-backend/src/lib/metrics.ts#TemporalMetrics`
     - `plugins/temporal-node/src/TemporalService.ts#DefaultTemporalService`
7. **確認流程歸屬該實體。**
   - **做什麼**：驗證流程屬於已授權的實體（必要時往上追最多 3 層父流程），不符時一律回傳統一的 `404`。
   - **為什麼**：防止共用同一個 Namespace 的團隊互探彼此的流程存在。
   - **在哪裡**：`plugins/temporal-backend/src/services/WorkflowQueries.ts#assertBelongs`
8. **補上 catalog 連結並回傳 JSON。**
   - **做什麼**：`CatalogWorkflowQueries.detail` 透過 `WorkflowTypeEntities.link` 補上 `workflowEntityRef` 或 `workflowTypeEntityRef` 後回傳 JSON。
   - **為什麼**：把 catalog 連結組裝與純 Temporal 查詢分開。
   - **在哪裡**：
     - `plugins/temporal-backend/src/services/CatalogWorkflowQueries.ts#CatalogWorkflowQueries`
     - `plugins/temporal-backend/src/access/WorkflowTypeEntities.ts#WorkflowTypeEntities`

## 規則表

| 規則                                                                                  | 守住它的測試                                                                                                                                 |
| ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 單一 Run 路由每次請求只呼叫一次 `describe`                                            | `plugins/temporal-backend/src/describeOnce.test.ts`                                                                                          |
| 所有 Temporal RPC 皆套用 `TEMPORAL_DEADLINES`、結構化 log 與錯誤轉換                  | `plugins/temporal-backend/src/repositories/temporalCall.test.ts`、`plugins/temporal-backend/src/repositories/TemporalReadRepository.test.ts` |
| gRPC 錯誤轉為固定訊息 HTTP 錯誤；無 worker 的 Query 轉 `503`；暫停中的 Query 轉 `409` | `plugins/temporal-backend/src/repositories/errors.test.ts`、`plugins/temporal-backend/src/queryRoutes.test.ts`                               |
| `temporal.call.duration` 與 `temporal.limiter.rejected` 指標異常絕不影響主流程        | `plugins/temporal-backend/src/metrics.test.ts`                                                                                               |
| `DefaultTemporalService` 延遲建立單一連線、防護 `close()` 競態並檢查 Namespace 白名單 | `plugins/temporal-node/src/TemporalService.test.ts`                                                                                          |
| 歸屬檢查最多追 3 層父流程，不符時統一回 `404`                                         | `plugins/temporal-backend/src/services/WorkflowQueries.test.ts`、`plugins/temporal-backend/src/access/temporalAccessService.test.ts`         |
| Overview 的 visibility 查詢受並發與限流佇列期限保護                                   | `plugins/temporal-backend/src/services/concurrencyLimit.test.ts`、`plugins/temporal-backend/src/services/overviewQueue.test.ts`              |

## 延伸

- [名詞表](../glossary.md)
- [程式導讀 1：套件地圖](01-map.md)
- [程式導讀 3：操作請求](03-operation-request.md)
- [程式導讀 5：安全邊界](05-security.md)
