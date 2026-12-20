# 名詞表

[English](../glossary.md) | 繁體中文

這份名詞表規定文件和程式裡每個名詞的寫法與意思。三層文件（使用者文件、理解指南、程式導讀）都以這份表為準。

對照的程式版本：`df66215`。

- [怎麼寫](#怎麼寫)
- [容易混淆的詞](#容易混淆的詞)：query、namespace、workflow、worker、message／handler／definition、操作、權限
- [Temporal 的名詞](#temporal-的名詞)
- [Backstage 的名詞](#backstage-的名詞)
- [外掛自己的名詞](#外掛自己的名詞)
- [程式裡的名詞](#程式裡的名詞)

## 怎麼寫

- Temporal 和 Backstage 的專有名詞保留英文，因為官方文件、錯誤訊息和外掛畫面都用英文。首次出現時，可以在括號裡加上中文說明。
- 各表「文件裡的寫法」欄有中文時，內文寫中文。該欄寫「保留英文」時，內文寫英文。
- 大小寫與原詞一致：Temporal 概念與畫面文字照官方寫法（例如 `Workflow ID`、`Task Queue`、`Search Attribute`），程式識別字寫在反引號內。
- 單獨寫「流程」時，一律指一筆執行（Workflow Execution）。指流程定義的名字時，寫「流程類型」。指執行裡的一段時，寫 `Run`。
- 一個詞在一份文件裡只用一種寫法，一個意思只對應一個詞。程式與 API 的 interface 一律寫「介面」，不寫「接口」。
- 新增名詞時，先加入這份表，再在其他文件使用。

## 容易混淆的詞

同一個字在不同脈絡指不同的東西。寫文件與命名時，用下表「寫法」欄的詞分開。

### query

| 意思                                                         | 對誰發              | 寫法             | 程式裡的例子                                                                                                                                                                           |
| ------------------------------------------------------------ | ------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Temporal 的 Query：呼叫流程程式裡定義的函式並讀取回傳值      | 經伺服器轉給 Worker | Query            | 路由 `POST .../query`、權限 `temporal.workflow.query`、`plugins/temporal-backend/src/services/WorkflowQueries.ts#query`                                                                |
| 用條件搜尋流程，語法類似 SQL 的 `WHERE`                      | 伺服器的搜尋索引    | visibility 查詢  | `plugins/temporal-backend/src/services/visibilityQuery.ts#buildEntityVisibilityQuery`、`plugins/temporal-backend/src/access/DefaultTemporalAccessService.ts#criteriaToVisibilityQuery` |
| 負責讀取的 service 類別（相對於寫入用的 `WorkflowCommands`） | 不對外              | 讀取用的 service | `WorkflowQueries`、`WorkflowListQueries`、`CatalogWorkflowQueries`、`LlmWorkflowQueries`（LLM 模組）                                                                                   |
| 查詢 Backstage catalog 的實體                                | catalog 後端        | catalog 查詢     | `catalog.getEntityByRef`、`catalog.getEntities`                                                                                                                                        |

### namespace

| 意思                           | 寫法                                   | 例子                                                                                             |
| ------------------------------ | -------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Temporal 伺服器上的隔離單位    | Namespace，或「Temporal 的 Namespace」 | `default`；設定 `temporal.connection.namespaces`                                                 |
| Backstage 實體參照的中間那一段 | 實體的 namespace                       | `component:default/orders` 的 `default`；路由 `/entities/:kind/:namespace/:name` 的 `:namespace` |

兩者的預設值都叫 `default`，但彼此毫無關聯。

### workflow、execution、run、chain

| 詞                       | 寫法               | 意思                                                                        | 用什麼指定                 |
| ------------------------ | ------------------ | --------------------------------------------------------------------------- | -------------------------- |
| Workflow Type            | 流程類型           | 流程定義的名字                                                              | 名稱，例如 `orderWorkflow` |
| Workflow Execution       | 流程，或「執行」   | 某個流程類型被啟動一次                                                      | Workflow ID                |
| Run                      | Run                | 一筆執行裡的一段。Continue-As-New、流程重試、Cron 或 Reset 之後會換新的 Run | Run ID                     |
| Workflow Execution Chain | 執行鏈             | 共用同一個 Workflow ID、由舊到新串起來的一組 Run                            | 第一個 Run 的 Run ID       |
| `TemporalWorkflow` 實體  | `TemporalWorkflow` | catalog 裡代表一個流程類型的實體                                            | 實體參照                   |

文件裡單獨寫「流程」時，指 Workflow Execution。

### worker

| 意思                                                   | 寫法                                     |
| ------------------------------------------------------ | ---------------------------------------- |
| 執行流程和 Activity 程式的 process，由寫流程的團隊部署 | Worker                                   |
| 本版本庫裡供示範與測試用的 Worker                      | 範例 Worker（`packages/example-worker`） |

外掛本身不是 Worker，也不直接連線到 Worker。

### message、handler、definition

三個都是 Temporal 的正式用語，各自指不同的東西：

| 詞         | 寫法       | 是什麼                                                 | 程式裡的樣子                                   |
| ---------- | ---------- | ------------------------------------------------------ | ---------------------------------------------- |
| message    | 訊息       | 從外面送給流程的互動請求：Signal、Query、Update 的合稱 | 外掛送出的 `{ name, args }`                    |
| definition | definition | 一個訊息的名稱與型別                                   | `defineSignal('approve')`                      |
| handler    | handler    | 流程程式裡接住某個訊息的函式                           | `setHandler(defineSignal('approve'), () => …)` |

流程用 `setHandler` 註冊哪些 handler，就接受哪些訊息。Temporal 內建的 `__temporal_workflow_metadata` Query 會回傳這些 definition（欄位為 `signalDefinitions`、`queryDefinitions`、`updateDefinitions`）。

外掛的路由 `GET .../message-definitions` 與型別 `WorkflowMessageDefinition` 回傳流程接受的訊息清單。該清單結合流程回報的 definition 與實體 `spec.messages` 的說明。

### 操作、action

| 意思                                                        | 寫法                       | 例子                                                                                                     |
| ----------------------------------------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------- |
| 會改變流程或排程狀態的內建動作                              | 操作                       | Start、Signal、Update、Pause、Unpause、Cancel、Terminate、Rerun，以及 Schedule 的 Pause／Resume／Trigger |
| 透過後端擴充點註冊的自訂操作                                | 自訂操作（control action） | `temporalControlExtensionPoint`、`POST .../actions/:actionId`                                            |
| Scaffolder 範本裡的一個步驟                                 | Scaffolder action          | `temporal:workflow:start`、`temporal:workflow:wait`、`temporal:workflow:signal`                          |
| 註冊在 Backstage actions registry 的動作，供 AI 或 MCP 呼叫 | registry action            | `temporal:start-workflow`、`temporal:get-workflow`                                                       |
| Temporal Schedule 到時間要執行的事                          | Schedule 的 action         | 依排程啟動一筆流程                                                                                       |

### 權限的 read、list

外掛共有 10 個權限（定義在 `plugins/temporal-common/src/permissions.ts`）。讀取類的兩個權限分工如下：

| 詞   | 權限名稱                 | 資源類型            | 意思                                                                                |
| ---- | ------------------------ | ------------------- | ----------------------------------------------------------------------------------- |
| read | `temporal.workflow.read` | `catalog-entity`    | 透過實體讀取流程的詳情、事件紀錄、流程圖與結果                                      |
| list | `temporal.workflow.list` | `temporal-workflow` | 不透過實體，在 Temporal 頁直接列出並開啟整個 Namespace 的流程，或篩選特定條件的流程 |

其餘 8 個權限都是 `catalog-entity` 資源權限，對應各項操作與 Query：

- `temporal.workflow.query`
- `temporal.workflow.start`
- `temporal.workflow.signal`
- `temporal.workflow.pause`（同時控制 Pause 與 Unpause）
- `temporal.workflow.update`
- `temporal.workflow.cancel`
- `temporal.workflow.terminate`
- `temporal.workflow.rerun`

## Temporal 的名詞

這一節給第一次接觸 Temporal 的讀者。每個名詞說明四件事：它是什麼、為什麼要有它、常見對照、在外掛裡的樣子。完整入門見 [Temporal 入門](temporal-primer.md)，畫面位置對照見[從 Temporal 概念到外掛](concepts-to-plugin.md)。

Temporal 解決長時間執行流程的可靠度問題。你把多步驟流程（例如「收訂單 → 等核准 → 扣款 → 出貨」）寫成一般程式，Temporal 負責記下每一步的結果。機器重開或步驟失敗時，Temporal 從紀錄接續執行，這稱為耐久執行（durable execution）。

### 速查

| 名詞                                                | 文件裡的寫法              | 一句話                                          | 官方文件                                                                                                  |
| --------------------------------------------------- | ------------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| [Temporal Service](#temporal-service)               | Temporal 伺服器           | 記錄流程狀態並派工，不執行你的業務程式          | [Temporal Service](https://docs.temporal.io/temporal-service)                                             |
| [Frontend](#frontend)                               | 保留英文                  | 伺服器唯一的 gRPC 對外入口                      | [Temporal Service](https://docs.temporal.io/temporal-service)                                             |
| [Client](#client)                                   | 保留英文                  | 對伺服器發請求的程式；外掛後端是一個 Client     | [How Temporal works](https://docs.temporal.io/encyclopedia/architecture/how-temporal-works)               |
| [Worker](#worker-1)                                 | 保留英文                  | 執行流程與 Activity 程式的 process              | [Workers](https://docs.temporal.io/workers)                                                               |
| [Task Queue](#task-queue)                           | 保留英文                  | 伺服器派工給 Worker 的佇列                      | [Task Queue](https://docs.temporal.io/task-queue)                                                         |
| [Namespace](#namespace-1)                           | 保留英文                  | 伺服器上的隔離單位                              | [Namespaces](https://docs.temporal.io/namespaces)                                                         |
| [Workflow Definition](#workflow-definition)         | 流程定義                  | 描述流程步驟與順序的程式碼                      | [Workflow Definition](https://docs.temporal.io/workflow-definition)                                       |
| [Workflow Type](#workflow-type)                     | 流程類型                  | 流程定義的名字                                  | [Workflow Definition](https://docs.temporal.io/workflow-definition)                                       |
| [Workflow Execution](#workflow-execution)           | 流程，或「執行」          | 某個流程類型被啟動一次                          | [Workflow Execution](https://docs.temporal.io/workflow-execution)                                         |
| [Workflow ID](#workflow-id)                         | 保留英文                  | 由呼叫方指定的業務編號                          | [Workflow Execution](https://docs.temporal.io/workflow-execution)                                         |
| [Run、Run ID](#runrun-id)                           | 保留英文                  | 一筆執行裡的一段，以及它的 UUID                 | [Workflow Execution](https://docs.temporal.io/workflow-execution)                                         |
| [Activity](#activity)                               | 保留英文                  | 流程裡與外界互動的單一步驟                      | [Activity Execution](https://docs.temporal.io/activity-execution)                                         |
| [Pending Activity](#pending-activity)               | 保留英文                  | 已排定但尚未完成的 Activity                     | [Activity Execution](https://docs.temporal.io/activity-execution)                                         |
| [Timer](#timer)                                     | 保留英文                  | 由伺服器計時的流程等待                          | [Timers](https://docs.temporal.io/workflow-execution/timers-delays)                                       |
| [Retry Policy](#retry-policy)                       | 重試策略                  | 步驟失敗時的重試間隔與次數規則                  | [Retry Policies](https://docs.temporal.io/encyclopedia/retry-policies)                                    |
| [Child Workflow](#child-workflow)                   | 子流程                    | 由另一個流程啟動的獨立流程                      | [Child Workflows](https://docs.temporal.io/child-workflows)                                               |
| [Event、Event History](#eventevent-history)         | 事件、事件紀錄            | 一個 Run 發生過的所有紀錄                       | [Event History](https://docs.temporal.io/encyclopedia/event-history)                                      |
| [Workflow Task](#workflow-task)                     | 保留英文                  | 要求 Worker 往下執行一段流程程式的工作          | [Tasks](https://docs.temporal.io/tasks)                                                                   |
| [Replay、確定性](#replay確定性)                     | 重播、確定性              | 依事件紀錄重新推算出流程記憶體狀態              | [Event History](https://docs.temporal.io/encyclopedia/event-history)                                      |
| [message、handler](#messagehandler)                 | 訊息、handler             | 從外面與流程互動的三種機制與接收函式            | [Message Passing](https://docs.temporal.io/encyclopedia/workflow-message-passing)                         |
| [Signal](#signal)                                   | 保留英文                  | 非同步通知流程一件事，不等結果                  | [Message Passing](https://docs.temporal.io/encyclopedia/workflow-message-passing)                         |
| [Query](#query-1)                                   | 保留英文                  | 同步讀取流程目前狀態，不改變任何資料            | [Message Passing](https://docs.temporal.io/encyclopedia/workflow-message-passing)                         |
| [Update](#update)                                   | 保留英文                  | 同步要求流程處理一件事並等待結果                | [Message Passing](https://docs.temporal.io/encyclopedia/workflow-message-passing)                         |
| [Pause、Unpause](#pauseunpause)                     | 保留英文                  | 暫停與恢復一筆流程的推進，不結束流程            | [Workflow Pause](https://docs.temporal.io/encyclopedia/workflow/workflow-pause)                           |
| [Cancel、Terminate](#cancelterminate)               | 保留英文                  | 請求流程收尾停下，或立刻強制結束流程            | [Cancellation & Termination](https://docs.temporal.io/encyclopedia/workflow/cancellation-and-termination) |
| [Reset](#reset)                                     | 保留英文                  | 從事件紀錄的指定位置開新 Run 重跑               | [Glossary](https://docs.temporal.io/glossary)                                                             |
| [Continue-As-New](#continue-as-new)                 | 保留英文                  | 事件紀錄太長時，以新 Run 與空白紀錄接續執行     | [Continue-As-New](https://docs.temporal.io/workflow-execution/continue-as-new)                            |
| [Schedule、overlap policy](#scheduleoverlap-policy) | 保留英文                  | 依時間表自動啟動流程與重疊處理規則              | [Schedule](https://docs.temporal.io/schedule)                                                             |
| [Visibility、List Filter](#visibilitylist-filter)   | 保留英文、visibility 查詢 | 搜尋與計數流程的功能與 SQL 風格條件語法         | [Visibility](https://docs.temporal.io/visibility)                                                         |
| [Search Attribute](#search-attribute)               | 保留英文                  | 可在 Visibility 裡篩選的索引欄位                | [Search Attributes](https://docs.temporal.io/search-attribute)                                            |
| [Memo](#memo)                                       | 保留英文                  | 掛在流程上但不能搜尋的附註資料                  | [Glossary](https://docs.temporal.io/glossary)                                                             |
| [describe](#describe)                               | 保留英文                  | 依 ID 即時讀取單筆執行目前狀態的 API            | [Visibility](https://docs.temporal.io/visibility)                                                         |
| [Payload、Data Converter](#payloaddata-converter)   | 保留英文                  | 資料的序列化格式與轉換器                        | [Data Conversion](https://docs.temporal.io/dataconversion)                                                |
| [Codec](#codec)                                     | 保留英文                  | 對 Payload 加密或壓縮的編解碼層                 | [Codecs & Encryption](https://docs.temporal.io/production-deployment/data-encryption)                     |
| [External Storage](#external-storage)               | 保留英文                  | 將過大的 Payload 存至外部物件儲存並在紀錄留參照 | [External Storage](https://docs.temporal.io/external-storage)                                             |
| [Event Group](#event-group)                         | 保留英文                  | 流程自行標記的步驟分組（實驗性功能）            | [Glossary](https://docs.temporal.io/glossary)                                                             |
| [gRPC 狀態碼](#grpc-狀態碼)                         | 保留英文                  | Temporal 伺服器回傳的標準 gRPC 錯誤代碼         | [Temporal Service](https://docs.temporal.io/temporal-service)                                             |

### 誰跟誰說話

#### Temporal Service

- **是什麼。** Temporal 的伺服器（[官方文件](https://docs.temporal.io/temporal-service)）。它負責記帳（儲存每個流程的事件）與派工（把下一步工作放進佇列）。它不執行任何業務程式碼。
- **為什麼這樣分。** 伺服器只管狀態，業務程式在開發團隊自己部署的 Worker 上執行。你的程式依賴、資料庫帳密與內網資源都留在自己的環境。
- **對照。** 類似訊息佇列加上狀態資料庫。
- **在外掛裡。** 外掛後端只與它通訊。它可以是自架叢集，也可以是 Temporal Cloud。

#### Frontend

- **是什麼。** Temporal 伺服器內唯一的對外入口，使用 gRPC 通訊（[官方文件](https://docs.temporal.io/temporal-service)）。Client、Worker、CLI 與 Web UI 都只連線到 Frontend。
- **在外掛裡。** 設定 `temporal.connection.address` 填入的就是 Frontend 位址。Frontend 也負責限流，限流時會回傳 `RESOURCE_EXHAUSTED`。

#### Client

- **是什麼。** 向 Temporal 伺服器發送請求的程式（[官方文件](https://docs.temporal.io/encyclopedia/architecture/how-temporal-works)）。Client 可以啟動流程、送訊息、查詢狀態與列出清單，但不執行流程程式。
- **在外掛裡。** 外掛後端是一個 Client，使用 `@temporalio/client`。發佈的套件不依賴任何 Worker 套件。

#### Worker

- **是什麼。** 執行流程與 Activity 程式的 process，由擁有該流程的團隊部署（[官方文件](https://docs.temporal.io/workers)）。啟動時註冊它支援的流程類型與 Activity，接著對指定 Task Queue 長輪詢（long poll）領取工作並回報結果。
- **特性。**
  - Worker 不開對外連接埠，只主動往外連線到伺服器。伺服器和外掛都不能直接呼叫 Worker。
  - 同一個 Task Queue 可以有多個 Worker 分攤負載。單一 Worker 掛掉時，其他 Worker 會接手。
  - 所有 Worker 停機時，流程不會失敗，會停在佇列等待 Worker 恢復。
- **對照。** 類似 Sidekiq、Celery 或其他佇列消費者。
- **在外掛裡。** 外掛沒有 Worker 清單，也不顯示 Worker 健康度。Activity 排隊無人領取時，畫面顯示 `Waiting for a worker`。必須有 Worker 在線才能完成的操作只有 Query 與 Update。本版本庫的 `packages/example-worker` 是範例 Worker。

#### Task Queue

- **是什麼。** 伺服器上以名稱識別的派工佇列（[官方文件](https://docs.temporal.io/task-queue)）。伺服器把工作放進去，對應的 Worker 從中領取。
- **特性。**
  - 不必事先建立，首次使用該名稱時自動存在。
  - 啟動流程時指定 Task Queue，決定由哪一組 Worker 執行。
  - 同一個名稱底下包含兩條佇列：一條放 Workflow Task，另一條放 Activity 工作。
- **對照。** 類似訊息佇列的 queue 或 topic。
- **在外掛裡。** 實體的 `temporal.io/task-queue` 標註或 `spec.taskQueue` 用來配對實體所屬流程，也在啟動新流程時當預設值。

#### Namespace

- **是什麼。** 伺服器上的隔離單位（[官方文件](https://docs.temporal.io/namespaces)）。不同 Namespace 的流程互相隔離，各自擁有保留期限（retention）與存取控制。
- **保留期限。** 流程結束後，事件紀錄只保留到該 Namespace 的保留期限（例如 7 天），到期後伺服器會刪除。查不到很舊的流程時，通常是紀錄已過期。
- **對照。** 類似資料庫的 schema 或多租戶系統的 tenant。
- **在外掛裡。** 後端只允許存取設定 `temporal.connection.namespaces` 列出的 Namespace，其餘一律拒絕。外掛不建立也不修改 Namespace。它與 Backstage 實體的 namespace 無關，見[namespace](#namespace)。

### 流程本身

#### Workflow Definition

- **是什麼。** 描述流程怎麼走的程式碼（[官方文件](https://docs.temporal.io/workflow-definition)）。在 TypeScript 裡是一個 async 函式：

  ```ts
  export async function orderWorkflow(order: Order) {
    await approve(order); // Activity
    await sleep('5 minutes'); // Timer
    await charge(order); // Activity
  }
  ```

- **限制。** 流程定義必須符合確定性，見 [Replay、確定性](#replay確定性)。與外界互動的動作（呼叫 API、寫資料庫）必須放進 Activity。
- **在外掛裡。** 核心外掛不讀取流程原始碼。使用 Zigflow 模組時，**Definition** 分頁可以顯示 YAML 定義檔。

#### Workflow Type

- **是什麼。** 流程定義的名字，預設為函式名稱，例如 `orderWorkflow`（[官方文件](https://docs.temporal.io/workflow-definition)）。啟動流程時用這個名稱指定要執行的定義。
- **對照。** 物件導向裡的類別名稱。
- **在外掛裡。** 對應 `TemporalWorkflow` 實體的 `spec.workflowType` 或 `temporal.io/workflow-type` 標註。一個 `TemporalWorkflow` 實體代表一個流程類型。

#### Workflow Execution

- **是什麼。** 某個流程類型被啟動一次，就是一筆 Workflow Execution（[官方文件](https://docs.temporal.io/workflow-execution)）。例如「訂單 123 的處理流程」。
- **對照。** 流程類型是類別，Workflow Execution 是實例化出來的物件。
- **狀態。** 狀態分為未結束（Open）與已結束（Closed）：
  - 未結束：`Running`（執行中）、`Paused`（已暫停，需要 Temporal Server 1.30 以上）
  - 已結束：`Completed`、`Failed`、`Canceled`、`Terminated`、`TimedOut`、`ContinuedAsNew`
  - 另有無法辨識時的執行期狀態 `Unknown`（清單篩選不接受 `?status=Unknown`）
- **在外掛裡。** 清單裡的一列，以及它的詳細頁。文件裡單獨寫「流程」時，一律指 Workflow Execution。

#### Workflow ID

- **是什麼。** 一筆執行的業務編號，由啟動方指定，例如 `order-123`（[官方文件](https://docs.temporal.io/workflow-execution)）。未指定時，SDK 會自動產生一個。
- **為什麼重要。** 同一個 Namespace 內，同一時間最多只有一筆未結束的流程使用同一個 Workflow ID。用業務編號當 Workflow ID，可以避免同一筆業務被重複啟動。流程結束後，是否允許重複使用由 `workflowIdReusePolicy` 決定。
- **在外掛裡。** 顯示在清單的 **Workflow ID** 欄，也是詳細頁網址的一部分。

#### Run、Run ID

- **是什麼。** 一筆執行可以由多段組成，每一段是一個 Run，各有獨立的事件紀錄（[官方文件](https://docs.temporal.io/workflow-execution)）。Run ID 是伺服器為每個 Run 產生的 UUID。
- **何時會換新的 Run。** 流程執行 Continue-As-New、被 Reset、依 Cron 再次觸發，或整個流程失敗重試時，Workflow ID 不變，伺服器會建立新的 Run ID。
- **關係。** Workflow ID 代表這件業務，Run ID 代表其中的第幾段。查詢同一個 Workflow ID 且不帶 Run ID 時，指向最新的 Run。
- **在外掛裡。** 顯示在詳細頁標頭的 **Run ID** 與 `Run 2 of 3`。後端讀取流程時會固定 Run ID，避免後續讀取或操作中途切換到其他 Run。

### 流程裡的步驟

#### Activity

- **是什麼。** 流程裡與外界互動的單一步驟，例如呼叫 API、寫資料庫、寄信或呼叫模型（[官方文件](https://docs.temporal.io/activity-execution)）。它是一般函式，沒有確定性限制。
- **為什麼要分出來。** 流程程式必須可重播，不能重複執行有副作用的動作。放入 Activity 後，伺服器記下結果，重播時直接重用紀錄。
- **特性。** Activity 可以失敗與重試，也可以長時間執行並透過 heartbeat 回報存活。每個 Activity 都必須設定逾時。
- **對照。** 類似 clean architecture 裡的 gateway 呼叫。
- **在外掛裡。** 流程圖上大多數的方塊都是 Activity。點擊方塊可在步驟面板查看輸入、結果、嘗試次數與失敗內容。

#### Pending Activity

- **是什麼。** 已排定但尚未完成的 Activity（[官方文件](https://docs.temporal.io/activity-execution)）。它可能正在佇列等待 Worker、正在執行，或在兩次重試之間等待退避時間。
- **在外掛裡。** 來自 `describe` 回應。外掛用它顯示目前執行中的步驟、`Waiting for a worker` 與下次重試時間。**Details** 分頁的 **Pending activities** 區塊列出完整清單。

#### Timer

- **是什麼。** 流程裡的計時等待，例如 `sleep('24 hours')` 或等待 Signal 的時限（[官方文件](https://docs.temporal.io/workflow-execution/timers-delays)）。
- **特性。** 由伺服器負責計時。等待期間不佔用 Worker 記憶體，等待數週或數月都沒有問題。
- **在外掛裡。** 流程圖上顯示為標題如 `Timer 24h` 的方塊，副標題顯示觸發時間。

#### Retry Policy

- **是什麼。** 步驟失敗時的重試規則（[官方文件](https://docs.temporal.io/encyclopedia/retry-policies)）。規則涵蓋初始間隔、倍率、最長間隔、最大次數與不重試的錯誤類型。
- **注意事項。** Activity 預設會無限重試（初始間隔 1 秒、每次乘以 2、最長 100 秒），使用時應設定上限。流程本身預設不重試。
- **在外掛裡。** 外掛不顯示也不編輯策略設定，只呈現執行結果。方塊上顯示 `×3` 標記，時間軸顯示嘗試次數與等待區間。Temporal 只記錄最後一次嘗試與前一次失敗，中間嘗試沒有保留。

#### Child Workflow

- **是什麼。** 由另一個流程在同一個 Namespace 內啟動的獨立流程（[官方文件](https://docs.temporal.io/child-workflows)）。它有自己的 Workflow ID、Run 與事件紀錄，父流程可以等待它的結果。
- **為什麼用。** 拆解龐大流程以分散事件紀錄上限，或把部分工作交給另一組 Task Queue 的 Worker。
- **在外掛裡。** 流程圖上的子流程方塊，點擊可前往子流程自己的詳細頁。

### 紀錄與重播

#### Event、Event History

- **是什麼。** 一個 Run 發生過的每一件事都是一個 Event（事件），依序編號（[官方文件](https://docs.temporal.io/encyclopedia/event-history)）。例如流程啟動、排定 Activity、Activity 完成、收到 Signal、Timer 觸發。所有事件合起來稱為 Event History（事件紀錄）。
- **特性。**
  - 事件只會追加，不會修改或刪除，直到超過 Namespace 保留期限整份移除。
  - 它是 Temporal 推算流程狀態的唯一依據。
  - 單一 Run 有事件上限（51,200 個事件或 50 MB，以官方文件為準），長跑流程須使用 Continue-As-New。
- **對照。** 類似 event sourcing 的事件流，或資料庫的 write-ahead log。
- **在外掛裡。** **Events** 分頁直接列出事件紀錄。流程圖、時間軸與 **Steps** 表都由事件紀錄算出來。

#### Workflow Task

- **是什麼。** 伺服器派發給 Worker、「請往下執行一段流程程式」的工作（[官方文件](https://docs.temporal.io/tasks)）。流程剛啟動、Activity 完成或收到 Signal 時，伺服器都會排一個 Workflow Task。Worker 執行到下一個等待點後，把產生的指令回報給伺服器。
- **與 Activity 的差別。** Workflow Task 只跑流程的決策程式，速度很快。Activity 執行實際的外部工作。
- **在外掛裡。** 事件紀錄裡的 `WorkflowTaskScheduled`、`WorkflowTaskStarted`、`WorkflowTaskCompleted` 預設隱藏，可切換 **Show workflow tasks** 顯示。

#### Replay、確定性

- **是什麼。** Worker 重開或流程被移到另一台 Worker 時，記憶體狀態已消失。新的 Worker 會重頭執行流程程式，遇到已完成的 Activity 時直接帶入事件紀錄的結果，不重新呼叫外部服務。這個過程稱為重播（replay，[官方文件](https://docs.temporal.io/encyclopedia/event-history)）。
- **確定性限制。** 重播要成立，流程程式每次執行都必須給出相同決定。流程程式內不得直接做網路請求、讀檔或讀環境變數。TypeScript SDK 會把 `Date.now()` 與 `Math.random()` 換成可重播版本。
- **修改流程程式。** 新版程式重播舊紀錄時，若決定與紀錄不符，會觸發 non-determinism 錯誤。流程作者需使用 versioning 處理，外掛不介入。
- **在外掛裡。** 對已結束的流程發送 Query 時，Worker 必須先重播完整事件紀錄才能回答，因此回應會較慢。

### 和執行中的流程溝通

#### message、handler

- **是什麼。** 從外部與流程互動的三種方式為 Signal、Query、Update，合稱 message（訊息，[官方文件](https://docs.temporal.io/encyclopedia/workflow-message-passing)）。流程內接住訊息的函式叫 handler，以 `setHandler` 註冊：

  ```ts
  setHandler(defineSignal('approve'), () => {
    approved = true;
  });
  setHandler(defineQuery('getStatus'), () => status);
  setHandler(defineUpdate('changeAddress'), (addr: string) => {
    address = addr;
    return 'ok';
  });
  ```

- **三種比較。**

  | 項目             | Signal                                  | Query            | Update                     |
  | ---------------- | --------------------------------------- | ---------------- | -------------------------- |
  | 用途             | 通知流程一件事                          | 讀取流程目前狀態 | 要求流程處理一件事並等結果 |
  | 改變流程狀態     | 會                                      | 不會             | 會                         |
  | 有回傳值         | 沒有                                    | 有               | 有                         |
  | 記進事件紀錄     | 會                                      | 不會             | 會                         |
  | 需要 Worker 在線 | 不用，伺服器先記下，Worker 回來後再處理 | 要               | 要                         |
  | CQRS 對照        | 非同步 command                          | query            | 同步 command               |

- **在外掛裡。** 對應詳細頁操作列的 **Signal…**、**Query…**、**Update…** 按鈕。下拉選單的名稱來自 `GET .../message-definitions`，結合流程回報的 definition 與實體 `spec.messages`。

#### Signal

- **是什麼。** 非同步送出一個訊息給流程，不等待處理結果（[官方文件](https://docs.temporal.io/encyclopedia/workflow-message-passing)）。伺服器把 Signal 寫入事件紀錄即回傳成功，流程之後在 handler 裡處理。
- **典型用法。** 流程停在等待主管核准，主管按下核准後送出 `approve` Signal 讓流程繼續。
- **對照。** 發送事件到訊息佇列（fire-and-forget）。
- **在外掛裡。** **Signal…** 按鈕。流程暫停（`Paused`）時仍可送出 Signal，伺服器會先排隊，待 Unpause 後處理。設定 `temporal.control.allowedSignals` 可限制允許的名稱。

#### Query

- **是什麼。** 同步讀取流程目前的狀態，不改變任何資料（[官方文件](https://docs.temporal.io/encyclopedia/workflow-message-passing)）。伺服器把請求轉給 Worker，由 Worker 執行 query handler 並回傳結果。
- **為什麼需要。** 事件紀錄只記載發生過的事件，流程程式變數裡的計算結果只在 Worker 記憶體中。想看這些內部狀態時，必須透過 Query 讀取。
- **特性。** 無 Worker 在線時會回報找不到 poller 或逾時（外掛轉成 HTTP 503）。流程結束後只要仍有 Worker 監聽該 Task Queue，仍可執行 Query。流程處於 `Paused` 狀態時，伺服器會拒絕 Query（外掛轉成 HTTP 409）。
- **對照。** 呼叫服務的唯讀 GET API 或物件的 getter。
- **在外掛裡。** **Query…** 按鈕，需具備 `temporal.workflow.query` 權限，每次呼叫都記稽核。`temporal.control.enabled: false` 關閉變更操作時，Query 仍可用。它與 visibility 查詢不同，見[query](#query)。

#### Update

- **是什麼。** 與 Signal 類似，但呼叫方會等待流程處理完成並取得回傳值或錯誤（[官方文件](https://docs.temporal.io/encyclopedia/workflow-message-passing)）。流程可定義 validator，在寫入事件紀錄前先拒絕不合法的請求。
- **典型用法。** 修改收件地址並立即得知是否驗證通過。
- **對照。** 同步的 POST API。
- **在外掛裡。** **Update…** 按鈕，顯示回傳值或 validator 拒絕原因。被 validator 拒絕的 Update 不會出現在事件紀錄與流程圖。流程處於 `Paused` 狀態時，畫面停用 Update 按鈕，後端呼叫會回 409。設定 `temporal.control.allowedUpdates` 可限制允許的名稱。

#### Pause、Unpause

- **是什麼。** 暫停與恢復一筆流程的推進，不結束流程也不遺失狀態（[官方文件](https://docs.temporal.io/encyclopedia/workflow/workflow-pause)）。這是 Temporal Server 1.30 以上的 Pre-release 功能，伺服器須開啟 `frontend.WorkflowPauseEnabled`。
- **暫停時的行為。**
  - 伺服器不派發新的 Workflow Task，也不派發新的 Activity Task 或重試。已在執行的 Activity 嘗試不會被中斷。
  - Signal 會被接受並排隊，Timer 持續計時，Cancel 請求會先記下。三者都等 Unpause 後才由流程程式處理。
  - Query 與 Update 會被拒絕。Terminate 仍會立刻結束流程。
  - Pause 與 Unpause 會寫入事件紀錄（`WorkflowExecutionPaused`、`WorkflowExecutionUnpaused`），包含操作者身分、原因與 request ID。
- **在外掛裡。** `temporal.control.pauseEnabled` 預設為 `false`。設為 `true` 且呼叫者具備 `temporal.workflow.pause` 權限時，執行中的流程顯示 **Pause** 按鈕，暫停中的流程顯示 **Unpause** 按鈕。伺服器未開啟功能時，後端回傳 HTTP 501。辨識 `Paused` 為未結束狀態不依賴這個設定鍵。

#### Cancel、Terminate

- **Cancel** 是請求流程停下來（[官方文件](https://docs.temporal.io/encyclopedia/workflow/cancellation-and-termination)）。流程收到取消通知後，可以執行收尾邏輯（例如退款），再以 `Canceled` 狀態結束。流程也可選擇忽略取消。
- **Terminate** 是強制立刻結束流程。伺服器直接把流程標為 `Terminated`，流程程式不會再執行任何收尾，原因會記在事件紀錄中。
- **怎麼選。** 正常情況使用 Cancel。流程卡死或無法回應取消時才用 Terminate。
- **在外掛裡。** **Cancel** 與 **Terminate** 按鈕，皆需確認對話框。外掛另提供 **Rerun**，見[外掛自己的名詞](#外掛自己的名詞)。

#### Reset

- **是什麼。** 結束目前的 Run，從事件紀錄的指定位置複製紀錄並建立新的 Run 重跑（[官方文件](https://docs.temporal.io/glossary)）。常用於修好流程程式的 bug 後，讓失敗的流程從出錯前重新開始。
- **在外掛裡。** 外掛不提供 Reset 操作，請改用 Temporal Web UI 或 CLI。

### 長時間執行的流程

#### Continue-As-New

- **是什麼。** 流程主動結束目前的 Run，以同一個 Workflow ID 與最新狀態建立新 Run（[官方文件](https://docs.temporal.io/workflow-execution/continue-as-new)）。新的 Run 從空白的事件紀錄開始。
- **為什麼需要。** 單一 Run 的事件紀錄有上限。長期循環或處理大量批次的流程定期呼叫 Continue-As-New，就能避免觸及上限。
- **對照。** 類似 log rotation，或把遞迴改成尾遞迴。
- **在外掛裡。** 舊 Run 的狀態顯示為 `ContinuedAsNew`。詳細頁標頭顯示 `Run 2 of 3` 以及前後 Run 連結。清單預設只顯示最新 Run，打開 **Show all runs** 才顯示中間的 Run。

### 排程

#### Schedule、overlap policy

- **是什麼。** Schedule 是伺服器上的排程設定，依時間表（cron 或固定間隔）自動啟動流程（[官方文件](https://docs.temporal.io/schedule)）。它有獨立的 Schedule ID，可暫停、恢復與立即觸發一次。
- **overlap policy** 規定前一筆未結束（包含 `Running` 與 `Paused`）時，下一次排程到達的處理方式：
  - `Skip`（預設）：略過這一次
  - `BufferOne`：緩衝一次，等前一筆結束後啟動
  - `BufferAll`：緩衝全部符合的排程
  - `CancelOther`：取消前一筆，待其結束後啟動新的
  - `TerminateOther`：強制終止前一筆並立刻啟動新的
  - `AllowAll`：允許同時執行多筆
- **對照。** 類似 cron job，但由 Temporal 集中管理重疊、補跑與暫停狀態。
- **在外掛裡。** Temporal 頁與實體的 Temporal 分頁列出 Schedule，提供 **Pause**、**Resume**、**Run now** 操作。建立與編輯 Schedule 不在外掛內進行。

### 搜尋流程

#### Visibility、List Filter

- **是什麼。** Visibility 是 Temporal 搜尋、篩選與計數流程的功能（[官方文件](https://docs.temporal.io/visibility)）。伺服器把每筆執行的基本欄位與 Search Attribute 寫入搜尋索引（SQL、Elasticsearch 或 OpenSearch）。查詢語法稱為 List Filter，格式類似 SQL 的 `WHERE`：

  ```text
  WorkflowType = 'orderWorkflow' AND ExecutionStatus = 'Running'
  ```

- **特性。**
  - 搜尋索引採最終一致性，剛啟動的流程可能晚幾秒才出現在清單。
  - 只能依基本欄位與 Search Attribute 篩選，不能搜尋事件紀錄內容。
  - 查詢範圍限於單一 Namespace，不能跨 Namespace。
- **對照。** 類似對唯讀報表資料表下 `SELECT`。
- **在外掛裡。** 所有流程清單、統計與計數都依賴 Visibility。文件裡寫為「visibility 查詢」，與 Temporal 的 Query 區分，見[query](#query)。

#### Search Attribute

- **是什麼。** 掛在流程上、可在 Visibility 篩選的索引欄位（[官方文件](https://docs.temporal.io/search-attribute)）。內建屬性包含 `WorkflowType`、`ExecutionStatus`、`StartTime`。自訂屬性須先在伺服器註冊名稱與型別（`Keyword`、`KeywordList`、`Text`、`Int`、`Double`、`Bool`、`Datetime`）。啟動時可帶入屬性，或在流程內用 `upsertSearchAttributes` 更新。
- **對照。** 資料表上有建索引的欄位。
- **在外掛裡。** 外掛使用兩個選用的 `Keyword` 屬性記錄流程歸屬的實體與啟動者。另可用一個選用的 `KeywordList` 屬性記錄明確審核對象（設定在 `temporal.searchAttributes`）。布林型（`Bool`）屬性如 `ApprovalPending` 供 `/temporal-approvals`（`spec.approval`）篩選待簽核流程。名稱以 `Pending` 結尾的屬性會在畫面上顯示為 `Waiting for …`。**Details** 分頁列出全部屬性。

#### Memo

- **是什麼。** 掛在流程上的附註資料，可存放任意資料但無法搜尋（[官方文件](https://docs.temporal.io/glossary)）。
- **對照。** 資料表上未建索引的 JSON 欄位。
- **在外掛裡。** 顯示於詳細頁的 **Details** 分頁。

#### describe

- **是什麼。** 依 Workflow ID（及選用的 Run ID）即時讀取單筆執行狀態的 API（`DescribeWorkflowExecution`，[官方文件](https://docs.temporal.io/visibility)）。回傳流程類型、狀態、時間、Task Queue、Search Attribute、Memo 與 Pending Activity，直接由伺服器回答，不經過 Worker。
- **與 Visibility 的差別。** `describe` 查單筆且即時，資料包含 Pending Activity。Visibility 查多筆，屬最終一致性。
- **在外掛裡。** 開啟單一流程時，後端第一個呼叫的就是 `describe`。

### 資料

#### Payload、Data Converter

- **是什麼。** 流程輸入、結果、Activity 與 Signal 參數在 Temporal 內都存成 Payload：一段 metadata（例如 `encoding: json/plain`）加上位元組（[官方文件](https://docs.temporal.io/dataconversion)）。Data Converter 負責在程式物件與 Payload 之間轉換，預設使用 JSON。
- **為什麼要知道。** 伺服器只保存位元組，不知道內容結構。外掛要顯示輸入與結果，必須依相同編碼規則把位元組轉回 JSON。
- **在外掛裡。** 步驟面板將可解碼的輸入與結果以 JSON 呈現。

#### Codec

- **是什麼。** 接在 Data Converter 之後的編解碼層，常用於加密或壓縮 Payload（[官方文件](https://docs.temporal.io/production-deployment/data-encryption)）。加密後，伺服器與 UI 必須透過團隊自架的 [Codec Server](https://docs.temporal.io/codec-server) 才能解讀內容。
- **在外掛裡。** 後端不持有解密金鑰也不執行解密。未設定 `temporal.codec.endpoint` 時，遇到無法解碼的 Payload 只顯示編碼名稱與位元組大小。設定 `temporal.codec.endpoint` 後，瀏覽器會懶載入原始 base64 密文（`GET .../events/:eventId/payloads` 或 Query／Update 回應內嵌的 `raw`）。瀏覽器接著直連你的 Codec Server（`POST <endpoint>/decode`）解密。

#### External Storage

- **是什麼。** Temporal SDK 功能：超過門檻的 Payload 改存到外部物件儲存（例如 S3，[官方文件](https://docs.temporal.io/external-storage)）。事件紀錄只保留參照，包含 bucket、key、SHA-256 與大小。
- **在外掛裡。** 外掛不連線讀取物件儲存，只解析參照並在步驟面板顯示位置與複製按鈕。設定 `temporal.externalStorage.objectUrl` 時，會額外顯示開啟連結。

### 其他

#### Event Group

- **是什麼。** Temporal 的實驗性功能：流程自行將一段步驟標記成群組（例如「第 3 輪檢查」），群組支援巢狀結構（[官方文件](https://docs.temporal.io/glossary)）。
- **在外掛裡。** 流程圖將每個群組畫成可收合的外框，詳細頁也會顯示 **Event Groups** 分頁。

#### gRPC 狀態碼

- **是什麼。** Temporal 伺服器回報錯誤時使用的標準 gRPC 狀態碼。外掛的錯誤轉換（`plugins/temporal-backend/src/repositories/errors.ts`）對應如下：

  | 代碼                                   | 意思                                                        | 外掛轉成的 HTTP 狀態碼                                                                                                              |
  | -------------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
  | `NOT_FOUND`                            | 流程、Schedule 或 Namespace 不存在                          | `404`；針對執行鏈的 cancel／terminate／update 若鏈已結束或換鏈則轉 `409`                                                            |
  | `INVALID_ARGUMENT`                     | 請求參數、語法或 query handler 名稱不合法                   | `400`                                                                                                                               |
  | `ALREADY_EXISTS`                       | 同一個 Workflow ID 已有未結束的流程                         | `409`                                                                                                                               |
  | `FAILED_PRECONDITION`                  | 流程狀態不允許該操作（例如已結束或已暫停）                  | 預設 `409`。僅 Query（`mapQueryError`）遇無 poller 轉 `503`；僅 Pause／Unpause（`mapPauseError`）遇功能未開轉 `501`，其餘維持 `409` |
  | `UNIMPLEMENTED`                        | 伺服器不支援該 RPC 或未開啟 `frontend.WorkflowPauseEnabled` | 僅 Pause／Unpause（`mapPauseError`）特例轉 `501`                                                                                    |
  | `PERMISSION_DENIED`、`UNAUTHENTICATED` | 外掛後端連線至 Temporal 的憑證沒有權限                      | `503`                                                                                                                               |
  | `DEADLINE_EXCEEDED`                    | 超過期限仍未回應                                            | `503`                                                                                                                               |
  | `RESOURCE_EXHAUSTED`                   | 外掛的 Temporal 連線被限流                                  | `503`                                                                                                                               |
  | `UNAVAILABLE`                          | 無法連線到 Temporal 伺服器                                  | `503`                                                                                                                               |

## Backstage 的名詞

| 名詞                   | 文件裡的寫法     | 意思                                                                                    | 官方文件                                                                        |
| ---------------------- | ---------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| catalog                | 保留英文         | Backstage 的軟體目錄，集中存放所有實體                                                  | [Software Catalog](https://backstage.io/docs/features/software-catalog/)        |
| entity                 | 實體             | catalog 裡的一筆項目，例如元件、系統、API 或 `TemporalWorkflow`                         | [Software Catalog](https://backstage.io/docs/features/software-catalog/)        |
| kind                   | 保留英文         | 實體的種類，例如 `Component`。本外掛新增 `TemporalWorkflow` 與選用的 `TemporalTemplate` | [Software Catalog](https://backstage.io/docs/features/software-catalog/)        |
| entity ref             | 實體參照         | 實體的唯一識別字串，格式為 `kind:namespace/name`                                        | [Software Catalog](https://backstage.io/docs/features/software-catalog/)        |
| annotation             | 標註             | 實體 `metadata.annotations` 上的鍵值。本外掛定義多個 `temporal.io/` 開頭的標註          | [Software Catalog](https://backstage.io/docs/features/software-catalog/)        |
| relation、`dependsOn`  | 關係             | 實體之間的關聯。外掛用 `dependsOn` 找出與主實體相關的 `TemporalWorkflow` 實體           | [Software Catalog](https://backstage.io/docs/features/software-catalog/)        |
| processor              | 保留英文         | catalog 匯入實體時執行的驗證與轉換元件                                                  | [Software Catalog](https://backstage.io/docs/features/software-catalog/)        |
| backend plugin         | 後端外掛         | 擁有獨立 HTTP 路由的後端功能套件                                                        | [Backend System](https://backstage.io/docs/backend-system/)                     |
| backend module         | 後端模組         | 掛在特定後端外掛上、擴充其能力的套件                                                    | [Backend System](https://backstage.io/docs/backend-system/)                     |
| feature loader         | 保留英文         | 一次載入多個後端外掛與模組的包裝函式                                                    | [Backend System](https://backstage.io/docs/backend-system/)                     |
| extension point        | 擴充點           | 後端外掛開放給模組註冊自訂行為的介面                                                    | [Backend System](https://backstage.io/docs/backend-system/)                     |
| service ref            | 保留英文         | 後端服務的識別物件，用來宣告相依性                                                      | [Backend System](https://backstage.io/docs/backend-system/)                     |
| credentials            | 身分，或保留英文 | 代表呼叫者的憑證物件，後端跨服務呼叫時隨請求傳遞                                        | [Backend System](https://backstage.io/docs/backend-system/)                     |
| New Frontend System    | 新前端系統       | Backstage 新一代宣告式前端架構，透過 `/alpha` 入口與 blueprint 註冊外掛與模組           | [Frontend System](https://backstage.io/docs/frontend-system/)                   |
| Legacy Frontend System | 舊前端系統       | 傳統以 React 元件與手動路由組裝的前端架構                                               | [Frontend System](https://backstage.io/docs/frontend-system/)                   |
| permission framework   | 權限框架         | 處理授權詢問的框架：外掛提出授權請求，政策負責決定結果                                  | [Permissions](https://backstage.io/docs/permissions/overview/)                  |
| permission             | 權限             | 代表單一可被允許或拒絕的動作，具備唯一名稱                                              | [Permission Concepts](https://backstage.io/docs/permissions/concepts)           |
| resource permission    | 資源權限         | 綁定特定資源類型的權限，政策可依資源屬性判斷                                            | [Permission Concepts](https://backstage.io/docs/permissions/concepts)           |
| policy                 | 政策             | 部署者撰寫的授權規則，決定每項權限的允許或拒絕結果                                      | [Writing a Policy](https://backstage.io/docs/permissions/writing-a-policy/)     |
| conditional decision   | 有條件的決定     | 政策不直接回傳允許或拒絕，改回一組條件交由外掛篩選                                      | [Permission Concepts](https://backstage.io/docs/permissions/concepts)           |
| rule                   | 規則             | 條件裡的單一判斷邏輯，例如判斷使用者是否為實體擁有者                                    | [Custom Rules](https://backstage.io/docs/permissions/custom-rules/)             |
| auditor                | 稽核，或保留英文 | Backstage 內建後端服務，將操作紀錄以結構化事件寫入記錄檔                                | [Backend System](https://backstage.io/docs/backend-system/)                     |
| metrics service        | 保留英文         | Backstage 的指標服務（`metricsServiceRef`），供外掛記錄計數器與直方圖                   | [OpenTelemetry Setup](https://backstage.io/docs/tutorials/setup-opentelemetry/) |
| Scaffolder             | 保留英文         | Backstage 的軟體範本引擎，每個範本由一連串 action 組成                                  | [Software Templates](https://backstage.io/docs/features/software-templates/)    |
| actions registry       | 保留英文         | Backstage 的動作註冊表，提供 AI agent 與 MCP client 呼叫的標準化動作                    | [Backend System](https://backstage.io/docs/backend-system/)                     |
| `config.d.ts`          | 設定的 schema    | 宣告設定鍵的型別與可見性（哪些送到瀏覽器、哪些屬機密）                                  | [Backend System](https://backstage.io/docs/backend-system/)                     |
| `/alpha` 入口          | 保留英文         | 套件的次要匯出入口，放置尚可能調整的介面或新前端系統擴充                                | [Frontend System](https://backstage.io/docs/frontend-system/)                   |
| API report             | 保留英文         | 自動產生的公開介面清單（`report.api.md`），用於偵測破壞性變更                           | [Backend System](https://backstage.io/docs/backend-system/)                     |

## 外掛自己的名詞

| 名詞                                  | 文件裡的寫法          | 意思                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TemporalWorkflow` 實體               | 保留英文              | 本外掛新增的 catalog kind，一個實體代表一個流程類型                                                                                                                                                                                                                                                                                 |
| `TemporalTemplate` 實體               | 保留英文              | 選用的混合式 catalog kind（`temporal.templates.enabled: true`），轉置為使用者 `Template`、`TemporalWorkflow`、Zigflow YAML，以及（僅已棄用 `external-task` 模式）隱藏的 `internal-only` 執行 `Template`；選用 `spec.scaffolderExecution: in-process` 時改由 `temporal-backend-module-scaffolder-worker` 直接執行 `scaffolder:` 區塊 |
| 主實體                                | 主實體                | 請求網址指定的那個實體                                                                                                                                                                                                                                                                                                              |
| 相關實體                              | 相關實體              | 主實體透過 `dependsOn` 關聯的 `TemporalWorkflow` 實體，最多查詢 20 個（`MAX_RELATED_WORKFLOW_ENTITIES`）                                                                                                                                                                                                                            |
| matched entity                        | 比對到的實體          | 流程實際符合的實體：主實體本身，或其中一個相關實體。與主實體不同時，操作權限在兩邊都要通過。後端欄位為 `matchedEntityRef`，API 回應為 `workflowEntityRef`                                                                                                                                                                           |
| `workflowTypeEntityRef`               | 保留英文              | 依 Namespace、流程類型與 Task Queue 找到的 `TemporalWorkflow` 實體參照。只用來在畫面顯示連結，不參與權限檢查                                                                                                                                                                                                                        |
| source                                | 來源                  | 一組「Namespace、Task Queue、流程類型」條件，定義哪些流程歸屬某個實體                                                                                                                                                                                                                                                               |
| `entityRef`、`initiator`、`approvers` | 保留英文              | 外掛選用的 Search Attribute，分別記錄流程歸屬實體、啟動者身分與明確審核對象參照（`group:...`／`user:...`）                                                                                                                                                                                                                          |
| `…Pending` 屬性                       | 保留英文              | 名稱以 `Pending` 結尾的 Search Attribute，外掛會自動轉成 `Waiting for …` 提示文字                                                                                                                                                                                                                                                   |
| Rerun                                 | 保留英文              | 使用相同輸入與新的 Workflow ID 再啟動一次。這是外掛自建操作，不是 Temporal 內建 API                                                                                                                                                                                                                                                 |
| `workflowIdReusePolicy`               | 保留英文              | 啟動時可選的重複使用策略：`ALLOW_DUPLICATE`、`ALLOW_DUPLICATE_FAILED_ONLY`、`REJECT_DUPLICATE`                                                                                                                                                                                                                                      |
| step                                  | 步驟                  | 流程圖上的一個節點，對應 Activity、Timer、子流程、Signal、Update、Pause／Unpause 或等待狀態                                                                                                                                                                                                                                         |
| graph                                 | 流程圖                | 單一 Run 的步驟節點與箭頭，由事件紀錄計算產生                                                                                                                                                                                                                                                                                       |
| progress                              | 進度                  | 清單上顯示的摘要資訊：已完成步數與目前所在步驟                                                                                                                                                                                                                                                                                      |
| stats                                 | 統計                  | `windowDays` 內的 Visibility 計數（執行中、成功、失敗）與最近最多 50 筆已結束執行的抽樣平均耗時                                                                                                                                                                                                                                     |
| run chain、run position               | 執行鏈、run position  | 共用 Workflow ID 的一組 Run，以及目前 Run 在鏈中的位置（例如 `Run 2 of 3`）                                                                                                                                                                                                                                                         |
| `spec.messages`                       | 訊息說明              | `TemporalWorkflow` 實體上對 Signal、Update、Query 的說明、JSON Schema 與範例                                                                                                                                                                                                                                                        |
| `spec.approval`                       | 簽核設定，或保留英文  | `TemporalWorkflow` 實體上的待簽核設定（`searchAttribute`、`summaryQuery`、`approvers`、`approve`、`reject`），供 `/temporal-approvals` 讀取                                                                                                                                                                                         |
| storage reference                     | External Storage 參照 | External Storage 留在事件紀錄裡的外部位置資訊（bucket、key、SHA-256、大小）                                                                                                                                                                                                                                                         |
| cause chain                           | 原因鏈                | 失敗物件中 `cause` 一層指向下一層的鏈結。真正根因常在最深處，外掛最多展開 20 層（`MAX_CAUSE_DEPTH`）                                                                                                                                                                                                                                |
| close event                           | 結束事件              | 一個 Run 的最後一個事件（Completed、Failed、TimedOut、Canceled、Terminated 或 ContinuedAsNew）。`/result` 與截斷時的進度推算會用到它                                                                                                                                                                                                |
| control action                        | 自訂操作              | 模組透過 `temporalControlExtensionPoint` 註冊的客製化流程操作                                                                                                                                                                                                                                                                       |
| model call、tool call                 | 模型呼叫、工具呼叫    | AI 流程裡的兩種步驟，由選用的 LLM 模組（`temporal-backend-module-llm`、`temporal-module-llm`）從事件紀錄辨識                                                                                                                                                                                                                        |
| Zigflow                               | 保留英文              | 以 YAML 定義 Temporal 流程的工具，由兩個選用模組提供整合                                                                                                                                                                                                                                                                            |
| Temporal 頁                           | Temporal 頁           | 側邊欄獨立頁面（清單標題為 `Workflow executions`），供具備 `temporal.workflow.list` 權限者跨實體瀏覽流程                                                                                                                                                                                                                            |
| Approvals 頁                          | Approvals 頁          | 獨立的 `/temporal-approvals` 待簽核收件匣頁（`temporal-module-approvals`），供審核並核准或駁回待簽核流程                                                                                                                                                                                                                            |
| 共用／介面套件                        | 共用／介面套件        | `temporal-common`、`temporal-node`、`temporal-react` 三個基礎套件                                                                                                                                                                                                                                                                   |
| 核心外掛                              | 核心外掛              | `temporal-backend` 與 `temporal` 兩個核心套件，不含八個選用模組                                                                                                                                                                                                                                                                     |

## 程式裡的名詞

這些詞出現在原始碼與[架構](architecture.md)文件裡。完整後端類別關係見 [`CONTRIBUTING.md`](../../CONTRIBUTING.md)。

| 名詞                   | 文件裡的寫法     | 意思                                                                                                                                                                                                 | 位置                                                                                                                                                                         |
| ---------------------- | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| route                  | 路由             | Express HTTP 路由處理器：解析參數、呼叫授權、呼叫 service、回傳 JSON                                                                                                                                 | `plugins/temporal-backend/src/routes/`                                                                                                                                       |
| access service         | 授權服務         | `TemporalAccessService`：向權限框架查詢、讀 catalog、確認流程歸屬實體                                                                                                                                | `plugins/temporal-node/src/alpha.ts`、`plugins/temporal-backend/src/access/DefaultTemporalAccessService.ts`                                                                  |
| service                | service          | 使用情境層的邏輯類別：組 visibility 查詢、轉換資料、建圖、執行控制操作                                                                                                                               | `plugins/temporal-backend/src/services/`                                                                                                                                     |
| repository             | repository       | 實際對 Temporal 伺服器發出 gRPC 請求的閘道層                                                                                                                                                         | `plugins/temporal-backend/src/repositories/`                                                                                                                                 |
| `TemporalService`      | 保留英文         | 管理共用 Temporal gRPC 連線與設定的後端服務（`temporalServiceRef`）                                                                                                                                  | `plugins/temporal-node/src/TemporalService.ts`                                                                                                                               |
| `TemporalPluginClient` | 保留英文         | 後端模組呼叫外掛 HTTP API 的 client，會夾帶代理呼叫者的 token，讓權限與稽核照原呼叫者計算                                                                                                            | `plugins/temporal-node/src/client.ts`                                                                                                                                        |
| `TemporalApi`          | 保留英文         | 前端元件與模組存取外掛後端 API 的介面（`temporalApiRef`）                                                                                                                                            | `plugins/temporal-react/src/api.ts`                                                                                                                                          |
| `TemporalCodecApi`     | 保留英文         | 瀏覽器端 Codec Server 解密介面（`temporalCodecApiRef`）與預設 `TemporalCodecClient`，將密文送至 `POST <endpoint>/decode` 且絕不附帶 Backstage token                                                  | `plugins/temporal-react/src/api.ts#TemporalCodecApi`、`plugins/temporal/src/api/TemporalCodecClient.ts#TemporalCodecClient`                                                  |
| `TemporalMetrics`      | 保留英文         | 封裝 `metricsServiceRef` 的指標記錄器，輸出 `temporal.call.duration` 與 `temporal.limiter.rejected`                                                                                                  | `plugins/temporal-backend/src/lib/metrics.ts`                                                                                                                                |
| composition root       | composition root | 建立並組裝全部服務、repository 與路由的進入點                                                                                                                                                        | `plugins/temporal-backend/src/plugin.ts`                                                                                                                                     |
| entity context         | entity context   | 授權服務讀取實體後回傳的結構，包含主實體、Namespace 與相關實體                                                                                                                                       | `plugins/temporal-node/src/alpha.ts#TemporalEntityContext`                                                                                                                   |
| loaded workflow        | loaded workflow  | 授權服務與路由讀取單筆流程後的結構，包含流程詳情、entity context、比對到的實體與呼叫者身分                                                                                                           | `plugins/temporal-node/src/alpha.ts#TemporalAccessibleWorkflow`、`plugins/temporal-backend/src/routes/shared.ts#LoadedWorkflow`                                              |
| LLM adapter            | 保留英文         | 選用 LLM 後端模組內的解析器，將特定 AI SDK 的事件紀錄轉成模型呼叫與工具呼叫步驟（非公開擴充點）                                                                                                      | `plugins/temporal-backend-module-llm/src/service/llm/`                                                                                                                       |
| graph enricher         | 保留英文         | 後端模組經 `temporalGraphExtensionPoint` 加入的掛鉤（`TemporalGraphEnricher`），在建構流程圖時把資料寫進步驟與 Event Group 的 `extensions`                                                           | `plugins/temporal-node/src/alpha.ts#temporalGraphExtensionPoint`、`plugins/temporal-backend/src/services/graph.ts#buildWorkflowGraph`                                        |
| history steps service  | 保留英文         | 服務（`temporalHistoryStepsServiceRef`），以外掛的上限與解碼器讀取一個已授權 Run 的歷史並回傳解析好的步驟，供模組路由使用                                                                            | `plugins/temporal-node/src/alpha.ts#temporalHistoryStepsServiceRef`、`plugins/temporal-backend/src/temporalHistoryStepsServiceFactory.ts#temporalHistoryStepsServiceFactory` |
| step extension         | 步驟擴充         | 前端掛鉤（`TemporalStepExtensionDef`），在流程圖、側欄、時間軸與 Event Group 裡繪製、調整尺寸、標示與連接經過豐富化的步驟；以 `TemporalStepExtensionBlueprint` 或舊系統的 `stepExtensions` prop 註冊 | `plugins/temporal-react/src/extensions.ts#TemporalStepExtensionDef`、`plugins/temporal-react/src/blueprints.tsx#TemporalStepExtensionBlueprint`                              |
| `DecodedPayload`       | 保留英文         | 後端回傳 Payload 的統一外殼，區分已解碼 JSON（`value`）、無法解碼（`undecodable: true`，可帶內嵌 `raw` base64）或 External Storage 參照（`external`）                                                | `plugins/temporal-common/src/types.ts#DecodedPayload`                                                                                                                        |
| audit event            | 稽核事件         | 打到外掛路由的操作與 Query 會在權限檢查前建立稽核事件。無效或過長網址參數記為 `<invalid>`；模組層前置拒絕不計入                                                                                      | `plugins/temporal-backend/src/routes/shared.ts#audited`、`plugins/temporal-backend/src/routes/shared.ts#requestWorkflowMeta`                                                 |
| service principal      | service 主體     | 以服務身分驗證的呼叫者（例如 `backend.auth.externalAccess` 靜態 token），由 `ServerPermissionClient` 放行、不進 `PermissionPolicy`。Actions 與 Scaffolder 模組預設擋下其寫入                         | `plugins/temporal-backend-module-actions/src/actions.ts`、`plugins/temporal-backend/src/access/internalTemplates.ts#restrictInternalTemporalTemplates`                       |
| layout baseline        | 版面基準         | 流程圖排版的 golden file，測試用來比對座標，包含無框步驟圖與 Zigflow 定義圖兩份                                                                                                                      | `plugins/temporal/src/components/graph/layoutBaseline.ts`、`plugins/temporal-module-zigflow/src/components/definition/definitionLayoutBaseline.ts`                           |
| detail state           | 詳細頁網址狀態   | 寫在詳細頁網址查詢參數的檢視狀態：`?tab=…&step=…`                                                                                                                                                    | `plugins/temporal/src/components/detailState.ts`                                                                                                                             |
| deadline               | 期限             | 單次 Temporal 呼叫的最長等待時間（例如讀取 10 秒、Query 35 秒、自訂操作 60 秒）                                                                                                                      | `plugins/temporal-backend/src/lib/deadlines.ts#TEMPORAL_DEADLINES`                                                                                                           |
| `callTemporal`         | 保留英文         | 每次呼叫 Temporal 都會經過的共用函式：取連線、設期限、記指標與 log、轉換錯誤                                                                                                                         | `plugins/temporal-backend/src/repositories/temporalCall.ts#callTemporal`                                                                                                     |
| error mapping          | 錯誤轉換         | 將 Temporal gRPC 狀態碼與 client 錯誤轉成固定訊息的 Backstage HTTP 錯誤                                                                                                                              | `plugins/temporal-backend/src/repositories/errors.ts`                                                                                                                        |
| page token             | 分頁憑據         | Temporal 清單分頁回傳的 `nextPageToken`，後端原樣轉交給前端                                                                                                                                          | `plugins/temporal-backend/src/repositories/TemporalReadRepository.ts`                                                                                                        |
| truncated              | 截斷             | 讀取達到上限時停止並在回應標記 `truncated: true`。事件紀錄截斷時，進度改搭配 `describe` 與結束事件推算                                                                                               | `plugins/temporal-common/src/graph.ts`、`plugins/temporal-common/src/schedules.ts`                                                                                           |
| allowlist              | 白名單           | 設定中明列允許使用的 Namespace、Signal 名稱與 Update 名稱                                                                                                                                            | `temporal.connection.namespaces`、`temporal.control`                                                                                                                         |
