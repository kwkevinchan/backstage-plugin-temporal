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

只要 Temporal RPC 經過此外掛，就會記錄 `temporal.call.duration`，連線開不起來也包括在內。此外掛不另外記錄 HTTP 伺服器指標。HTTP 請求指標由 Backstage 與 OpenTelemetry auto-instrumentation 提供。

### 為什麼只有這三個指標

指標刻意收斂在三條，目的是維持低基數，並避免重複記錄既有基礎設施已經產生的遙測資料：

- **HTTP 流量指標**（`/api/temporal/*` 的 QPS、延遲、4xx／5xx 比例）由 Backstage 與 OpenTelemetry auto-instrumentation 統一提供。
- **Temporal 執行健康度**（流程執行量、Task Queue 積壓、Activity 重試率）應由 Temporal 伺服器與 Worker 本身的指標提供。不要從 Backstage 讀取層間接推算。
- **`temporal.call.duration`** 是帶有 `operation`、`namespace`、`error.type` 屬性的 histogram。單靠這一條即可算出 RPC 呼叫量（`_count`）、依 gRPC 狀態分類的錯誤率，以及 P50／P95／P99 延遲。
- **`temporal.limiter.rejected`** 與 **`temporal.definition.reads`** 補的是外掛內部獨有的保護機制，涵蓋 overview 佇列節流與 Zigflow 定義檔讀取限制。這些狀態在 HTTP 指標或 Temporal 伺服器端都看不到。

## Tracing 與錯誤日誌

此外掛不自建 span。請在 app 層依照 Backstage 官方做法啟用 OpenTelemetry
auto-instrumentation：

