# 設定參考（`app-config.yaml`）

[English](../../reference/configuration.md) | 繁體中文

本頁列出所有位於 `app-config.yaml` 的 `temporal:` 設定鍵、認證方式、External Storage 連結、`TemporalWorkflow` catalog 實體與標註。名詞寫法統一以[名詞表](../glossary.md)為準。

## `app-config.yaml` 完整設定鍵

唯一必填的鍵只有 `temporal.connection.address`。其中 `definitions.*` 屬於選用的 Zigflow 後端模組，`actions.allowServiceWrites` 屬於選用的 actions registry 後端模組，`scaffolder.allowServiceWrites` 屬於選用的 Scaffolder 後端模組。

```yaml
temporal:
  connection:
    # Temporal Frontend 服務位址，host:port（必填）。
    address: temporal-frontend.temporal.svc:7233
    # 允許外掛存取的 Namespace 清單；未列者一律拒絕。
    # 預設只包含 defaultNamespace（defaultNamespace 一定會自動加入）。
    namespaces: [default, orders]
    # 實體未標註 temporal.io/namespace 時使用的預設 Namespace。預設：default。
    defaultNamespace: default
    # 是否啟用 TLS（以系統 CA 驗證伺服器憑證，例如 Temporal Cloud）。預設：false。不支援 mTLS 用戶端憑證。
    tls: true
    auth:
      # none（預設）或 bearer，見下方「認證」。
      type: bearer
      token: ${TEMPORAL_TOKEN}
  # 選用：在畫面上顯示「Open in Temporal UI」連結。
  webUi:
    baseUrl: https://temporal-ui.example.com
  # 選用：在 Temporal 註冊的自訂 Search Attribute 名稱。
  searchAttributes:
    # 存放 Backstage entityRef 的 Keyword 屬性（例如 component:default/orders）。
    entityRef: BackstageEntityRef
    # 記錄由 Backstage 發起或重跑流程之使用者的 Keyword 屬性。
    initiator: BackstageInitiator
    # 記錄每筆執行審核對象（group:... / user:...）的 KeywordList 屬性，供 /temporal-approvals 篩選。
    approvers: ApprovalGroups
  # 選用：流程寫入控制開關（預設開啟）與 Signal / Update 白名單。
  control:
    enabled: true
    allowedSignals: [addNote, close]
    allowedUpdates: [setPriority]
    # Pause / Unpause 開關。預設：false。需 Temporal Server 1.30+ 且開啟 frontend.WorkflowPauseEnabled。
    pauseEnabled: false
  # 選用：連往 External Storage 物件主控台的網址模板，見下方「大型 Payload」。
  externalStorage:
    objectUrl: https://console.example.com/s3/{bucket}?prefix={key}
  # 選用（前端）：瀏覽器端 Temporal Codec Server 設定，見下方「Payload 解密（Codec Server）」。
  codec:
    endpoint: https://codec.example.com
    # 預設：true（附帶 cookie；需回傳 Access-Control-Allow-Credentials: true 且來源不可為 *）。
    includeCredentials: true
  # 選用：POST /workflow-types/overview 每個 Namespace 每秒最多啟動的 Visibility 呼叫數。
  overview:
    maxVisibilityCallsPerSecond: 5
  # 選用（Zigflow 後端模組）：Definition 分頁的讀取與安全限制。
  definitions:
    maxBytes: 1048576
    cacheTtlSeconds: 30
    cacheMaxEntries: 100
    maxConcurrentReads: 4
    maxReadsPerMinute: 120
    readFileLocations: false
    # allow:
    #   - host: raw.githubusercontent.com
    #     paths:
    #       - /my-org/my-workflows/
  # 選用（actions registry 後端模組）：是否允許service 主體呼叫寫入動作。預設：false。
  actions:
    allowServiceWrites: false
    # 選用：只對這些流程類型，讓 get-workflow 回傳已完成執行的有長度上限的文字摘要和產出連結。
    # 預設為空，不讀取任何結果。
    # resultSummary:
    #   workflowTypes: [incidentInvestigation]
  # 選用（Scaffolder 後端模組）：是否允許 service 主體呼叫寫入範本動作。預設：false。
  scaffolder:
    allowServiceWrites: false
  # 選用（Catalog 模組）：是否啟用混合式 kind: TemporalTemplate 處理。預設：false；
  # 開啟前請先於 Permission Policy 鎖定隱藏執行範本。
  templates:
    enabled: false
  # 選用：前端掛載 Temporal 頁的路徑，供 Scaffolder 與 Actions 回傳 workflowUrl 使用。預設：/temporal。
  pagePath: /temporal
```

