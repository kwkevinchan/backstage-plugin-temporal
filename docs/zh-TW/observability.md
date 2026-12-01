# 可觀測性

[English](../observability.md) | 繁體中文

名詞寫法統一以[名詞表](glossary.md)為準。

此外掛透過 Backstage 的 `metricsServiceRef` 記錄少量應用層指標。它不自建
trace span，也不依賴 `@opentelemetry/api` 或 Temporal 的 OpenTelemetry
interceptor。

此外掛只支援 Backstage **1.56.x**。

## 指標

`@backstage/backend-defaults` 的 `createBackend()` 會註冊
`metricsServiceFactory`（由 `@backstage/backend-defaults/alpha` 匯出）。因此，使用
`createBackend()` 的標準 app 會向外掛提供 `metricsServiceRef`。

`metricsServiceRef` 本身沒有 default factory。若自訂後端從未註冊該
factory，此外掛仍可啟動並提供路由，只是不會記錄下列指標。記錄指標時若失敗，不會改變 Temporal 呼叫或 HTTP 回應。

屬性值都是低基數：操作名稱、namespace、gRPC 狀態名或錯誤名稱，以及固定的
result／reason 標籤。絕不會把 workflow ID、run ID、entity reference、使用者或錯誤原文當成屬性。

| 名稱                        | 型別      | 單位 | 屬性                                                                                                                                                                                                                     |
| --------------------------- | --------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `temporal.call.duration`    | histogram | `s`  | `operation`（Temporal RPC 類別，例如 `describeWorkflowExecution` 或 `schedule.list`）、`namespace`（呼叫沒有 namespace 時省略）、`error.type`（成功為 `none`；失敗為 gRPC 狀態名，例如 `DEADLINE_EXCEEDED`，或錯誤名稱） |
| `temporal.limiter.rejected` | counter   |      | `reason`：`queue_deadline` 表示任務在等候併發名額時超過期限，或進入佇列前就已過期；`rate_limit` 表示在等候 limiter 的 token bucket 時超過期限                                                                            |
| `temporal.definition.reads` | counter   |      | `result`：`ok`、`rate_limited`、`too_large`、`not_found` 或 `error`。由 Zigflow 後端模組在讀取 `TemporalWorkflow` 定義檔時記錄。                                                                                         |

只要 Temporal RPC 經過此外掛，就會記錄 `temporal.call.duration`，連線開不起來也包括在內。此外掛不另外記錄 HTTP 伺服器指標；HTTP 請求指標由 Backstage 與 OpenTelemetry auto-instrumentation 提供。

## Tracing 與錯誤日誌

此外掛不自建 span。請在 app 層依照 Backstage 官方做法啟用 OpenTelemetry
auto-instrumentation：

[Setup OpenTelemetry](https://backstage.io/docs/tutorials/setup-opentelemetry/)

啟用後，auto-instrumentation 會為 HTTP 請求（含 `/api/temporal/*`）、對
Temporal 的 gRPC 呼叫，以及 outbound fetch 建立 span，後端 log 也可以帶
`trace_id`。這些 span 與欄位不是此外掛自己加上的。

Backstage 的 readiness（`/.backstage/health/v1/readiness`）不反映此外掛能否連上 Temporal 伺服器。Temporal 連線失敗會在需要該呼叫的路由上回傳，不會讓 readiness 檢查失敗。

外掛回傳 HTTP `503` 時（例如連不上 Temporal、超過期限、遭限流、後端憑證無效，或 Query 無 worker 回答），外掛本身以 `warn` 或 `debug` 記錄呼叫失敗，但 Backstage 預設的根層錯誤中介軟體會對所有 `statusCode >= 500` 的回應輸出 `level=error` 日誌（`Request failed with status 503`）。