[Setup OpenTelemetry](https://backstage.io/docs/tutorials/setup-opentelemetry/)

啟用後，auto-instrumentation 會為 HTTP 請求（含 `/api/temporal/*`）、對
Temporal 的 gRPC 呼叫，以及 outbound fetch 建立 span，後端 log 也可以帶
`trace_id`。這些 span 與欄位不是此外掛自己加上的。

Backstage 的 readiness（`/.backstage/health/v1/readiness`）不反映此外掛能否連上 Temporal 伺服器。Temporal 連線失敗會在需要該呼叫的路由上回傳，不會讓 readiness 檢查失敗。

連不上 Temporal、超過期限、遭限流、後端憑證無效，或 Query 無 worker 回答時，外掛回傳 HTTP `503`。外掛本身以 `warn` 或 `debug` 記錄這類呼叫失敗。Backstage 預設的根層錯誤中介軟體則會對所有 `statusCode >= 500` 的回應輸出 `level=error` 日誌（`Request failed with status 503`）。

### Warning 與 Error 日誌清單

下表列出本外掛所有套件會輸出的 `warn` 與 `error` 日誌。外掛加上的欄位只有名稱、參照和計數，不含 token 或流程 payload。部分日誌也會附上造成它的錯誤，錯誤訊息和堆疊照原本的呼叫或函式庫產生的內容輸出。

#### 啟動與設定警告

| 層級           | 套件                              | 日誌訊息                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | 觸發原因與處理方式                                                                                                                                                                                                                                                                                                                                                                 |
| -------------- | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `warn`         | `temporal-node`                   | `Ignoring temporal.webUi.baseUrl because it is not an http(s) URL`                                                                                                                                                                                                                                                                                                                                                                                                                        | `temporal.webUi.baseUrl` 不是合法的 `http:` 或 `https:` 網址。請修正 `app-config.yaml` 或移除該設定。                                                                                                                                                                                                                                                                              |
| `warn`         | `temporal-backend`                | `Ignoring a control action: temporal.control.enabled is false, so the routes that change workflows are not served`                                                                                                                                                                                                                                                                                                                                                                        | 後端模組註冊了自訂控制動作（`actionId`），但 `temporal.control.enabled` 為 `false`。唯讀部署屬預期行為；若需使用請開啟控制項或移除模組。                                                                                                                                                                                                                                           |
| `warn`         | `temporal-backend`                | `TemporalTemplate processing is enabled (temporal.templates.enabled: true). For templates using the deprecated external-task mode (default), ensure your Backstage Permission Policy restricts 'temporal.io/internal-execution-template: true' entities to service principals (for example using restrictInternalTemporalTemplates from '@kwkevinchan/backstage-plugin-temporal-backend/alpha'). Templates with spec.scaffolderExecution: in-process emit no hidden execution templates.` | 已啟用 `temporal.templates.enabled: true`。選用 `spec.scaffolderExecution: in-process` 的範本不產生隱藏範本；仍使用已棄用 `external-task` 模式的範本，請確認 Permission Policy 已限制 `temporal.io/internal-execution-template: 'true'` 實體僅允許 service 主體執行；見 [Locking internal execution templates](../reference/permissions.md#locking-internal-execution-templates)。 |
| `warn`         | `temporal-backend-module-zigflow` | `temporal.definitions.allow allows every path on an integration-backed host; set paths for this entry (see the Zigflow definition reading item in docs/reference/security.md)`                                                                                                                                                                                                                                                                                                            | `temporal.definitions.allow` 規則命中已設定 Backstage SCM integration 的 host，但未限制 `paths`。請補上明確的 `paths` 前綴，避免 integration token 讀取任意版本庫。                                                                                                                                                                                                                |
| `console.warn` | `temporal`（瀏覽器）              | `Ignoring temporal.externalStorage.objectUrl because its hostname is controlled by {bucket} or {key} without at least two fixed domain labels.`                                                                                                                                                                                                                                                                                                                                           | `objectUrl` 模板把 `{bucket}` 或 `{key}` 放在主機名稱且缺少至少兩段固定網域標籤。請改用固定可信主控台網域；見 [Large payloads](../reference/configuration.md#large-payloads-external-storage)。                                                                                                                                                                                    |

#### Temporal 連線、總覽與步驟圖擴充

| 層級   | 套件                                 | 日誌訊息                                                                                                            | 觸發原因與處理方式                                                                                                                                                                                                                                                        |
| ------ | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `warn` | `temporal-node` / `temporal-backend` | `Could not open the connection to Temporal`                                                                         | 無法建立連向 `temporal.connection.address` 的 gRPC 連線（網路、DNS、TLS 或伺服器異常）。請檢查 `address`、`tls`、防火牆與 Temporal Frontend 健康狀態；欄位附 `address`（或 `temporalCall`、`namespace`、`errorName`）。                                                   |
| `warn` | `temporal-backend`                   | `The overview of some entities was not read in time: its visibility calls waited in the queue until their deadline` | `POST /workflow-types/overview` 中有部分列在每個 Namespace 的節流佇列等待超過 15 秒而未呼叫 Temporal（欄位附 `entities`、`queueTimeouts`）。若叢集可承受更高 Visibility QPS，可調高 `temporal.overview.maxVisibilityCallsPerSecond`，並觀察 `temporal.limiter.rejected`。 |
| `warn` | `temporal-backend`                   | `The update did not finish within the polls`                                                                        | Workflow Update 在後端輪詢上限內未完成（欄位附 `namespace`、`messageName`、`updateId`）。請確認有 Worker 輪詢該 Task Queue，且 Update handler 未卡住。                                                                                                                    |
| `warn` | `temporal-backend`                   | `Graph enricher failed; returning unenriched graph`                                                                 | 選用的 `TemporalGraphEnricher`（例如 `temporal-backend-module-llm`）在建圖時拋出例外（欄位附 `enricherId`、`errorName`）。核心步驟圖會降級正常顯示，請依日誌排查該模組錯誤。                                                                                              |

#### 權限與 Catalog

| 層級   | 套件               | 日誌訊息                                                              | 觸發原因與處理方式                                                                                                                                                                                   |
| ------ | ------------------ | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `warn` | `temporal-backend` | `Skipping a TemporalWorkflow entity with an invalid spec`             | Catalog 中的 `TemporalWorkflow` 實體在執行期驗證失敗（欄位附 `entityRef` 與 `field` 或 `errorName`），建立流程來源時已略過。請修正實體的 `spec.workflowType`、`spec.taskQueue` 或 `spec.namespace`。 |
| `warn` | `temporal-backend` | `A permission condition cannot be applied, so it allows nothing`      | 評估單一流程的 `temporal.workflow.list` 條件決定時發生錯誤（欄位附 `permission`、`errorName`）。外掛採 fail-closed 拒絕存取；請檢查權限政策的 `temporalWorkflowConditions`。                         |
| `warn` | `temporal-backend` | `A permission condition cannot be applied, so the list shows nothing` | 無法將 `temporal.workflow.list` 條件轉成 Temporal Visibility 篩選條件（欄位附 `permission`、`errorName`）。外掛採 fail-closed 回傳空清單；請檢查政策條件與日誌錯誤。                                 |

#### Zigflow 定義檔讀取

| 層級   | 套件                              | 日誌訊息                                     | 觸發原因與處理方式                                                                                                                                                                                                      |
| ------ | --------------------------------- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `warn` | `temporal-backend-module-zigflow` | `Too many definition files were read`        | 超過單一後端 process 每分鐘讀取上限 `temporal.definitions.maxReadsPerMinute`（欄位附 `entityRef`、`targetType`），同時遞增 `temporal.definition.reads{result="rate_limited"}`。請等待該分鐘結束，或調高上限／快取 TTL。 |
| `warn` | `temporal-backend-module-zigflow` | `Could not read the definition of an entity` | 透過 `UrlReader` 或本機 `file:` 讀取 YAML 定義檔失敗（欄位附 `entityRef`、`targetType` 與錯誤物件）。請檢查目標網址、`temporal.definitions.allow`、SCM 憑證或檔案是否存在。                                             |

#### 未預期路由錯誤

| 層級    | 套件                                               | 日誌訊息                      | 觸發原因與處理方式                                                                                                                                |
| ------- | -------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `error` | `temporal-backend` / `temporal-backend-module-llm` | `Unexpected error in a route` | 核心路由或 LLM 模組路由出現未處理例外（欄位附 `method`、`path` 與錯誤物件）。前端只會收到固定遮罩訊息，請檢視後端堆疊追蹤排查程式錯誤或上游異常。 |