### 欄位對照表

所有設定鍵都在 `temporal` 底下。前端只讀取 `connection.defaultNamespace`、`connection.namespaces`、`webUi`、`control`、`externalStorage.objectUrl` 與 `codec`。`connection.auth.token` 永遠留在後端。

| 設定鍵                                                 | 讀取端             | 預設值                        | 說明                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------ | ------------------ | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `connection.address`                                   | 後端               | （必填）                      | Temporal Frontend 服務位址（`host:port`）。                                                                                                                                                                                                                                                                                                                                                                           |
| `connection.namespaces`                                | 後端／前端         | `[defaultNamespace]`          | 允許讀取的 Namespace 白名單（亦供 `/temporal-approvals` 切換 Namespace 使用）；`connection.defaultNamespace` 一定會自動包含在內。                                                                                                                                                                                                                                                                                     |
| `connection.defaultNamespace`                          | 後端／前端         | `default`                     | 實體未設定 `temporal.io/namespace` 或 `spec.namespace` 時的預設 Namespace。                                                                                                                                                                                                                                                                                                                                           |
| `connection.tls`                                       | 後端               | `false`                       | 是否使用 TLS（以系統 CA 驗證伺服器憑證）。不支援 mTLS 用戶端憑證，見[認證](#認證)。                                                                                                                                                                                                                                                                                                                                   |
| `connection.auth.type`                                 | 後端               | `none`                        | `none`，或 `bearer`（在呼叫帶上 `Authorization: Bearer <token>`）。                                                                                                                                                                                                                                                                                                                                                   |
| `connection.auth.token`                                | 後端（secret）     | —                             | `bearer` 使用的 token，請透過環境變數或 secret 注入，絕不送往瀏覽器。                                                                                                                                                                                                                                                                                                                                                 |
| `webUi.baseUrl`                                        | 後端／前端         | —                             | Temporal Web UI 網址（僅接受 `http:` 或 `https:`），用來產生 **Open in Temporal UI** 連結。                                                                                                                                                                                                                                                                                                                           |
| `searchAttributes.entityRef`                           | 後端               | —                             | 記錄實體參照的 Keyword Search Attribute 名稱。                                                                                                                                                                                                                                                                                                                                                                        |
| `searchAttributes.initiator`                           | 後端               | —                             | 記錄發起或重跑流程之 Backstage 使用者的 Keyword Search Attribute 名稱。                                                                                                                                                                                                                                                                                                                                               |
| `searchAttributes.approvers`                           | 後端               | —                             | 記錄啟動流程時帶入之明確審核對象（`group:...` 或 `user:...`）的 KeywordList Search Attribute 名稱，並透過 `WorkflowSummary.approvers` 供 `/temporal-approvals` 的 **Awaiting my approval** 篩選使用。                                                                                                                                                                                                                 |
| `control.enabled`                                      | 後端／前端         | `true`                        | 是否掛載寫入路由並顯示操作按鈕。設為 `false` 時寫入路由回 404，自訂控制動作也會被略過；見 [Permissions and workflow controls](../../reference/permissions.md#workflow-controls)。                                                                                                                                                                                                                                     |
| `control.pauseEnabled`                                 | 後端／前端         | `false`                       | 是否啟用 `POST .../pause`、`POST .../unpause` 與對應按鈕（需 `control.enabled` 不為 `false`、Temporal Server 1.30+ 與 `frontend.WorkflowPauseEnabled`）。辨識已暫停狀態不依賴此鍵。                                                                                                                                                                                                                                   |
| `control.allowedSignals`                               | 後端／前端         | （全部）                      | 允許送出的 Signal 名稱白名單。                                                                                                                                                                                                                                                                                                                                                                                        |
| `control.allowedUpdates`                               | 後端／前端         | （全部）                      | 允許送出的 Update 名稱白名單。                                                                                                                                                                                                                                                                                                                                                                                        |
| `externalStorage.objectUrl`                            | 前端               | —                             | External Storage 物件主控台連結模板；`{bucket}` 與 `{key}` 會做 URL 編碼替換。僅接受 `https:` 且主機名稱在 `{bucket}`／`{key}` 後至少有兩段固定網域標籤的模板。                                                                                                                                                                                                                                                       |
| `codec.endpoint`                                       | 前端               | —                             | Temporal Codec Server 網址（僅接受 `http:` 或 `https:`）。設定後，瀏覽器會在打開步驟或收到加密 Query／Update 結果時懶載入呼叫 `POST <endpoint>/decode` 解密，見[Payload 解密（Codec Server）](#payload-解密codec-server)。                                                                                                                                                                                            |
| `codec.includeCredentials`                             | 前端               | `true`                        | 瀏覽器呼叫 Codec Server 時是否附帶 cookie 憑證（`credentials: 'include'`）。為 `true` 時，Codec Server 必須回傳 `Access-Control-Allow-Credentials: true` 且來源不能設為 `*`。                                                                                                                                                                                                                                         |
| `overview.maxVisibilityCallsPerSecond`                 | 後端               | `5`                           | `POST /api/temporal/workflow-types/overview` 在每個 Namespace 每秒最多啟動的 Visibility 呼叫數（每個後端 process 各自計算，並行上限 4）。在佇列等超過 15 秒的列會顯示 `Temporal did not answer in time`。                                                                                                                                                                                                             |
| `definitions.allow`                                    | 後端（Zigflow）    | `[]`                          | 允許讀取絕對 `http(s)` YAML 定義網址的 `host`（支援前綴 `*.` 與 `:port`／`:start-end`）與 `paths` 前綴清單。命中 Backstage SCM integration 的 host 必須設定 `paths`，否則啟動會記警告。                                                                                                                                                                                                                               |
| `definitions.maxBytes`                                 | 後端（Zigflow）    | `1048576`                     | 單一 YAML 定義檔上限（位元組，最大 8 MiB）。                                                                                                                                                                                                                                                                                                                                                                          |
| `definitions.cacheTtlSeconds`                          | 後端（Zigflow）    | `30`                          | 單一後端 process 記憶體快取定義檔的秒數（`0` 表示關閉，上限 `600`）。                                                                                                                                                                                                                                                                                                                                                 |
| `definitions.cacheMaxEntries`                          | 後端（Zigflow）    | `100`                         | 定義檔快取最大筆數（超過時採 LRU 淘汰）。                                                                                                                                                                                                                                                                                                                                                                             |
| `definitions.maxConcurrentReads`                       | 後端（Zigflow）    | `4`                           | 單一後端 process 同時讀取遠端定義檔的並行上限。                                                                                                                                                                                                                                                                                                                                                                       |
| `definitions.maxReadsPerMinute`                        | 後端（Zigflow）    | `120`                         | 單一後端 process 每分鐘最多啟動的定義檔讀取次數（不含快取命中）。                                                                                                                                                                                                                                                                                                                                                     |
| `definitions.readFileLocations`                        | 後端（Zigflow）    | `false`                       | 是否允許從 `file:` location 讀取與實體檔同資料夾的本機定義檔（開發環境用）。                                                                                                                                                                                                                                                                                                                                          |
| `actions.allowServiceWrites`                           | 後端（Actions）    | `false`                       | 是否允許 service 主體（如 `backend.auth.externalAccess` 靜態 token）呼叫寫入動作（`start-workflow`、`signal-workflow`、`update-workflow`）。讀取動作不受此限制。                                                                                                                                                                                                                                                      |
| `actions.defaultWorkflowIdReusePolicy`                 | 後端（Actions）    | 未設定                        | 呼叫 `start-workflow` 未指定 `workflowIdReusePolicy` 時的預設策略（`ALLOW_DUPLICATE`、`ALLOW_DUPLICATE_FAILED_ONLY` 或 `REJECT_DUPLICATE`）。                                                                                                                                                                                                                                                                         |
| `actions.resultSummary.workflowTypes`                  | 後端（Actions）    | 無                            | 流程類型（完整名稱）清單；執行完成時，`get-workflow` 才會讀取這些類型的結果，並回傳文字 `summary`（最多 2000 字元）和最多 20 筆 `http` 或 `https` 連結的 `artifacts`。結果的其他內容一律不回傳。沒設定就不讀取結果。                                                                                                                                                                                                  |
| `scaffolder.allowServiceWrites`                        | 後端（Scaffolder） | `false`                       | 是否允許 service 主體呼叫寫入範本動作（`temporal:workflow:start`、`temporal:workflow:signal`、`temporal:workflow:update`）。`temporal:workflow:wait` 不受此限制。                                                                                                                                                                                                                                                     |
| `approval.notifications.enabled`                       | 後端（Scaffolder） | `false`                       | 是否於 `temporal:workflow:start` 啟動含 `spec.approval` 的 `TemporalWorkflow` 時，透過 `@backstage/plugin-notifications-node` 自動通知動態 `input.approvers`（或靜態 `spec.approval.approvers`）。單一步驟或範本可用 `notifyApprovers: false` 關閉；未安裝 `@backstage/plugin-notifications-backend` 時僅記警告不影響啟動。                                                                                           |
| `templates.enabled`                                    | 後端               | `false`                       | 是否啟用混合式 `kind: TemporalTemplate` catalog 處理（`TemporalTemplateEntityProcessor`）。建議範本改用 `spec.scaffolderExecution: in-process`（不產生隱藏範本）；若仍使用已棄用 `external-task` 模式，開啟前須以 Permission Policy 鎖定 `temporal.io/internal-execution-template: 'true'` 隱藏範本；見 [Locking internal execution templates](../../reference/permissions.md#locking-internal-execution-templates)。 |
| `scaffolderWorker.enabled`                             | 後端（Worker）     | `false`                       | 是否啟動 Backstage 內建 Temporal activity worker，執行選用 `spec.scaffolderExecution: in-process` 的 `TemporalTemplate` `scaffolder:` 區塊。關閉時不連線至 Temporal。                                                                                                                                                                                                                                                 |
| `scaffolderWorker.taskQueue`                           | 後端（Worker）     | `backstage-scaffolder-worker` | worker 監聽 `executeScaffolderBlock` activity 的 Temporal task queue。                                                                                                                                                                                                                                                                                                                                                |
| `scaffolderWorker.namespace`                           | 後端（Worker）     | `connection.defaultNamespace` | worker 連線的單一 Temporal namespace；必須在 `connection.namespaces` 白名單內。                                                                                                                                                                                                                                                                                                                                       |
| `scaffolderWorker.allowedActions`                      | 後端（Worker）     | `[]`                          | 允許 worker 執行的 action ID 白名單（含內建 `fetch:template`、`publish:github`、`catalog:register`、extension point 註冊的自訂 action 與 Actions Registry action）。預設為空，所有 action 皆拒絕。                                                                                                                                                                                                                    |
| `scaffolderWorker.maxConcurrentActivityTaskExecutions` | 後端（Worker）     | `4`                           | 單一 Backstage 後端 process 同時執行 `executeScaffolderBlock` activity 的並行上限。                                                                                                                                                                                                                                                                                                                                   |
| `scaffolderWorker.heartbeatIntervalMs`                 | 後端（Worker）     | `15000`                       | 步驟執行期間定期送出 Temporal heartbeat 的間隔（毫秒）。                                                                                                                                                                                                                                                                                                                                                              |
| `scaffolderWorker.shutdownGraceTimeMs`                 | 後端（Worker）     | `30000`                       | Backstage 關機時等待執行中 activity 完成的寬限時間（毫秒）。                                                                                                                                                                                                                                                                                                                                                          |
| `pagePath`                                             | 後端               | `/temporal`                   | 前端掛載 Temporal 頁的路徑，供 Scaffolder 與 Actions 回傳流程連結（`workflowUrl`）時組裝網址。                                                                                                                                                                                                                                                                                                                        |

## 認證

使用 `auth.type: bearer` 時，後端對 Temporal 的每次呼叫都會帶上 `Authorization: Bearer <token>`（例如 Temporal Cloud API key）。Token 為 secret，不會送到瀏覽器。

若你的叢集需要 **mTLS 用戶端憑證**或動態刷新憑證，請透過 `temporalServiceRef` 註冊自訂連線 factory。詳見[公開介面 — 自己提供 `temporalServiceRef`](../public-interfaces.md#自己提供-temporalserviceref)。

## 大型 Payload（External Storage）

外掛**不會**讀取 S3 或物件儲存內容，也不需要雲端憑證。畫面只從 Event History 裡的參照顯示大小、`s3://bucket/key` 與 SHA-256。設定 `temporal.externalStorage.objectUrl` 後，面板會在位置旁顯示 **Open** 連結，由該主控台本身的權限決定使用者能否存取物件。詳細規則見英文版 [Large payloads (External Storage)](../../reference/configuration.md#large-payloads-external-storage)。

## Payload 解密（Codec Server）

外掛後端不持有解密金鑰，也不會解密 Payload。設定 `temporal.codec.endpoint` 後，打開加密步驟面板時，瀏覽器透過 `GET .../events/:eventId/payloads` 懶載入原密文。執行加密的 Query／Update 時，瀏覽器改從回應的 inline `raw` 取得密文。兩種情況都由瀏覽器直接呼叫 `POST <endpoint>/decode` 解密，明文僅留在前端記憶體中。預設 `TemporalCodecClient` 絕不會把 Backstage 的 `Authorization` token 傳給 Codec Server。若需送出獨立的 Codec 認證標頭，可在 App 中覆寫 `temporalCodecApiRef`。

Codec Server 必須針對 Backstage 前端來源設定 CORS：

- **允許來源（`Access-Control-Allow-Origin`）**：Backstage 前端的實際來源（例如 `https://backstage.example.com`）。因為 `temporal.codec.includeCredentials` **預設為 `true`**，Codec Server **必須**回傳 `Access-Control-Allow-Credentials: true`，且來源**不能**設為 `*`（瀏覽器會直接擋下）。若你的 Codec Server 不使用 cookie 且回應 `*`，請將 `temporal.codec.includeCredentials` 設為 `false`。
- **允許方法（`Access-Control-Allow-Methods`）**：`POST`、`OPTIONS`。
- **允許標頭（`Access-Control-Allow-Headers`）**：`Content-Type`、`X-Namespace`、`Authorization`。
- **CSP（`connect-src`）**：若你的 Backstage 站台收緊了 Content Security Policy，請把 Codec Server 主機加入 `backend.csp.connect-src`。

## `TemporalWorkflow` 實體與標註

把流程對應到 catalog 實體有兩種宣告方式（完整範例與 `spec.messages` 規格見英文版 [Workflow entities](../../reference/configuration.md#workflow-entities) 與[使用手冊 — 任務 2](../user-guide/02-map-workflows-to-entities.md)）：

1. **建立 `kind: TemporalWorkflow` 實體**（並在 `catalog.rules` 允許 `TemporalWorkflow`），再由元件以 `spec.dependsOn` 連結它。
2. **直接在任意實體加標註**：
   - `temporal.io/namespace`（選用，預設 `connection.defaultNamespace`）
   - `temporal.io/task-queue`（必填）
   - `temporal.io/workflow-type`（選用，逗號分隔多個 Workflow Type）

回到[文件索引](../README.md) ｜ 查看英文完整參考：[Reference](../../reference/README.md)
