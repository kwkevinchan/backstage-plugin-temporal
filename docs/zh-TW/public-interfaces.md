# 公開介面

[English](../public-interfaces.md) | 繁體中文

名詞寫法統一以[名詞表](glossary.md)為準。

這篇回答：這個版本庫以外的程式可以依賴什麼？每一部分接在哪裡？它列出所有別的安裝會依賴、改了就會弄壞別人的介面。範圍包含 npm 入口、前後端擴充點、HTTP API、權限、設定鍵，以及 catalog 標註和 kind。也涵蓋外掛寫進 Temporal 的資料，以及 Scaffolder 和 Zigflow 模組。每一類都附一個可以照抄的短範例。

要在自己的 Backstage 裝這套外掛、寫模組擴充它、或從別的程式呼叫它時讀這篇。安裝步驟和每個設定的意思以 [README](../../README.md)（英文）為準，這篇用連結指過去，不重複。介面背後的分層見[架構](architecture.md)和[運作方式](how-it-works.md)。

- [穩定度](#穩定度)
- [介面在哪裡](#介面在哪裡)
- [npm 入口](#npm-入口)
- [後端擴充](#後端擴充)
- [前端擴充](#前端擴充)
- [HTTP API](#http-api)
- [權限](#權限)
- [設定鍵](#設定鍵)
- [Catalog：標註和 `TemporalWorkflow` kind](#catalog標註和-temporalworkflow-kind)
- [外掛寫出的資料](#外掛寫出的資料)
- [Scaffolder](#scaffolder)
- [Zigflow](#zigflow)
- [實驗性：模型呼叫和 Event Groups](#實驗性模型呼叫和-event-groups)
- [範例](#範例)
- [不公開的部分](#不公開的部分)
- [讓這篇保持正確](#讓這篇保持正確)

## 穩定度

每個匯出的名稱在文件註解裡都有 release tag，[API report](#讓這篇保持正確) 的每一行也會標出來：

| 標記      | 意思                                                                                                                                                                                                                                                                                                                                                                                                 |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@public` | 正式支援的 API。`1.0.0` 之前，minor 版本仍可能改動它，changelog 會寫出來（[README](../../README.md)）。                                                                                                                                                                                                                                                                                              |
| `@alpha`  | 可以用，但版本之間不保證相容。`./alpha` 入口只有這一種（包含 `temporal-common/alpha` 的實驗性型別與本外掛各套件內部共用的輔助函式），`./ui` 也是。由於本外掛各套件彼此以 `^` 範圍（例如 `^0.1.0`）依賴 `temporal-common/alpha`、`temporal-node/alpha`、`temporal-react/alpha` 與 `temporal/ui`，這些入口的不相容改動只出在 `^` 不會接受的版本（`0.x` 時為 minor 版本，見 [`temporal`](#temporal)）。 |
| 實驗性    | 模型呼叫的型別和 Event Groups。minor 版本可能改動，見[實驗性](#實驗性模型呼叫和-event-groups)。不要依賴它們。                                                                                                                                                                                                                                                                                        |

HTTP API、權限、設定鍵、標註、kind 和 search attribute 沒有自己的標記。它們跟著提供或讀取它們的套件（`temporal-backend`，`@public`），實驗性的路由和設定鍵除外。

## 介面在哪裡

![外掛的介面在哪裡。Backstage app 裡，你的 app 和外掛使用 temporal 和 temporal-react 的 npm 入口（1）與前端擴充：temporal-react 的 blueprint、props、temporalApiRef（2）。瀏覽器、其他後端外掛、Scaffolder 模組和 actions 模組呼叫 /api/temporal 底下的 HTTP API（3）。Backstage 後端裡，你的模組使用 temporal-node 的擴充點和 service ref（4），你的權限政策使用 temporal-common 的權限和 temporal-backend/alpha 的條件（5），catalog 多了 TemporalWorkflow kind，外掛讀取這個 kind 和實體上的標註（6），app-config 放 temporal 設定鍵（7）。後端用 @temporalio/client 連到 Temporal，並寫入 search attribute、identity 和稽核事件（8）。Worker 執行你的流程程式。](images/interfaces-overview.excalidraw.svg)

每個數字是一類介面，下面各節照這個順序。青綠色是前端用的，橘色是後端程式用的，紫色是跨過程序邊界的（HTTP、Temporal）。

1. **npm 入口**：十四個套件的入口（[npm 入口](#npm-入口)）。
2. **前端擴充**：blueprint、舊系統的 props 和 `temporalApiRef`（[前端擴充](#前端擴充)）。
3. **HTTP API**：`/api/temporal` 底下（[HTTP API](#http-api)）。
4. **後端擴充**：service ref 和擴充點（[後端擴充](#後端擴充)）。
5. **權限**：給你的權限政策用的權限和條件（[權限](#權限)）。
6. **Catalog**：`TemporalWorkflow` 與 `TemporalTemplate` kind 和標註（[Catalog](#catalog標註和-temporalworkflow-kind)）。
7. **設定**：`temporal` 底下的鍵（[設定鍵](#設定鍵)）。
8. **外掛寫出的資料**：寫進 Temporal 和稽核紀錄的內容（[外掛寫出的資料](#外掛寫出的資料)）。

## npm 入口

![十三個發佈套件和它們的入口，每格是名稱數、release tag 和 API report 檔。temporal-common：. 118 個 public（report.api.md），./alpha 44 個 alpha（report-alpha.api.md）。temporal-node：. 12 個 public（report.api.md），./alpha 22 個 alpha（report-alpha.api.md）。temporal-react：. 16 個 public（report.api.md），./alpha 19 個 alpha（report-alpha.api.md）。temporal-backend：. 3 個 public（report.api.md），./alpha 7 個 alpha（report-alpha.api.md）。temporal：. 14 個 public（report.api.md），./alpha 3 個 alpha（report-alpha.api.md），./ui 44 個 alpha，只給同捆套件用（report-ui.api.md）。temporal-module-approvals：. 3 個 public（report.api.md），./alpha 5 個 alpha（report-alpha.api.md）。temporal-backend-module-llm：. 2 個 public。temporal-module-llm：. 1 個 public，./alpha 3 個 alpha。temporal-backend-module-zigflow：. 1 個 public。temporal-module-zigflow：. 1 個 public，./alpha 3 個 alpha。temporal-backend-module-actions：. 1 個 public。scaffolder-backend-module-temporal：. 1 個 public。scaffolder-module-temporal：. 3 個 public，./alpha 4 個 alpha。](images/entry-points.excalidraw.svg)

套件名稱都以 `@kwkevinchan/backstage-plugin-` 開頭。每個入口完整、自動產生的清單是它的 API report（最後一欄）。下面的表格說明每個名稱的用途。

| 套件                                 | 入口      | 名稱數 | 標記      | 給誰用                                                                          | API report                                                                            |
| ------------------------------------ | --------- | -----: | --------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `temporal-common`                    | `.`       |    118 | `@public` | 共用型別、路徑、權限、標註、實體工具與 `TemporalTemplate` 轉置器                | [`report.api.md`](../../plugins/temporal-common/report.api.md)                        |
|                                      | `./alpha` |     44 | `@alpha`  | 實驗性型別（LLM、Event Groups）與內部共用工具                                   | [`report-alpha.api.md`](../../plugins/temporal-common/report-alpha.api.md)            |
| `temporal-node`                      | `.`       |     12 | `@public` | 需要 Temporal 或外掛 HTTP client 的其他後端程式                                 | [`report.api.md`](../../plugins/temporal-node/report.api.md)                          |
|                                      | `./alpha` |     22 | `@alpha`  | 後端模組：存取／步驟紀錄 ref、控制／步驟圖擴充點                                | [`report-alpha.api.md`](../../plugins/temporal-node/report-alpha.api.md)              |
| `temporal-react`                     | `.`       |     16 | `@public` | 其他前端程式：`temporalApiRef`、`temporalCodecApiRef`、舊型別                   | [`report.api.md`](../../plugins/temporal-react/report.api.md)                         |
|                                      | `./alpha` |     19 | `@alpha`  | 前端模組：5 個流程、排程與步驟 blueprint 及內部 ref                             | [`report-alpha.api.md`](../../plugins/temporal-react/report-alpha.api.md)             |
| `temporal-backend`                   | `.`       |      3 | `@public` | 安裝後端                                                                        | [`report.api.md`](../../plugins/temporal-backend/report.api.md)                       |
|                                      | `./alpha` |      7 | `@alpha`  | 存取與步驟紀錄服務預設 factory、權限規則條件、隱藏範本權限工具                  | [`report-alpha.api.md`](../../plugins/temporal-backend/report-alpha.api.md)           |
| `temporal`                           | `.`       |     14 | `@public` | 舊前端系統：外掛、頁面、卡片、`TemporalClient`、`TemporalCodecClient`           | [`report.api.md`](../../plugins/temporal/report.api.md)                               |
|                                      | `./alpha` |      3 | `@alpha`  | 新前端系統：外掛、`TemporalControlActionBlueprint` 與 `temporalTranslationRef`  | [`report-alpha.api.md`](../../plugins/temporal/report-alpha.api.md)                   |
|                                      | `./ui`    |     44 | `@alpha`  | 只給本版本庫的同捆套件（含 `SchemaArgsField`、共用解密 hook）                   | [`report-ui.api.md`](../../plugins/temporal/report-ui.api.md)                         |
| `temporal-module-approvals`          | `.`       |      3 | `@public` | 舊前端系統（`TemporalApprovalsPage`、`TemporalPendingApprovalsCard`）           | [`report.api.md`](../../plugins/temporal-module-approvals/report.api.md)              |
|                                      | `./alpha` |      5 | `@alpha`  | 新前端系統（`default`、`temporalApprovalsPage`）                                | [`report-alpha.api.md`](../../plugins/temporal-module-approvals/report-alpha.api.md)  |
| `temporal-backend-module-llm`        | `.`       |      2 | `@public` | 安裝 LLM 後端模組與步驟圖 enricher                                              | [`report.api.md`](../../plugins/temporal-backend-module-llm/report.api.md)            |
| `temporal-module-llm`                | `.`       |      1 | `@public` | 舊前端系統（`temporalLlmStepExtension`）                                        | [`report.api.md`](../../plugins/temporal-module-llm/report.api.md)                    |
|                                      | `./alpha` |      3 | `@alpha`  | 新前端系統                                                                      | [`report-alpha.api.md`](../../plugins/temporal-module-llm/report-alpha.api.md)        |
| `temporal-backend-module-zigflow`    | `.`       |      1 | `@public` | 安裝模組                                                                        | [`report.api.md`](../../plugins/temporal-backend-module-zigflow/report.api.md)        |
| `temporal-module-zigflow`            | `.`       |      1 | `@public` | 舊前端系統                                                                      | [`report.api.md`](../../plugins/temporal-module-zigflow/report.api.md)                |
|                                      | `./alpha` |      3 | `@alpha`  | 新前端系統                                                                      | [`report-alpha.api.md`](../../plugins/temporal-module-zigflow/report-alpha.api.md)    |
| `temporal-backend-module-actions`    | `.`       |      1 | `@public` | 安裝模組                                                                        | [`report.api.md`](../../plugins/temporal-backend-module-actions/report.api.md)        |
| `scaffolder-backend-module-temporal` | `.`       |      1 | `@public` | 安裝模組                                                                        | [`report.api.md`](../../plugins/scaffolder-backend-module-temporal/report.api.md)     |
| `scaffolder-module-temporal`         | `.`       |      3 | `@public` | 舊前端系統（`TemporalWorkflowPickerFieldExtension`、`TemporalTemplateOutputs`） | [`report.api.md`](../../plugins/scaffolder-module-temporal/report.api.md)             |
|                                      | `./alpha` |      4 | `@alpha`  | 新前端系統（表單欄位＋零設定任務自動跳轉）                                      | [`report-alpha.api.md`](../../plugins/scaffolder-module-temporal/report-alpha.api.md) |

前後端程式都從 `@kwkevinchan/backstage-plugin-temporal-common` 匯入共用定義。實驗性型別與本外掛各套件內部共用的輔助函式在 `@kwkevinchan/backstage-plugin-temporal-common/alpha`。這些內部工具僅供本外掛自己的套件使用。後端模組從 `@kwkevinchan/backstage-plugin-temporal-node`（`.` 與 `./alpha`）匯入 service ref、擴充點與 HTTP client，不依賴 `temporal-backend`。前端模組與其他外掛從 `@kwkevinchan/backstage-plugin-temporal-react`（`.` 與 `./alpha`）匯入 `temporalApiRef`、舊前端擴充型別與五個流程、排程與步驟 blueprint，不依賴 `temporal`。`temporal-backend/alpha` 不會載入外掛本體。

### `temporal-backend`

| 名稱                                                                             | 入口      | 是什麼                                                                                                                                      | 什麼時候用                                                                |
| -------------------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `default`                                                                        | `.`       | Feature loader：`temporalPlugin`、`temporalAccessServiceFactory`、`temporalHistoryStepsServiceFactory`、`catalogModuleTemporalWorkflowKind` | 安裝後端：`backend.add(import('…-temporal-backend'))`                     |
| `temporalPlugin`                                                                 | `.`       | 後端外掛（`pluginId: 'temporal'`）                                                                                                          | 一個一個加功能，例如不要 catalog 模組                                     |
| `catalogModuleTemporalWorkflowKind`                                              | `.`       | Catalog 模組（`catalog` / `temporal-workflow-kind`），帶 `TemporalWorkflow` 與選用的 `TemporalTemplate` processor                           | catalog 在另一個後端執行                                                  |
| `temporalAccessServiceFactory`                                                   | `./alpha` | `temporalAccessServiceRef` 的預設 factory                                                                                                   | 只加 `temporalPlugin` 時                                                  |
| `temporalHistoryStepsServiceFactory`                                             | `./alpha` | `temporalHistoryStepsServiceRef` 的預設 factory                                                                                             | 只加 `temporalPlugin` 時                                                  |
| `temporalWorkflowPermissionRules`                                                | `./alpha` | `temporal-workflow` 的四條規則                                                                                                              | 用其他工具組條件                                                          |
| `temporalWorkflowConditions`、`createTemporalWorkflowConditionalDecision`        | `./alpha` | list 權限的條件和條件式決定                                                                                                                 | 你的權限政策                                                              |
| `restrictInternalTemporalTemplates`、`excludeInternalTemporalTemplatesCondition` | `./alpha` | （已棄用）權限政策工具與 catalog 條件：把隱藏的 `internal-only` `TemporalTemplate` 執行範本限制為僅 service 主體可用                        | 開啟 `temporal.templates.enabled: true` 且仍有舊版 `external-task` 範本時 |

### `temporal-backend-module-scaffolder-worker`

| 名稱                                                                                             | 入口 | 是什麼                                                                                                          | 什麼時候用                                                     |
| ------------------------------------------------------------------------------------------------ | ---- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `default`、`temporalScaffolderWorkerModule`                                                      | `.`  | 後端模組（`temporal` / `scaffolder-worker`），為選用 `spec.scaffolderExecution: in-process` 的範本跑內建 worker | 想在 Backstage 內直接跑 `scaffolder:` 區塊、不再產生隱藏範本時 |
| `temporalScaffolderWorkerActionsExtensionPoint`、`TemporalScaffolderWorkerActionsExtensionPoint` | `.`  | 擴充點（`temporal.scaffolderWorker.actions`），供其他後端模組註冊自訂 Scaffolder `TemplateAction`               | 要替公司自訂的 `scaffolder:` 步驟註冊 action 時                |
| `DEFAULT_SCAFFOLDER_WORKER_TASK_QUEUE`、`ExecuteScaffolderBlockInput`                            | `.`  | 預設 task queue 常數（`'backstage-scaffolder-worker'`）與 activity 輸入型別                                     | 程式化設定或檢視 worker queue 時                               |

### `temporal-node`

| 名稱                                                                                                                                                                                             | 入口      | 是什麼                                                                                               | 什麼時候用                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `temporalServiceRef`                                                                                                                                                                             | `.`       | 共用 Temporal 連線的 root service ref（`temporal.client`）                                           | 其他後端程式要呼叫 Temporal，或你要換掉連線                            |
| `TemporalService`                                                                                                                                                                                | `.`       | 它的 interface：`getClient()`、`getConnection()`、namespace、search attribute 名稱、Web UI 連結      | 使用或實作這個服務                                                     |
| `DefaultTemporalService`、`readTemporalServiceOptions`、`TemporalServiceOptions`、`TemporalConnectionAuth`                                                                                       | `.`       | 服務的預設實作，以及從設定讀出的選項                                                                 | 要擴充連線，例如加上用戶端憑證（[範例](#自己提供-temporalserviceref)） |
| `TemporalSearchAttributeNames`                                                                                                                                                                   | `.`       | `{ entityRef?, initiator?, approvers? }`，設定的屬性名稱                                             | 讀 `getSearchAttributeNames()`                                         |
| `TemporalPluginClient`                                                                                                                                                                           | `.`       | 以使用者身分呼叫外掛路由的 client                                                                    | 你的後端模組要代使用者呼叫外掛                                         |
| `buildWorkflowUrl`、`continuedAsNewRunIdOf`                                                                                                                                                      | `.`       | run 在 Backstage 的連結；被拒的操作改接到哪個 run                                                    | 同上                                                                   |
| `resolveWorkflowNamespace`、`WorkflowNamespaceOptions`                                                                                                                                           | `.`       | 流程的 namespace：給定的、實體的，或預設                                                             | 同上                                                                   |
| `temporalAccessServiceRef`                                                                                                                                                                       | `./alpha` | 存取檢查的 plugin scope service ref（`temporal.access`）                                             | 你的模組有自己的路由、要用同樣的檢查，或要自己決定存取                 |
| `TemporalAccessService` 和型別 `TemporalAccessibleWorkflow`、`TemporalEntityContext`、`TemporalWorkflowEntityLoadResult`                                                                         | `./alpha` | 存取的 interface（[見下](#temporalaccessserviceref)）                                                | 同上                                                                   |
| `temporalHistoryStepsServiceRef`、`TemporalHistoryStepsService`、`TemporalWorkflowHistorySteps`                                                                                                  | `./alpha` | 讀取歷史步驟（5,000 事件上限）的 plugin scope service ref（[見下](#temporalhistorystepsserviceref)） | 你的後端模組要檢視流程歷史步驟                                         |
| `temporalControlExtensionPoint`、`TemporalControlExtensionPoint`、`TemporalControlAction`、`TemporalControlActionContext`                                                                        | `./alpha` | 自訂流程操作                                                                                         | 加一個你自己的操作                                                     |
| `temporalGraphExtensionPoint`、`TemporalGraphExtensionPoint`、`TemporalGraphEnricher`、`TemporalGraphEnricherStep`、`TemporalGraphStepEnricherContext`、`TemporalGraphEventGroupEnricherContext` | `./alpha` | 步驟圖節點與 event group 的自訂 enricher（[見下](#temporalgraphextensionpoint)）                     | 你的後端模組要在步驟圖上附加資料                                       |
| `temporalWorkflowPermissionResourceRef`、`TemporalWorkflowFilter`                                                                                                                                | `./alpha` | `temporal-workflow` 權限 resource，以及規則在列表時轉成什麼                                          | 加權限規則                                                             |
| `inCondition`、`quote`                                                                                                                                                                           | `./alpha` | 用檢查過的值組 visibility 查詢的條件；遇到不安全的值會拒絕                                           | 你的權限規則的 `toQuery`                                               |

### `temporal-common`

`.` 有 118 個 `@public` 名稱（[`report.api.md`](../../plugins/temporal-common/report.api.md)）。`./alpha` 有 44 個 `@alpha` 名稱，包含實驗性 LLM 與 Event Groups 型別，以及本外掛各套件內部共用的輔助函式（[`report-alpha.api.md`](../../plugins/temporal-common/report-alpha.api.md)）。

| 分組（原始檔）                                         | 名稱                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | 誰會用                                                                          |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| 流程（`types.ts`，23）                                 | `WorkflowRef`、`WorkflowRunRef`、`WorkflowSummary`、`WorkflowDetail`、`WorkflowStatus`、`WorkflowStatusFilter`、`WORKFLOW_STATUSES`、`WorkflowFailure`、`PendingActivity`、`RelatedWorkflows`、`WorkflowListResponse`、`WorkflowTypeOverview`、`WorkflowTypeOverviewRun`、`WorkflowTypeOverviewRequest`、`WorkflowTypeOverviewResponse`、`MAX_WORKFLOW_TYPE_OVERVIEW_REFS`、`WorkflowHistoryEvent`、`WorkflowHistoryResponse`、`WorkflowResultResponse`、`DecodedPayload`、`ExternalPayload`、`RawTemporalPayload`、`WorkflowEventPayloadsResponse` | HTTP API 的呼叫端、自訂操作                                                     |
| 步驟圖和進度（`graph.ts`，12）                         | `WorkflowGraphResponse`、`WorkflowGraphNode`、`WorkflowGraphEdge`、`WorkflowNodeKind`、`WorkflowNodeStatus`、`WorkflowNodeAttempt`、`WorkflowNodeEvent`、`WorkflowDeadline`、`WorkflowRunChain`、`WorkflowProgressResponse`、`WorkflowCurrentMessage`、`WorkflowTextMessage`                                                                                                                                                                                                                                                                        | `…/graph`、`…/progress` 的呼叫端                                                |
| 操作（`controls.ts`，12）                              | `WorkflowControlOperation`、`WorkflowMessageRequest`、`WorkflowUpdateRequest`、`WorkflowMessageResponse`、`WorkflowIdReusePolicy`、`WorkflowStartRequest`、`WorkflowStartResponse`、`WorkflowMessageDefinition`、`WorkflowMessageDefinitionsResponse`、`buildWorkflowOperationPath`、`buildWorkflowActionPath`、`buildWorkflowMessageDefinitionsPath`                                                                                                                                                                                               | 操作流程的呼叫端                                                                |
| 排程（`schedules.ts`，8）                              | `TemporalSchedule`、`TemporalScheduleAction`、`TemporalScheduleListResponse`、`TemporalScheduleNoteRequest`、`TemporalScheduleOperation`、`SCHEDULES_PATH`、`buildEntitySchedulesPath`、`buildScheduleOperationPath`                                                                                                                                                                                                                                                                                                                                | 排程路由的呼叫端                                                                |
| 路徑（`paths.ts`，5）                                  | `buildWorkflowPath`、`buildWorkflowRunPath`、`buildEntityWorkflowsPath`、`WORKFLOWS_PATH`、`WORKFLOW_TYPE_OVERVIEW_PATH`                                                                                                                                                                                                                                                                                                                                                                                                                            | 組 HTTP API 路徑                                                                |
| 權限（`permissions.ts`，13）                           | 10 個權限（`temporalWorkflowReadPermission` … `temporalWorkflowRerunPermission`，含 `temporalWorkflowPausePermission`，見[權限](#權限)）、`temporalPermissions`、`temporalControlPermissions`、`RESOURCE_TYPE_TEMPORAL_WORKFLOW`                                                                                                                                                                                                                                                                                                                    | 權限政策、自訂操作、按鈕                                                        |
| 標註（`annotations.ts`，12）                           | `TEMPORAL_NAMESPACE_ANNOTATION`、`TEMPORAL_TASK_QUEUE_ANNOTATION`、`TEMPORAL_WORKFLOW_TYPE_ANNOTATION`、`TemporalAnnotations`、`parseTemporalAnnotations`、`InvalidTemporalAnnotationError`、`isTemporalAvailable`、`getDependsOnTemporalWorkflowRefs`、`isValidNamespaceName`、`isValidTaskQueueName`、`isValidWorkflowTypeName`、`isValidWorkflowIdPrefix`                                                                                                                                                                                        | 實體頁、catalog processor、驗證                                                 |
| `TemporalWorkflow` kind（`workflowEntity.ts`，16）     | `TEMPORAL_WORKFLOW_API_VERSION`、`TEMPORAL_WORKFLOW_KIND`、`DEFAULT_APPROVAL_SEARCH_ATTRIBUTE`、`TemporalWorkflowApprovalAction`、`TemporalWorkflowApprovalSpec`、`TemporalWorkflowContractOperation`、`TemporalWorkflowContractSpec`、`TemporalWorkflowEntityV1alpha1`、`isTemporalWorkflowEntity`、`isTemporalWorkflowEntityRef`、`parseTemporalWorkflowSpec`、`InvalidTemporalWorkflowSpecError`、`getTemporalWorkflowSource`、`getTemporalWorkflowExampleArgs`、`getTemporalWorkflowApproval`、`getTemporalWorkflowContract`                    | 讀取流程實體、`spec.approval` 與 `spec.contract` 的程式                         |
| 訊息（`messages.ts`，5）                               | `TemporalWorkflowMessageSpec`、`TemporalWorkflowMessagesSpec`、`getTemporalWorkflowMessages`、`mergeWorkflowMessageDefinitions`、`exampleArgs`                                                                                                                                                                                                                                                                                                                                                                                                      | kind 的 `spec.messages`                                                         |
| 定義（`definition.ts`，4）                             | `TEMPORAL_DEFINITION_FORMATS`、`TemporalDefinitionFormat`、`TemporalWorkflowDefinitionSpec`、`getTemporalWorkflowDefinitionSpec`                                                                                                                                                                                                                                                                                                                                                                                                                    | kind 的 `spec.definition`                                                       |
| `TemporalTemplate` kind（`temporalTemplate.ts`，11）   | `TEMPORAL_TEMPLATE_API_VERSION`、`TEMPORAL_TEMPLATE_KIND`、`TEMPORAL_INTERNAL_EXECUTION_ANNOTATION`、`TEMPORAL_PARENT_TEMPLATE_ANNOTATION`、`TEMPORAL_SCAFFOLDER_ACTIVITY_NAME`、`TEMPORAL_INTERNAL_EXECUTION_TAG`、`TemporalTemplateEntityV1alpha1`、`TemporalTemplateTranspileResult`、`isTemporalTemplateEntity`、`translateTemplateExpressionsToJq`、`transpileTemporalTemplate`                                                                                                                                                                | 混合式 `TemporalTemplate` catalog processor 與轉置器                            |
| 實驗性：LLM（`llm.ts`，`./alpha`，16）                 | `LLM_EXTENSION_KEY`、`readNodeLlmExtension`、`readEventGroupLlmExtension`、`WorkflowNodeLlmExtension`、`WorkflowEventGroupLlmExtension`、`addLlmUsage`、`buildLlmCallPath`、`WorkflowLlmCallResponse`、`WorkflowLlmMessage`、`WorkflowLlmPart`、`WorkflowLlmRecord`、`WorkflowLlmRecordState`、`WorkflowLlmSummary`、`WorkflowLlmToolCallRef`、`WorkflowLlmUsage`、`WorkflowLlmToolLink`                                                                                                                                                            | [實驗性](#實驗性模型呼叫和-event-groups)：不要用                                |
| 實驗性：Event Groups（`eventGroups.ts`，`./alpha`，2） | `WorkflowEventGroup`、`WorkflowEventGroupKind`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | [實驗性](#實驗性模型呼叫和-event-groups)：Event Groups 在 Temporal 是實驗性功能 |

`DecodedPayload` 維持現在的三種形狀（`{ encoding, value }`、`{ encoding, size, undecodable: true, metadata? }`、`{ encoding, external }`），之後的版本只會加選填欄位。`WorkflowResultResponse.result` 以及圖步驟的 `result` 都是這個外殼：一個 payload、多個 payload 時是陣列，payload 清單是空的則為 `null`。圖步驟的 `input` 也一樣，只有 marker 的 details 是以 detail 名稱為鍵的對應表。它們不是解開後的 JSON。

### `temporal-react`

| 名稱                                                                                                                                                                                                                                                                                                 | 入口      | 是什麼                                                               | 什麼時候用                                       |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | -------------------------------------------------------------------- | ------------------------------------------------ |
| `temporalApiRef`、`TemporalApi`、`temporalCodecApiRef`、`TemporalCodecApi`                                                                                                                                                                                                                           | `.`       | 後端的 client：ref 和 interface                                      | 其他外掛呼叫後端，或換掉它                       |
| `TemporalWorkflowActionDef`、`TemporalWorkflowSectionDef`、`TemporalWorkflowListActionDef`、`TemporalScheduleActionDef`、`TemporalStepExtensionDef`、`TemporalEventGroupColumn`                                                                                                                      | `.`       | 舊系統 props 與步驟擴充收的型別                                      | 舊系統的 props 或步驟擴充                        |
| `TemporalWorkflowExtensionProps`、`TemporalWorkflowListActionProps`、`TemporalScheduleActionProps`、`TemporalStepDrawerProps`、`TemporalStepNodeProps`、`TemporalStepExtraEdge`                                                                                                                      | `.`       | 你的元件收到的 props 與型別，兩套系統相同                            | 寫按鈕、分頁、控制項或步驟擴充                   |
| `TemporalWorkflowActionBlueprint`、`TemporalWorkflowSectionBlueprint`、`TemporalWorkflowListActionBlueprint`、`TemporalScheduleActionBlueprint`、`TemporalStepExtensionBlueprint`                                                                                                                    | `./alpha` | 五個流程、排程與步驟 blueprint（[見下](#blueprint-和-props)）        | 新系統加按鈕、分頁、控制項或步驟擴充             |
| `temporalWorkflowActionDataRef`、`temporalWorkflowSectionDataRef`、`temporalWorkflowListActionDataRef`、`temporalScheduleActionDataRef`、`temporalStepExtensionDataRef`、`TEMPORAL_WORKFLOW_EXTENSIONS_API_ID`、`temporalWorkflowExtensionsApiRef`、`TemporalWorkflowExtensionsApi`、`lazyComponent` | `./alpha` | 內部 data ref、擴充 API ref 與載入輔助函式（並重新匯出步驟擴充型別） | 供 `@kwkevinchan/backstage-plugin-temporal` 使用 |

### `temporal`

| 名稱                                                                                  | 入口      | 是什麼                                                                                | 什麼時候用                         |
| ------------------------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------------- | ---------------------------------- |
| `default`                                                                             | `./alpha` | 新前端系統的外掛，有 10 個擴充（[ID](#extension-id)）                                 | 裝在新系統的 app                   |
| `TemporalControlActionBlueprint`                                                      | `./alpha` | 執行後端自訂操作的按鈕 blueprint                                                      | 新系統加控制按鈕                   |
| `temporalTranslationRef`                                                              | `./alpha` | 前端文字的翻譯 ref，內建 `zh-TW`（[語言](user-guide/01-install-and-connect.md#語言)） | 改文字或加語言                     |
| `temporalPlugin`                                                                      | `.`       | 舊系統的外掛                                                                          | 舊 app 的 `createApp({ plugins })` |
| `EntityTemporalContent`、`EntityTemporalContentProps`                                 | `.`       | 實體分頁和它的 props                                                                  | 舊系統的 `EntityPage.tsx`          |
| `TemporalPage`、`TemporalPageProps`                                                   | `.`       | Temporal 頁和它的 props                                                               | 舊系統的 `App.tsx`                 |
| `EntityTemporalWorkflowSummaryCard`、`EntityTemporalRelatedWorkflowsCard`             | `.`       | `TemporalWorkflow` 實體和依賴它的實體的總覽卡片                                       | 舊系統的實體頁                     |
| `isTemporalAvailable`、`isTemporalWorkflowEntity`、`getDependsOnTemporalWorkflowRefs` | `.`       | 給 `EntitySwitch` 和 `if` 用的條件（`temporal-common` 也有）                          | 舊系統的實體頁                     |
| `createTemporalControlActionDef`、`TemporalControlActionButtonOptions`                | `.`       | 舊系統的 action，按鈕會執行後端的自訂操作                                             | 舊系統的 `workflowActions`         |
| `TemporalClient`                                                                      | `.`       | `TemporalApi` 的預設實作                                                              | 繼承或替換預設 client              |
| `TemporalCodecClient`                                                                 | `.`       | `TemporalCodecApi` 的預設實作：送到 `<temporal.codec.endpoint>/decode`                | 繼承或替換 codec client            |

`./ui`（步驟圖畫布、狀態工具、面板、class 名稱、`entityContentRouteRef`）是給同版本一起發佈的同捆套件（`temporal-module-approvals`、`temporal-module-zigflow` 與 `temporal-module-llm`）用的。裡面的名稱都是 `@alpha`。會讓它們不相容的改動，只出在 `^` 範圍不會接受的版本（外掛還在 `0.x` 時就是 minor 版本）。因此模組對這個套件的 `^` 依賴是安全的。其他套件不應該使用。

### 模組

| 套件                                 | 名稱                                                                                                                                      | 入口      | 是什麼                                                                                                       |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------ |
| `temporal-module-approvals`          | `TemporalApprovalsPage`、`TemporalPendingApprovalsCard`、`temporalApprovalsRouteRef`                                                      | `.`       | 舊系統的審核收件匣頁（`/temporal-approvals`）、首頁／總覽待審核卡片與 route ref                              |
|                                      | `default`、`temporalApprovalsPage`、`temporalMyRequestsPage`、`temporalApprovalStepExtensionBlueprint`、`temporalApprovalsTranslationRef` | `./alpha` | `temporal` 的前端模組，含 `page:temporal/approvals`                                                          |
| `temporal-backend-module-llm`        | `default`、`temporalModuleLlm`                                                                                                            | `.`       | 後端模組 `temporal` / `llm`：步驟圖豐富化與 `GET .../llm-calls/:eventId`（實驗性）                           |
| `temporal-module-llm`                | `temporalLlmStepExtension`                                                                                                                | `.`       | 舊系統的模型與工具呼叫步驟擴充（實驗性）                                                                     |
|                                      | `default`、`temporalLlmStepExtensionBlueprint`、`temporalLlmTranslationRef`                                                               | `./alpha` | `temporal` 的前端模組，含 `temporal-step-extension:temporal/llm`（實驗性）                                   |
| `temporal-backend-module-zigflow`    | `default`                                                                                                                                 | `.`       | 後端模組 `temporal` / `zigflow`：定義檔的路由                                                                |
| `temporal-module-zigflow`            | `EntityTemporalDefinitionContent`                                                                                                         | `.`       | 舊系統的 Definition 分頁                                                                                     |
|                                      | `default`、`temporalDefinitionContent`、`temporalZigflowTranslationRef`                                                                   | `./alpha` | `temporal` 的前端模組，含 `entity-content:temporal/definition`                                               |
| `temporal-backend-module-actions`    | `default`                                                                                                                                 | `.`       | 後端模組 `temporal` / `actions`：actions registry 的五個 action                                              |
| `scaffolder-backend-module-temporal` | `default`                                                                                                                                 | `.`       | 後端模組 `scaffolder` / `temporal`：四個範本 action                                                          |
| `scaffolder-module-temporal`         | `TemporalWorkflowPickerFieldExtension`、`TemporalWorkflowPickerUiOptions`、`TemporalTemplateOutputs`                                      | `.`       | 舊系統的表單欄位、它的 `ui:options`，以及供 `TemporalTemplate` 自動跳轉的任務輸出元件                        |
|                                      | `default`、`temporalWorkflowPickerFormField`、`temporalTasksAutoRedirectExtension`、`scaffolderTemporalTranslationRef`                    | `./alpha` | `scaffolder` 的前端模組，含 `scaffolder-form-field:scaffolder/temporal-workflow-picker` 與零設定任務自動跳轉 |

## 後端擴充

![temporal-backend 內部，請求往下經過四層：routes（router.ts 是讀取和 Query；controlRoutes.ts 是操作，只在 temporal.control.enabled 為 true 時掛上）、access（TemporalAccessService，ref 是 temporalAccessServiceRef，搭配權限框架和 catalog）、services（WorkflowQueries 等查詢類別、WorkflowCommands），再經 TemporalService（temporalServiceRef，root scope）到 Temporal。左邊是外掛的模組：temporalControlExtensionPoint 把自訂操作接到操作路由，你自己的路由使用 temporalAccessServiceRef，LLM 模組經由 temporalGraphExtensionPoint 加上 graph enricher、經由 temporalHistoryStepsServiceRef 讀取歷史步驟，並加一條讀取模型呼叫的路由，Zigflow 模組在 /api/temporal 下加一條路由，並經由 temporalAccessServiceRef 檢查讀取權限。右邊是其他後端程式：Scaffolder 模組以使用者身分呼叫 HTTP API，你的其他外掛依賴 temporalServiceRef，你為 temporalAccessServiceRef 或 temporalServiceRef 提供的 factory 會取代預設的。](images/backend-interfaces.excalidraw.svg)

六個介面（`temporalServiceRef`、`temporalAccessServiceRef`、`temporalControlExtensionPoint`、`temporalHistoryStepsServiceRef`、`temporalGraphExtensionPoint`，加上 catalog 模組）。其餘的類別由外掛自己建立，不匯出（見[不公開的部分](#不公開的部分)）。

### `temporalServiceRef`

`@kwkevinchan/backstage-plugin-temporal-node`，`@public`。**root** scope 的服務：整個後端共用一條 Temporal 連線，讀 `temporal.connection`。預設 factory 跟著 ref 一起，所以任何外掛或模組都能直接依賴它，不必再裝別的。

| 成員                            | 回傳                                                                                            |
| ------------------------------- | ----------------------------------------------------------------------------------------------- |
| `getClient({ namespace? })`     | `@temporalio/client` 的 `Client`；不允許的 namespace 會被拒絕                                   |
| `getConnection({ namespace? })` | 一個 namespace 的 `Connection`；預設服務所有 namespace 共用一條（第一次使用時建立，關機時關閉） |
| `getDefaultNamespace()`         | `temporal.connection.defaultNamespace`                                                          |
| `isNamespaceAllowed(ns)`        | `ns` 是否在 `temporal.connection.namespaces` 裡（一定包含預設 namespace）                       |
| `getSearchAttributeNames()`     | 從 `temporal.searchAttributes` 來的 `TemporalSearchAttributeNames`                              |
| `getWebUiUrl(ref)`              | Temporal Web UI 的連結；沒有 `temporal.webUi.baseUrl` 時是 undefined                            |

外掛自己的每一次 Temporal 呼叫，讀取和操作都一樣，都經過這個服務：在 `getConnection({ namespace })` 上，以 `Connection.withDeadline` 設期限。`getClient({ namespace })` 的 client 必須用同一條連線：自訂操作的期限設在它上面，在別條連線上的 client 呼叫沒有期限。為這個 ref 加上你自己的 factory，就會在所有地方換掉連線（[範例](#自己提供-temporalserviceref)），例如設定不支援的用戶端憑證（mTLS）。為此有匯出 `DefaultTemporalService`（預設實作）和 `readTemporalServiceOptions`（從 `temporal` 讀出它的選項）：繼承這個類別，覆寫 `getConnection` 和 `close`。

### `temporalAccessServiceRef`

`./alpha`，`@alpha`。`temporal` 外掛的 **plugin** scope 服務：外掛每條路由都會跑的檢查。外掛的模組（也就是 `createBackendModule({ pluginId: 'temporal' })`）在自己的路由裡用它，讓「誰能看這個流程」只有一個定義。

| 方法                                                        | 做什麼                                                                                                                                                                                                                                                                                                |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `loadWorkflow(ref, { entityRef?, credentials })`            | 讀流程並做完所有檢查：先查 namespace；有 `entityRef` 時檢查那個實體上的讀取權限；沒有時先用 list 權限判斷流程本身，不允許才改看流程 search attribute 指的實體（[順序](#流程在哪個實體上檢查權限)）。流程是透過依賴的 `TemporalWorkflow` 實體對到時，回傳 `matchedEntityRef`：那個實體上的權限也要檢查 |
| `authorizeOn(permission, entityRef, credentials)`           | 在實體上檢查一個 `catalog-entity` 權限；沒有實體時要求無條件 ALLOW                                                                                                                                                                                                                                    |
| `loadEntity(entityRef, permission, credentials)`            | 先檢查權限，再讀實體和它依賴的 `TemporalWorkflow` 實體                                                                                                                                                                                                                                                |
| `loadWorkflowEntities(entityRefs, permission, credentials)` | 用一次請求檢查多個 `TemporalWorkflow` 實體的權限，再讀出允許的實體；其他的不回傳，流程無法顯示的實體附上 `error`                                                                                                                                                                                      |
| `canListAll`、`authorizeWorkflowList`                       | list 權限和它的 visibility 查詢                                                                                                                                                                                                                                                                       |

套件的預設匯出會裝上預設 factory（`temporalAccessServiceFactory`）。要用別的方式決定存取，就為這個 ref 加上你自己的 factory，預設的會被略過。這個 ref 是 plugin scope，其他外掛用不到：從其他外掛請改以使用者身分呼叫 [HTTP API](#http-api)。

### `temporalControlExtensionPoint`

`./alpha`，`@alpha`。`addControlAction(action)` 加一個自訂操作，路由是 `POST …/actions/:actionId`（[流程](#一次自訂操作從按鈕到-temporal)）。`TemporalControlAction` 的欄位：

| 欄位         | 意思                                                                                                                                                                                                                                                                         |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`         | 英文字母、數字、`.`、`_`、`-`，以字母開頭；不能重複（重複會讓啟動失敗）                                                                                                                                                                                                      |
| `permission` | 在 `handle` 執行前，對流程所屬實體檢查的 `catalog-entity` 權限                                                                                                                                                                                                               |
| `filter?`    | `(workflow: WorkflowDetail) => boolean`；false 時回 `409`                                                                                                                                                                                                                    |
| `handle`     | `(ref, body, { entity?, workflow, firstRunId?, credentials, client }) => Promise<JsonValue \| void>`；`ref` 是打開的那次執行，`firstRunId`（也是 `workflow.firstRunId`）是 Temporal 回報的執行鏈 ID，讓 action 自己決定要對單一 run 或整條鏈操作；回傳值以 `{ result }` 送回 |

即使 `temporal.control.enabled` 是 false，擴充點也會註冊，所以模組照樣能啟動。它們的操作會被略過並記一筆警告。`id` 格式不正確時，不論操作是否啟用，啟動都會失敗。`client` 帶著後端的連線，能碰到 namespace 裡的每個流程，以及該憑證能到的其他 namespace。會動到其他流程的操作，要自己用 `temporalAccessServiceRef` 檢查那些流程。

`handle` 丟出的錯誤照內建操作的方式回應。`@backstage/errors` 的錯誤用它自己的狀態碼。Temporal client 的 `WorkflowNotFoundError` 回 `404`、`WorkflowUpdateFailedError` 回 `400`、`WorkflowUpdateRPCTimeoutOrCancelledError` 回 `503`。gRPC 錯誤依 code 回應：`NOT_FOUND` 回 `404`、`INVALID_ARGUMENT` 回 `400`、`ALREADY_EXISTS` 和 `FAILED_PRECONDITION` 回 `409`、`UNAVAILABLE` 和 `DEADLINE_EXCEEDED` 回 `503`。其他錯誤回 `500`。來自 Temporal 或 client 的錯誤使用固定文字，不是 Temporal 原文（見 [HTTP API](#http-api)）。唯一例外是流程拒絕 update 時回應帶的失敗訊息（`400`）。`client` 連不上時回 `503`。整個操作裡 `client` 的每次呼叫共用一個 60 秒的期限。需要更久的操作，把呼叫包在 `client.connection.withDeadline(deadline, fn)` 裡：那裡給的期限會取代 `fn` 裡面那些呼叫的 60 秒。

### `temporalHistoryStepsServiceRef`

`./alpha`，`@alpha`。`temporal` 外掛的 **plugin** scope 服務（`temporal.historySteps`）：讀取與 `/graph` 相同 5,000 筆事件上限的歷史步驟。呼叫前須先透過 `temporalAccessServiceRef.loadWorkflow` 載入 `workflow`，以確保 namespace 與權限檢查都已執行。套件的預設匯出會裝上 `temporalHistoryStepsServiceFactory`。

### `temporalGraphExtensionPoint`

`./alpha`，`@alpha`。`addGraphEnricher(enricher)` 註冊 `TemporalGraphEnricher`（`{ id, enrichSteps?, enrichEventGroups? }`），於核心步驟圖建構完成後執行，把附屬資料寫進 `WorkflowGraphNode.extensions[id]` 或 `WorkflowEventGroup.extensions[id]`。重複的 `id` 會讓啟動失敗。單一 enricher 拋出錯誤時會記錄警告並隔離，不影響核心步驟圖回傳。

### Feature loader 和 catalog 模組

`backend.add(import('@kwkevinchan/backstage-plugin-temporal-backend'))` 會加四個 feature：`temporalPlugin`、`temporalAccessServiceFactory`、`temporalHistoryStepsServiceFactory`、`catalogModuleTemporalWorkflowKind`。catalog 模組是 `catalog` 外掛的模組。後端沒有 catalog 時會被略過，拆開部署時要把它加到執行 catalog 的那個後端。沒有它，catalog 會拒收 `TemporalWorkflow` 實體。

## 前端擴充

![前端擴充出現在哪裡。下方是實體分頁和 Temporal 頁：流程列表上方是 list action（先是 Start workflow，再來是你的），每個排程上是 schedule action，一次執行的詳細頁上，動作列放 action（Signal、Cancel 等操作，再來是你的，然後是 Query 和 Refresh），section 是 Steps、Timeline、Events、Details 後面的分頁，step extension 加在步驟圖的步驟上。上方並排的是新前端系統：@kwkevinchan/backstage-plugin-temporal-react/alpha 的五個 blueprint 和 @kwkevinchan/backstage-plugin-temporal/alpha 的 TemporalControlActionBlueprint 接到 api:temporal/workflow-extensions（內部用，在 temporal-react/alpha）的 actions、sections、listActions、scheduleActions、stepExtensions 輸入；舊前端系統：EntityTemporalContent 和 TemporalPage 的 workflowActions、workflowSections、workflowListActions、scheduleActions、stepExtensions props，以及 createTemporalControlActionDef。兩條路徑到同一個位置，props 在前，同一個 id 只留一個。元件拿到 TemporalWorkflowExtensionProps，並透過 temporalApiRef（api:temporal，TemporalClient）呼叫後端。](images/frontend-mounts.excalidraw.svg)

### Blueprint 和 props

兩套前端系統填的是同樣頁面（實體分頁和 Temporal 頁）上的同樣五個位置。頁面先放舊系統的 props，再放 `api:temporal/workflow-extensions` 收集到的擴充，同一個 `id` 只留一個。

| 位置                 | 新系統（`./alpha`）                                                 | 輸入              | 舊系統的 prop（`EntityTemporalContent`、`TemporalPage`） | 元件收到                          | `filter` 收到      |
| -------------------- | ------------------------------------------------------------------- | ----------------- | -------------------------------------------------------- | --------------------------------- | ------------------ |
| 詳細頁的動作列       | `TemporalWorkflowActionBlueprint`、`TemporalControlActionBlueprint` | `actions`         | `workflowActions`（`TemporalWorkflowActionDef[]`）       | `TemporalWorkflowExtensionProps`  | `WorkflowDetail`   |
| 詳細頁的分頁         | `TemporalWorkflowSectionBlueprint`（需要 `title`）                  | `sections`        | `workflowSections`（`TemporalWorkflowSectionDef[]`）     | `TemporalWorkflowExtensionProps`  | `WorkflowDetail`   |
| 流程列表上方         | `TemporalWorkflowListActionBlueprint`                               | `listActions`     | `workflowListActions`                                    | `TemporalWorkflowListActionProps` | `{ entity? }`      |
| 排程列表的每一列     | `TemporalScheduleActionBlueprint`                                   | `scheduleActions` | `scheduleActions`                                        | `TemporalScheduleActionProps`     | `TemporalSchedule` |
| 步驟圖、時間軸與側欄 | `TemporalStepExtensionBlueprint`                                    | `stepExtensions`  | `stepExtensions`（`TemporalStepExtensionDef[]`）         | 步驟擴充 hook                     | `matches(step)`    |

外掛自己的操作也放在這些位置。新系統是擴充 `temporal-workflow-action:temporal/controls`、`temporal-workflow-list-action:temporal/start`、`temporal-schedule-action:temporal/controls`。舊系統是 `EntityTemporalContent` 和 `TemporalPage` 把它們放在你的前面。`temporal.control.enabled` 是 false 時它們什麼都不顯示，`TemporalControlActionBlueprint` 和 `createTemporalControlActionDef` 產生的按鈕也一樣。你自己寫的其他擴充不會看這個設定鍵。

各個 blueprint 和它產生的擴充的 kind：

| Blueprint                             | Kind                            |
| ------------------------------------- | ------------------------------- |
| `TemporalWorkflowActionBlueprint`     | `temporal-workflow-action`      |
| `TemporalControlActionBlueprint`      | `temporal-control-action`       |
| `TemporalWorkflowSectionBlueprint`    | `temporal-workflow-section`     |
| `TemporalWorkflowListActionBlueprint` | `temporal-workflow-list-action` |
| `TemporalScheduleActionBlueprint`     | `temporal-schedule-action`      |

`TemporalControlActionBlueprint`（舊系統是 `createTemporalControlActionDef`）是做好的 action：一個按鈕，替後端的操作呼叫 `runWorkflowAction()`。參數是 `TemporalControlActionButtonOptions`（`actionId`、`label`、`confirm?`、`permission?`）加上 `filter?`。給了 `permission`，沒有這個權限的使用者看到的按鈕會停用。

### 入口點與兩套前端系統

前端外掛（`@kwkevinchan/backstage-plugin-temporal`）對兩套前端系統各有一個入口，共用 API ref、舊版擴充型別和五個 workflow／schedule／step blueprint 在 `@kwkevinchan/backstage-plugin-temporal-react`：

- `temporal` 的 `.` 是舊前端系統：`temporalPlugin`、頁面元件（`EntityTemporalContent`、`TemporalPage`、卡片）與 `createTemporalControlActionDef()`。以 prop 傳入的定義（`TemporalWorkflowActionDef` 等）和 `temporalApiRef` 在 `temporal-react` 的 `.`。
- `temporal` 的 `./alpha` 是新前端系統：預設匯出外掛本身與 `TemporalControlActionBlueprint`。它也匯出兩個系統都能用的 `temporalTranslationRef`。`temporal-react` 的 `./alpha` 匯出五個 workflow／schedule／step blueprint。兩者皆為 `@alpha`，在穩定版前形狀可能會變。

兩套入口畫出相同的頁面，也讀取相同的共用擴充。因此任一系統寫的動作或分頁都會出現在實體分頁和 Temporal 頁。兩套系統在五處不同：

| 主題           | 舊系統（`.`）                                                                                                           | 新系統（`./alpha`）                                                                                                 |
| -------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 擴充 ID        | 由你自訂字串 `id`。重複時保留第一個；你傳入的排在共用擴充前面。                                                         | 由 Backstage 依 kind、namespace 與 name 組合（例如 `temporal-workflow-action:my-plugin/approve`），全 app 唯一。    |
| 錯誤與載入處理 | 元件直接渲染，此處不捕捉元件內部錯誤。                                                                                  | blueprint 以 `ExtensionBoundary` 和 `Suspense`（無 fallback）包住元件；錯誤留在該擴充內，loader 延遲載入。          |
| 分頁標題       | 不檢查 `title`；空字串會產生沒有名字的分頁。                                                                            | `TemporalWorkflowSectionBlueprint` 收到空的 `title` 會拋出錯誤。                                                    |
| 頁面外框       | `TemporalPage` 自己畫頁面與 `Temporal` 標頭。                                                                           | 頁面顯示在 app 的頁面外框內，沿用 app 依外掛標題畫出的標頭。                                                        |
| 順序與自訂 ID  | 內建操作按鈕排在前面，後面依 prop 順序放你的定義。`createTemporalControlActionDef({ id })` 可指定 `id`，預設取動作 ID。 | 順序取決於 Backstage 提供掛載點擴充的順序。`TemporalControlActionBlueprint` 沒有 `id` 選項，以擴充 `name` 作為 ID。 |

從舊前端系統移轉到新前端系統時，請對自己寫的每個擴充逐一確認這五點。

### `TemporalWorkflowExtensionProps`

action 和 section 收到的 props。測試元件時，用這些 props 渲染它：

| 欄位                | 是什麼                                                                       |
| ------------------- | ---------------------------------------------------------------------------- |
| `workflow`          | 顯示中的 `WorkflowDetail`                                                    |
| `entity?`           | 頁面所屬的 catalog 實體；Temporal 頁上沒有                                   |
| `reload()`          | 重新讀取流程，例如你的按鈕改動了它之後                                       |
| `workflowHref(ref)` | 同一頁（實體分頁或 Temporal 頁）上另一次執行的詳細頁連結，例如剛啟動的那一次 |

list action 收到 `{ entity?, workflowHref(ref) }`。schedule action 收到 `{ schedule, entity?, reload() }`。

### `temporalApiRef`

`temporalApiRef`（`plugin.temporal.api`）和它的 interface `TemporalApi` 是 [HTTP API](#http-api) 的 client：讀取（`listEntityWorkflows`、`listWorkflows`、`listWorkflowRuns`、`getWorkflow`、`getWorkflowGraph`…）和操作（`startWorkflow`、`signalWorkflow`、`runWorkflowAction`…）。針對一次執行的方法都收 `WorkflowRunRef`（帶 run ID）和流程所屬的 `entityRef`，後端在它上面檢查權限。`listWorkflowRuns` 列出一個 workflow ID 的所有 run。你的擴充和其他外掛用 `useApi` 呼叫它。外掛提供 `TemporalClient` 作為預設（新系統是擴充 `api:temporal`，舊系統是 `temporalPlugin`）。新方法會跟著它呼叫的後端路由在 minor 版本加入，這不算 breaking change。要換掉 client，請繼承 `TemporalClient`，只覆寫你要改的方法，新方法才會照常運作。

它和擴充的收集是兩回事：`api:temporal/workflow-extensions` 只替頁面收集 blueprint 的輸出（內部用，API ref 放在 `temporal-react/alpha` 供前端本體使用）。換掉 `api:temporal` 會改變每個頁面和擴充跟後端溝通的方式（[範例](#覆寫一個擴充)）。

### Extension ID

新系統的外掛有這些擴充。用 `temporalPlugin.getExtension(id).override(...)` 加 `temporalPlugin.withOverrides(...)` 改它，或在 `app.extensions` 停用它：

| ID                                             | 是什麼                                                         |
| ---------------------------------------------- | -------------------------------------------------------------- |
| `page:temporal`                                | `/temporal` 上的 Temporal 頁                                   |
| `entity-content:temporal`                      | 實體的 Temporal 分頁                                           |
| `entity-card:temporal/workflow-summary`        | `TemporalWorkflow` 實體的摘要卡片                              |
| `entity-card:temporal/related-workflows`       | 依賴流程實體的實體上的流程實體卡片                             |
| `api:temporal`                                 | `temporalApiRef`，預設 `TemporalClient`                        |
| `api:temporal/codec`                           | `temporalCodecApiRef`，預設 `TemporalCodecClient`              |
| `api:temporal/workflow-extensions`             | blueprint 的收集點；內部用（`temporal-react/alpha`），可以停用 |
| `temporal-workflow-action:temporal/controls`   | Signal、Update、Cancel、Terminate、Rerun                       |
| `temporal-workflow-list-action:temporal/start` | Start workflow                                                 |
| `temporal-schedule-action:temporal/controls`   | Pause、Resume、Run now                                         |

模組另外加上 `page:temporal/approvals`（Approvals）、`temporal-step-extension:temporal/llm`（LLM，實驗性）、`entity-content:temporal/definition`（Zigflow），以及 `scaffolder-form-field:scaffolder/temporal-workflow-picker` 與覆寫 `sub-page:scaffolder/tasks` 的任務自動跳轉包裝（Scaffolder）。你用 blueprint 做的擴充，ID 的形式是 `<kind>:<plugin ID>/<name>`，例如 `temporal` 外掛的模組裡，`TemporalControlActionBlueprint.make({ name: 'escalate' })` 產生的按鈕是 `temporal-control-action:temporal/escalate`。

### 路由和連結

外掛有兩個 route ref：`root`（Temporal 頁，`temporal:root`）和 `entityContent`（實體分頁，`temporal:entity-content`）。舊系統是主入口的 `temporalPlugin.routes.root`、`temporalPlugin.routes.entityContent`。新系統是 `./alpha` 預設匯出上同樣的 `routes`。其他外掛用 `useRouteRef(temporalPlugin.routes.root)` 連到 Temporal 頁。

在這兩個頁面底下，一次執行的詳細頁在 `namespaces/:namespace/workflows/:workflowId/runs/:runId`：Temporal 頁在 `/temporal` 時就是 `/temporal/namespaces/:namespace/workflows/:workflowId/runs/:runId`，也就是頁面路徑後面接 `temporal-common` 的 `buildWorkflowRunPath`。Scaffolder 模組（和 actions registry 模組）的 `workflowUrl` 輸出用的就是這個形狀，放在 `temporal.pagePath`（預設 `/temporal`）底下。`temporal-node` 的 `buildWorkflowUrl` 會組出它。不帶 run 的 `namespaces/:namespace/workflows/:workflowId`（`buildWorkflowPath`）列出這個 workflow ID 的所有 run。只有一個 run 時直接打開那個 run。

## HTTP API

所有路由都在後端外掛的 base URL `/api/temporal` 底下，需要 Backstage 的憑證。憑證可以是使用者 token，或其他後端外掛代表某個使用者取得的 token。

HTTP API 的合約正本是 OpenAPI 規格 [`plugins/temporal-backend/src/schema/openapi.yaml`](../../plugins/temporal-backend/src/schema/openapi.yaml)，隨後端套件一起發佈。規格定義每個參數、請求內容、回應，以及每條路由檢查的權限。路由的測試會對照回應（以及不是 400 的請求）。另有對帳測試兩邊對照規格和程式。CI 會驗證規格（`yarn lint:openapi`），見[OpenAPI spec](../../plugins/temporal-backend/README.md#openapi-spec)（英文）。下面的表格是總覽。

> **服務身分不經過權限政策。** 用後端外掛自己的身分（`auth.getOwnServiceCredentials()`）呼叫時是 service principal，Backstage 對 service principal 的每個權限都直接允許，不會問權限政策（除非 token 帶有 `accessRestrictions`）。這樣的呼叫端可以讀取和操作允許的 namespace 裡的每個流程。只在「可以做外掛能做的所有事」的程式裡用它；要照使用者的權限，請用 `auth.getPluginRequestToken({ onBehalfOf: <使用者的憑證> })`（[範例](#從其他後端呼叫-http-api)）。

`:wf` 代表 `namespaces/:namespace/workflows/:workflowId/runs/:runId`，也就是一次執行。`:wf` 底下的每條路由、workflow ID 的 run 清單和排程操作都收 `?entityRef=`，也就是流程顯示時所屬的實體。

#### 流程在哪個實體上檢查權限

- 有 `entityRef`：檢查那個實體上的讀取權限（`temporal.workflow.read`），而且流程必須是它的流程（否則 `404`）。流程是透過開啟實體依賴的 `TemporalWorkflow` 實體對到時（含其子流程透過祖先對到時），權限檢查兩個實體。開啟的實體和實際對到的 `TemporalWorkflow` 實體都必須允許 `temporal.workflow.read` 和所有操作權限。開啟實體自己的 annotation 或 search attribute 就對得到流程時，只檢查開啟的實體。
- 沒有：先用 list 權限判斷流程本身（`temporal.workflow.list`），條件也會套用。不允許時，改對流程 `searchAttributes.entityRef` 屬性指的實體做上面的檢查。list 權限和實體上的讀取權限都不可能允許的呼叫者，在讀流程之前就回 `403`。對其他人而言，除非 list 權限允許所有流程，打不開的流程都回 `404`（和流程不存在時一樣）。沒有這個屬性或透過讀不到的實體都屬於這種情況。
- 操作接著檢查自己的權限，對象是讀取時用的實體。若透過依賴的 `TemporalWorkflow` 實體對到，也必須同時在對到的實體上允許。由 list 權限允許的流程，讀取時沒有用到實體。這時操作先檢查流程能否用 search attribute 指向的實體當作 `entityRef` 打開。條件是呼叫者能讀這個實體、流程在它的 namespace 裡，而且屬於它的流程。通過時才改用這個實體，並且也檢查對到的 `TemporalWorkflow` 實體。任何能啟動流程的人都能設定這個屬性。沒通過檢查、不存在或讀不到的實體，都視為沒有實體。沒有實體的流程，這個權限必須無條件允許。

錯誤採用 Backstage 錯誤格式。`400` 是輸入錯誤，`401` 是沒有有效憑證，`403` 是拒絕，`404` 是找不到。`409` 代表衝突，例如 `signal` 的流程不在執行中（已接續的 run 會帶 `continuedAsNewRunId`），或重跑還在執行中的 run。操作的 filter 拒絕、Temporal 拒絕（workflow ID 已使用、排程狀態不對）也回 `409`。`update` 或 `terminate` 遇到整條執行鏈已結束，或同一個 workflow ID 已變成別條鏈時同樣回 `409`。`cancel` 遇到已結束的鏈回 `202`，Temporal 不做任何事。Temporal 伺服器不回報鏈的 ID 時，這些操作只作用在打開的 run。`503` 代表連不到 Temporal、逾時未回應、後端遭限流、後端憑證遭拒，或 query／update 無 Worker 及時回應。

Temporal 拒絕呼叫的錯誤，以及流程狀態不對的錯誤，會在訊息旁帶 `code`。若訊息提到流程或狀態，`params` 會帶這些值。訊息一律是英文。

**錯誤訊息。** 來自 Temporal 或其 client 的錯誤，訊息是固定文字。Temporal 說的原文（位址、visibility query、伺服器的細節）寫進後端的 log，附上呼叫名稱、namespace 和 gRPC 狀態，不會傳到瀏覽器。在 production 模式，路由也不會回傳 stack trace，或沒預期到的錯誤的訊息。

| 狀態  | 訊息                                                                                                                                                                                                                          |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `404` | Temporal 沒有的東西回 `Not found in Temporal`。查找流程或實體的路由，訊息會帶呼叫者給的 ID 或參照                                                                                                                             |
| `400` | `Temporal rejected the request as invalid`；query 的處理器失敗或沒有這個名稱的處理器時是 `The workflow failed the query`。呼叫者自己輸入的問題（參數錯誤、不允許的 namespace）訊息會指出那個輸入                              |
| `409` | `The resource already exists in Temporal`、`The resource is not in a state that allows this`、`The workflow rejected the query`                                                                                               |
| `503` | `Temporal is not reachable`、`Temporal did not answer in time`、`Temporal is rate limiting the backend`、`Temporal refused the credentials of the backend`、`No worker answered in time`、`The update did not finish in time` |
| `500` | `Internal server error`                                                                                                                                                                                                       |

API 回傳的 Worker 訊息只有一種：流程拒絕 update 的失敗（`400`），那是流程自己的程式碼寫給呼叫者的。流程類型總覽每一項的 `error.message` 是 `Temporal is rate limiting the backend`（同時 `rateLimited: true`）、`Temporal did not answer in time` 或 `The numbers could not be read` 其中一個。

後端沒有提供的路由回**沒有內容**的 `404`：`temporal.control.enabled` 為 false 時的操作路由，以及沒裝 Zigflow 後端模組時的定義路由。兩個列表路由收 `searchAttribute`：一個必須為 true 的 `Bool` search attribute 名稱。

讀取一定提供：

| 方法和路徑                                         | 權限                                                                                                                                                    | 請求                                                                                                             | 回應                                 |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| `GET /entities/:kind/:namespace/:name/workflows`   | `temporal.workflow.read`（實體）                                                                                                                        | `status`、`allRuns`、`searchAttribute`、`pageSize`、`pageToken`                                                  | `WorkflowListResponse`               |
| `POST /workflow-types/overview`                    | 每個實體上的 `temporal.workflow.read`，一次請求檢查；讀不到的實體不回傳（不是回 `403`）                                                                 | `WorkflowTypeOverviewRequest`（1 到 25 個 `TemporalWorkflow` 參照）                                              | `WorkflowTypeOverviewResponse`       |
| `GET /entities/:kind/:namespace/:name/schedules`   | `temporal.workflow.read`（實體）                                                                                                                        |                                                                                                                  | `TemporalScheduleListResponse`       |
| `GET /workflows`                                   | `temporal.workflow.list`（條件轉成查詢）                                                                                                                | `namespace`、`status`、`allRuns`、`workflowType`、`workflowIdPrefix`、`searchAttribute`、`pageSize`、`pageToken` | `WorkflowListResponse`               |
| `GET /schedules`                                   | `temporal.workflow.list`，無條件                                                                                                                        | `namespace`                                                                                                      | `TemporalScheduleListResponse`       |
| `GET /namespaces/:namespace/workflows/:workflowId` | 有 `entityRef` 時是它上面的 `temporal.workflow.read`（只列它的 run；實體要在路徑的 namespace）；沒有時是 `temporal.workflow.list`，條件套用到每一個 run | `entityRef`、`pageSize`、`pageToken`                                                                             | `WorkflowListResponse`               |
| `GET /:wf`                                         | read                                                                                                                                                    | `entityRef`                                                                                                      | `WorkflowDetail`                     |
| `GET /:wf/graph`                                   | read（含輸入、結果、步驟的 summary、event group 的 label 和完整的失敗）                                                                                 | `entityRef`                                                                                                      | `WorkflowGraphResponse`              |
| `GET /:wf/progress`                                | read                                                                                                                                                    | `entityRef`                                                                                                      | `WorkflowProgressResponse`           |
| `GET /:wf/message-definitions`                     | read                                                                                                                                                    | `entityRef`                                                                                                      | `WorkflowMessageDefinitionsResponse` |
| `GET /:wf/history`                                 | read                                                                                                                                                    | `entityRef`、`pageSize`、`pageToken`                                                                             | `WorkflowHistoryResponse`            |
| `GET /:wf/events/:eventId/payloads`                | read（單一歷史事件的原始 base64 Payload，限前 5,000 事件內，供瀏覽器端 Codec Server 解密）                                                              | `entityRef`                                                                                                      | `WorkflowEventPayloadsResponse`      |
| `GET /:wf/result`                                  | read                                                                                                                                                    | `entityRef`                                                                                                      | `WorkflowResultResponse`             |
| `POST /:wf/query`                                  | read 加 `temporal.workflow.query`；有稽核                                                                                                               | `WorkflowMessageRequest`                                                                                         | `WorkflowMessageResponse`            |
| `GET /:wf/llm-calls/:eventId`                      | read。**實驗性**（`temporal-backend-module-llm`）                                                                                                       | `entityRef`、`index`                                                                                             | `WorkflowLlmCallResponse`            |

`POST /workflow-types/overview` 的 `refresh: true` 會重新讀取數字，不用後端保留 60 秒的那份。重新讀取仍要排隊等總覽的速率限制。`TemporalWorkflow` 實體上的統計卡片使用這條路由，所以數字和 Temporal 頁的 Workflows 分頁一致。

read 照[流程在哪個實體上檢查權限](#流程在哪個實體上檢查權限)決定。

失敗一律是完整的 `WorkflowFailure`，含 `source`、`stackTrace`、`nonRetryable` 和 `cause` 原因鏈。這套結構用在 `WorkflowDetail.failure`、pending activity 的 `lastFailure`（`GET /:wf`）與 `GET /:wf/result`。流程圖節點、各次嘗試的 `failure`（`GET /:wf/graph`），以及模型呼叫紀錄（`GET /:wf/llm-calls/:eventId`）也使用它。流程圖和 `GET /:wf/progress` 的 `current` 文字只用最外層的訊息。`WorkflowLlmSummary.error` 是模型呼叫的錯誤類型，紀錄沒有類型時是 `error`。清單不含失敗。變更流程的路由在流程拒絕 update 時，回應裡帶拒絕的訊息和它的原因（`400`），和 update 成功時的結果一樣。訊息是 SDK 記錄的那一則。有些 SDK 會把原因串進這則訊息。

`waitingFor` 和 `current` 是英文文字。`waitingForMessage`、`currentMessages` 和 `currentMore` 用代碼和參數表示同樣的內容，讓呼叫端翻譯。沒有代碼的文字不會帶這些欄位。若呼叫端不認得代碼，就顯示英文文字。

`WorkflowGraphResponse` 和 `WorkflowProgressResponse` 的 `totalSteps` 是目前已讀到的事件裡出現過的步驟數。對執行中的流程而言這不是總數，因為後面還會跑幾步要等跑到才知道。`truncated` 為 true 時，表示事件超過後端讀取上限，數字只反映前段讀到的事件。讀取上限為 `GET /:wf/graph` 5,000 個事件、`GET /:wf/progress` 1,000 個事件。`GET /:wf/llm-calls/:eventId` 使用相同的 5,000 個事件上限。若請求的 `eventId` 在截斷點之後，會回 `404` 並在訊息說明事件紀錄已截斷。這兩個端點都不快取事件紀錄，每次請求都重新讀一次。要限制負載，只對 Temporal 外掛設限流（`backend.rateLimit.global: false`，加上 `backend.rateLimit.plugin.temporal` 的 `window` 和 `incomingRequestLimit`，範例見 [README](../../README.md)）。不要設 `backend.rateLimit: true`：那會限制整個後端，預設每個 IP 每分鐘只能 5 個請求。限制是計算同一個 IP 在時間窗內的請求數，套用在外掛的所有路由，不是限制同時執行的讀取數。

workflow ID 的 run 清單包含已接續（continue-as-new）的 run。順序由 Temporal visibility store 決定，外掛不指定排序。SQL visibility 不接受 `ORDER BY`，會先列執行中的 run，再列已結束的，最後結束的在前。超過 namespace 保留期限的 run 不會列出。帶 `entityRef` 時，實體流程的子流程不會列出，雖然用這個實體打得開它們的 run。workflow ID 含引號、反斜線或控制字元時無法列出（`400`）：請用 run ID 打開那次執行。

操作在 `temporal.control.enabled` 不是 false 時提供。設為 false 時路由不存在，回沒有錯誤內容的 `404`。每個操作都會記稽核（[事件 ID](#外掛寫出的資料)）：

| 方法和路徑                                                                    | 權限                                                                                                                                                                                     | 請求                                            | 回應                                              |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------- |
| `POST /entities/:kind/:namespace/:name/workflows`                             | 實體上的 `temporal.workflow.start`（不檢查 read）；只能是它的 workflow type 和 task queue                                                                                                | `WorkflowStartRequest`                          | `201` `WorkflowStartResponse`                     |
| `POST /workflows`                                                             | `temporal.workflow.list` 和 `temporal.workflow.start`，都要無條件（不檢查 read）                                                                                                         | `WorkflowStartRequest`                          | `201` `WorkflowStartResponse`                     |
| `POST /:wf/signal`                                                            | read 加 `temporal.workflow.signal`；打開的 run 必須是執行中或暫停（暫停時 signal 會排隊）                                                                                                | `WorkflowMessageRequest`                        | `202` `{}`                                        |
| `POST /:wf/update`                                                            | read 加 `temporal.workflow.update`；對同一條執行鏈操作（送 `firstExecutionRunId`、不帶 `runId`）。暫停中的 run 回 409                                                                    | `WorkflowUpdateRequest`                         | `WorkflowMessageResponse`                         |
| `POST /:wf/cancel`                                                            | read 加 `temporal.workflow.cancel`；對同一條執行鏈操作（送 `firstExecutionRunId`、不帶 `runId`）。暫停中仍可送，unpause 後才生效                                                         |                                                 | `202` `{}`                                        |
| `POST /:wf/terminate`                                                         | read 加 `temporal.workflow.terminate`；對同一條執行鏈操作（送 `firstExecutionRunId`、不帶 `runId`）。暫停中仍可，會立刻結束                                                              | `{ reason? }`                                   | `{}`                                              |
| `POST /:wf/pause`                                                             | read 加 `temporal.workflow.pause`；只限執行中。需要 `temporal.control.pauseEnabled: true`，以及 Temporal Server 1.30+ 且開啟 `frontend.WorkflowPauseEnabled`（否則路由不存在，或回 501） | `WorkflowPauseRequest`（`{ reason? }`）         | `202` `{}`                                        |
| `POST /:wf/unpause`                                                           | read 加 `temporal.workflow.pause`；只限暫停中。條件與 pause 相同                                                                                                                         | `WorkflowPauseRequest`（`{ reason? }`）         | `202` `{}`                                        |
| `POST /:wf/rerun`                                                             | read 加 `temporal.workflow.rerun`；只限已結束（執行中或暫停回 409）                                                                                                                      | `{ workflowId? }`                               | `201` `WorkflowStartResponse`                     |
| `POST /:wf/actions/:actionId`                                                 | read，再來是操作的 `permission`，再來是它的 `filter`；不認得的 `actionId` 回 `404`，並記成失敗的 `workflow-action` 事件                                                                  | 任何 JSON                                       | `WorkflowMessageResponse`（`{ result }` 或 `{}`） |
| `POST /namespaces/:namespace/schedules/:scheduleId/(pause\|unpause\|trigger)` | `?entityRef=` 實體上的 `temporal.workflow.start`（排程必須啟動它的流程），否則要 `temporal.workflow.list` 和 `temporal.workflow.start`，都要無條件（不檢查 read）                        | `TemporalScheduleNoteRequest`（`trigger` 不收） | `202` `{}`                                        |

Zigflow 後端模組另外加上 `GET /entities/:kind/:namespace/:name/definition`（有 `spec.definition` 的 `TemporalWorkflow` 實體上的 `temporal.workflow.read`）。以上 27 條（讀取 15、操作 11、Zigflow 模組 1）是外掛自己的路由。pause 與 unpause 只在 `temporal.control.pauseEnabled` 為 true 時存在。外掛使用權限 registry（它的權限和 `temporal-workflow` resource type），因此後端也會掛上權限框架路由。它在 `/api/temporal` 底下提供 `GET /.well-known/backstage/permissions/metadata` 和 `POST /.well-known/backstage/permissions/apply-conditions`。呼叫它們的是權限後端，不是你的程式。外掛自己套用 `temporal-workflow` 的條件，所以不會為 `apply-conditions` 讀取流程：這個 resource type 的請求回 `501`。

`temporal-common` 的路徑工具（`buildWorkflowPath`、`buildWorkflowRunPath`、`buildEntityWorkflowsPath`、`buildWorkflowOperationPath`、`buildWorkflowActionPath`…）可以組出這些路徑，請用它們而不要手寫。從瀏覽器請改用 `temporalApiRef`。

### 一次自訂操作，從按鈕到 Temporal

![一次自訂操作的九個步驟。瀏覽器裡：（1）TemporalControlActionBlueprint 的按鈕，你給的參數有 label、confirm、body、permission（讓按鈕停用）和 filter（決定是否顯示）；（2）TemporalApi.runWorkflowAction()；（3）POST /api/temporal/namespaces/:namespace/workflows/:workflowId/runs/:runId/actions/:actionId。後端裡：（4）只有 temporal.control.enabled 為 true 時這條路由才存在，actionId 也必須已註冊，否則 404；（5）loadWorkflow() 檢查 namespace 和實體上的讀取權限；（6）authorizeOn() 檢查這個操作的權限，否則 403；（7）操作的 filter，否則 409；（8）稽核記錄 workflow-action；（9）action.handle() 拿到實體、流程、身分和 Temporal client 並呼叫 Temporal。回傳值以 { result } 送回，按鈕顯示結果。你的程式在第 1、7、9 步執行。](images/action-flow.excalidraw.svg)

內建的操作也是同樣的順序，只是權限不同、中間沒有你的程式。`update`、`cancel`、`terminate` 的權限和實體歸屬是對畫面上打開的那個 run 檢查的。實際執行時透過 `firstExecutionRunId`（不帶 `runId`）作用在同一條執行鏈上目前在跑的 run。這樣能確保不會誤傷後來重用同一個 workflow ID 的別條鏈。外掛假設同一條執行鏈上的所有 run 屬於同一個實體。一條鏈裡 workflow ID 不會變，且 `continueAsNew` 未指定 search attribute 時，Temporal 會保留前一個 run 的值。但流程程式在 Continue-As-New 時仍可換掉 workflow type、task queue 或 search attribute。依這些欄位決定實體歸屬或下權限條件的環境，接續後的 run 可能歸到另一個實體。設定政策時需自行留意。Query 在讀取路由下用同樣方式執行，所以操作關閉時 Query 仍然在。

## 權限

外掛註冊 10 個權限（`temporal-common` 的 `temporalPermissions`，其中會改動流程的七個是 `temporalControlPermissions`）。寫政策時用這些物件或名稱。每個權限的意思和政策範例在 [README](../reference/permissions.md#permissions)。

| 權限                          | 匯出名稱                              | Resource type       | 隨操作一起關閉          |
| ----------------------------- | ------------------------------------- | ------------------- | ----------------------- |
| `temporal.workflow.read`      | `temporalWorkflowReadPermission`      | `catalog-entity`    |                         |
| `temporal.workflow.list`      | `temporalWorkflowListPermission`      | `temporal-workflow` |                         |
| `temporal.workflow.query`     | `temporalWorkflowQueryPermission`     | `catalog-entity`    |                         |
| `temporal.workflow.start`     | `temporalWorkflowStartPermission`     | `catalog-entity`    | 是（含排程操作）        |
| `temporal.workflow.signal`    | `temporalWorkflowSignalPermission`    | `catalog-entity`    | 是                      |
| `temporal.workflow.pause`     | `temporalWorkflowPausePermission`     | `catalog-entity`    | 是，且要 `pauseEnabled` |
| `temporal.workflow.update`    | `temporalWorkflowUpdatePermission`    | `catalog-entity`    | 是                      |
| `temporal.workflow.cancel`    | `temporalWorkflowCancelPermission`    | `catalog-entity`    | 是                      |
| `temporal.workflow.terminate` | `temporalWorkflowTerminatePermission` | `catalog-entity`    | 是                      |
| `temporal.workflow.rerun`     | `temporalWorkflowRerunPermission`     | `catalog-entity`    | 是                      |

`catalog-entity` 權限用 catalog 的規則和條件（`@backstage/plugin-catalog-backend/alpha` 的 `catalogConditions`）。`temporal-workflow` resource type（`RESOURCE_TYPE_TEMPORAL_WORKFLOW`、`temporalWorkflowPermissionResourceRef`）有四條規則，條件是 `./alpha` 的 `temporalWorkflowConditions`，配 `createTemporalWorkflowConditionalDecision`：

| 規則                | 條件              | 參數            |
| ------------------- | ----------------- | --------------- |
| `HAS_WORKFLOW_TYPE` | `hasWorkflowType` | `workflowTypes` |
| `HAS_TASK_QUEUE`    | `hasTaskQueue`    | `taskQueues`    |
| `IN_NAMESPACE`      | `inNamespace`     | `namespaces`    |
| `IS_INITIATOR`      | `isInitiator`     | `claims`        |

外掛的模組可以用 `coreServices.permissionsRegistry.addPermissionRules` 和 `temporalWorkflowPermissionResourceRef` 加規則。規則的 `toQuery` 回傳 `TemporalWorkflowFilter`（visibility 查詢，或 `{ namespaces }`、`{ initiators }`）。**注意**：`toQuery` 回傳的字串會直接接進 Temporal visibility 查詢。請用 `./alpha` 匯出的 `inCondition` 和 `quote` 組字串，不要直接拼接未檢查的值。空字串、未閉合的引號、註解或括號不成對的字串都會被拒絕。自訂操作的權限是一個 `catalog-entity` 權限，通常就用上面其中一個。

在外掛的程式裡，單獨出現的 query 指 Temporal 的 Query（由 worker 執行 query handler 的那個操作）。搜尋或列出流程用的條件一律叫 visibility 查詢或 filter，例如 `TemporalWorkflowFilter`、`buildEntityVisibilityQuery`。兩個例外：網址的查詢參數（`req.query`、`queryString`）沿用框架用語，權限規則的 `toQuery` 則是 Backstage 權限框架規定的名字。

## 設定鍵

所有鍵都在 `temporal` 底下。schema 是五個套件的 `config.d.ts`：[`temporal-backend`](../../plugins/temporal-backend/config.d.ts)（下表核心設定，含 `templates.enabled`）、[`temporal`](../../plugins/temporal/config.d.ts)（瀏覽器看得到的鍵，含 `codec.*`）、[`temporal-backend-module-zigflow`](../../plugins/temporal-backend-module-zigflow/config.d.ts)（`definitions.*`）、[`temporal-backend-module-actions`](../../plugins/temporal-backend-module-actions/config.d.ts)（`actions.allowServiceWrites`）和 [`scaffolder-backend-module-temporal`](../../plugins/scaffolder-backend-module-temporal/config.d.ts)（`scaffolder.allowServiceWrites`）。預設值和意思見[設定參考](reference/configuration.md)。

| 鍵                                                                                                                              | 誰讀                                                                                                                                | 瀏覽器看得到 |
| ------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| `connection.address`                                                                                                            | 後端（`temporalServiceRef`）                                                                                                        |              |
| `connection.namespaces`                                                                                                         | 後端、前端（審核收件匣的 Namespace 選擇器）                                                                                         | 是           |
| `connection.tls`、`connection.auth.type`                                                                                        | 後端                                                                                                                                |              |
| `connection.auth.token`                                                                                                         | 後端；secret                                                                                                                        |              |
| `connection.defaultNamespace`                                                                                                   | 後端、前端、Scaffolder 後端模組                                                                                                     | 是           |
| `webUi.baseUrl`                                                                                                                 | 後端、前端                                                                                                                          | 是           |
| `searchAttributes.entityRef`、`searchAttributes.initiator`、`searchAttributes.approvers`                                        | 後端                                                                                                                                |              |
| `control.enabled`                                                                                                               | 後端（掛上操作路由）、前端（顯示按鈕）                                                                                              | 是           |
| `control.pauseEnabled`                                                                                                          | 後端（掛上 pause／unpause）、前端（顯示 Pause／Unpause）。預設 false。需要 Temporal Server 1.30+ 與 `frontend.WorkflowPauseEnabled` | 是           |
| `control.allowedSignals`、`control.allowedUpdates`                                                                              | 後端（拒絕）、前端（提供選項）                                                                                                      | 是           |
| `externalStorage.objectUrl`                                                                                                     | 前端                                                                                                                                | 是           |
| `codec.endpoint`、`codec.includeCredentials`                                                                                    | 前端（瀏覽器端 Codec Server 解密）                                                                                                  | 是           |
| `overview.maxVisibilityCallsPerSecond`                                                                                          | 後端（每個 process、每個 namespace 預設每秒 5 次）                                                                                  |              |
| `definitions.allow`、`definitions.maxBytes`、`definitions.readFileLocations`                                                    | Zigflow 後端模組                                                                                                                    |              |
| `definitions.cacheTtlSeconds`、`definitions.cacheMaxEntries`、`definitions.maxConcurrentReads`、`definitions.maxReadsPerMinute` | Zigflow 後端模組（每個 process：URL 讀取快取與上限）                                                                                |              |
| `actions.allowServiceWrites`                                                                                                    | Actions registry 後端模組                                                                                                           |              |
| `scaffolder.allowServiceWrites`                                                                                                 | Scaffolder 後端模組                                                                                                                 |              |
| `templates.enabled`                                                                                                             | 後端（catalog 模組：啟用混合式 `TemporalTemplate` 處理；預設 `false`）                                                              |              |
| `pagePath`                                                                                                                      | Scaffolder 和 actions registry 後端模組（`workflowUrl`）                                                                            |              |

Scaffolder 和 actions registry 後端模組另外讀 Backstage 本身的 `app.baseUrl`，用來產生 `workflowUrl` 輸出。

## Catalog：標註和 `TemporalWorkflow` kind

任何實體上的標註（常數在 `temporal-common`）：

| 標註                        | 常數                                | 值                        |
| --------------------------- | ----------------------------------- | ------------------------- |
| `temporal.io/namespace`     | `TEMPORAL_NAMESPACE_ANNOTATION`     | Namespace                 |
| `temporal.io/task-queue`    | `TEMPORAL_TASK_QUEUE_ANNOTATION`    | Task queue                |
| `temporal.io/workflow-type` | `TEMPORAL_WORKFLOW_TYPE_ANNOTATION` | Workflow type，以逗號分隔 |

Kind：`apiVersion: temporal.io/v1alpha1`、`kind: TemporalWorkflow`（`TemporalWorkflowEntityV1alpha1`）。catalog 模組用它的 JSON schema 驗證，一個實體對應一個 workflow type。

| `spec` 欄位    | 必填 | 意思                                                                                                                                                                                    |
| -------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `owner`        | 是   | 擁有者 reference（`ownedBy` / `ownerOf`）                                                                                                                                               |
| `workflowType` | 是   | Workflow type                                                                                                                                                                           |
| `taskQueue`    |      | 它的 task queue                                                                                                                                                                         |
| `namespace`    |      | 它的 namespace；預設是 `connection.defaultNamespace`                                                                                                                                    |
| `system`       |      | System reference（`partOf` / `hasPart`）                                                                                                                                                |
| `lifecycle`    |      | 和 component 一樣                                                                                                                                                                       |
| `dependsOn`    |      | Reference（`dependsOn` / `dependencyOf`）                                                                                                                                               |
| `exampleInput` |      | 「Start workflow」預先填入的參數                                                                                                                                                        |
| `messages`     |      | `signals`、`updates`、`queries`：`name`、`description`、`inputSchema`、`example`、`userField`                                                                                           |
| `approval`     |      | `searchAttribute`（預設 `ApprovalPending`）、`summaryQuery?`、`approvers?`、`approve`、`reject`（`{ kind, name, args? }`），供 `/temporal-approvals` 使用                               |
| `contract`     |      | `version`、`operations[]`（`{ name, description?, inputSchema, outputSchema }`，`name` 不可重複）：帶版本號的 JSON Schema draft-07 契約（可帶 `$schema`），供呼叫端與編排器在執行期驗證 |
| `definition`   |      | `format`（`serverless-workflow`）、`target`（Definition 分頁）                                                                                                                          |

其他實體用標準的 `spec.dependsOn` 連到流程實體（`temporalworkflow:default/order-workflow`）。`temporal.templates.enabled` 為 `true` 時，catalog 模組也會處理選用的 `apiVersion: temporal.io/v1alpha1`、`kind: TemporalTemplate` 實體（`TemporalTemplateEntityV1alpha1`）。它會產生面向使用者的 Scaffolder `Template` 與 `TemporalWorkflow` 實體，僅在已棄用的預設 `external-task` 模式才產生隱藏的 `internal-only` 執行 `Template`。選用 `spec.scaffolderExecution: in-process` 的範本不產生隱藏執行範本，改由 `@kwkevinchan/backstage-plugin-temporal-backend-module-scaffolder-worker` 直接執行 `scaffolder:` 區塊。這些對應關係（標註、`spec` 與 `spec.dependsOn`）由 catalog 實體的作者宣告。管理員應透過限制 catalog 的新增與編輯權限來控管邊界。細節和範例見[設定參考](../reference/configuration.md#workflow-entities)。設計的理由見[流程和 catalog 的對應](catalog-model.md)（含 `TemporalTemplate`）。

## 外掛寫出的資料

其他系統會讀這些，所以它們也是介面：

- **Search attribute。** 從 Backstage（頁面、API、Scaffolder）啟動或重跑的流程，會在設定對應鍵時寫入屬性。從實體啟動時，`temporal.searchAttributes.entityRef` 會寫入實體 reference。`temporal.searchAttributes.initiator` 則會寫入使用者。兩者都必須是 Temporal 裡註冊好的 `Keyword` 屬性。`temporal.searchAttributes.approvers` 須為 Temporal 註冊好的 `KeywordList` 屬性。設定此鍵且啟動請求帶了 `approvers` 時，後端會在啟動時寫入預期審核對象。該值回傳在 `WorkflowSummary.approvers`，僅用於收件匣篩選與顯示，權限一律由 Backstage Permission Policy 決定。重跑保留原本那次執行的屬性（Temporal 自己設定、名稱以 `Temporal` 開頭的除外），並設定 initiator。

  外掛對**每個**流程都會讀這些屬性，不管是誰寫的。實體 reference 會把流程加進那個實體的列表，並決定權限在哪個實體上檢查。initiator 是 `IS_INITIATOR` 規則比對的對象，`approvers` 用於篩選 `/temporal-approvals`。這些屬性的可信度等同於能在對應 Temporal namespace 啟動流程或寫入 search attribute 的呼叫端。請限制 namespace 的寫入權限，或在外部寫入者不應影響歸屬與 `IS_INITIATOR` 時不要設定對應鍵。

- **Identity。** 操作以 `backstage:<使用者實體 reference>`（或 `backstage:<服務 subject>`）作為 Temporal identity，會顯示在歷史裡。
- **稽核事件**（auditor 服務，外掛 `temporal`）：事件包含 `workflow-start`、`workflow-signal`、`workflow-update`、`workflow-query`、`workflow-cancel`、`workflow-terminate`、`workflow-pause`、`workflow-unpause`、`workflow-rerun`、`workflow-action`、`schedule-pause`、`schedule-unpause`、`schedule-trigger`。metadata 裡有 namespace、流程和實體。`workflow-update`、`workflow-cancel`、`workflow-terminate` 還會附上打開的 `runId`、`firstRunId` 和 `scope: 'chain'`（伺服器未回傳鏈 ID 時為 `scope: 'run'` 且不含 `firstRunId`）。severity 是 `medium`，只有 `workflow-terminate` 是 `high`，因為終止無法復原。事件在檢查權限和請求之前就建立。打到 Temporal 外掛路由的被拒或不合法嘗試也會記成失敗。失敗事件會附上請求的目標（namespace、流程、run、`entityRef`）。未抵達這些路由即被擋下的請求，不會記在 `temporal` 外掛的稽核事件中。這類前置攔截包含 Actions 或 Scaffolder 模組層的 `allowServiceWrites: false` 拒絕、token 委派失敗，或未掛載的控制／暫停路由。網址上的值格式不合或過長時，初始稽核內容會寫成固定佔位值 `'<invalid>'`，不記錄原值。

  Backstage 預設的對應是 `low` 送到 `debug`，`medium`、`high`、`critical` 送到 `info`。後端預設只輸出 `info` 以上，所以 `low` 的事件不會出現在 log 裡。若要看到 `low` 的事件，可以把 `backend.auditor.severityLogLevelMappings.low` 設成 `info`。這是全域設定，會連 catalog 的讀取事件一起打開。或者只用 logger override 提高這個外掛的稽核事件：

  ```yaml
  backend:
    logger:
      overrides:
        - matchers:
            plugin: temporal
            isAuditEvent: true
          level: debug
  ```

- **Log**（logger 服務，外掛 `temporal`）。`temporal-backend`、`temporal-node` 與 `temporal-backend-module-zigflow` 的後端日誌使用固定字串訊息，變動值放在結構化欄位裡。即使流程 ID 是自由文字，仍可用欄位篩選 log（`logger.child({ ... }).warn('固定訊息')`）。`scaffolder-backend-module-temporal` 寫入 `ctx.logger` 的任務進度日誌則採動態插值字串。後端套件輸出的結構化欄位包含：`namespace`、`workflowId`、`runId`、`firstRunId`、`entityRef`、`temporalCall`（對 Temporal 的呼叫類別，例如 `describeWorkflowExecution`、`schedule.list`）。也包含 `grpcCode`、`grpcStatus`、`durationMs`、`timeoutMs`、`permission`、`updateId`、`messageName`（signal、update 或 query 的名稱）。還包含 `errorName`、`errorMessage`、`actionId`、`total`、`queried`、`entities`、`queueTimeouts`、`maxEdges`、`field`、`method`、`path`、`address`、`tls`、`authType`、`host` 與 `targetType`。欄位名稱避開 Backstage 的 logger 已經在用的（`plugin`、`service`、`type`、`status`、`level`、`message`、`stack`）。

  每個對 Temporal 的呼叫都會以 `debug` 記下類別、namespace 和耗時。呼叫失敗時會帶 gRPC 狀態。伺服端或後端自己的憑證出問題時記 `warn`，包含 `UNAVAILABLE`、`RESOURCE_EXHAUSTED`、`PERMISSION_DENIED`、`UNAUTHENTICATED`、`INTERNAL`、`UNKNOWN`、`UNIMPLEMENTED`，以及 query 以外的呼叫超過期限。請求本身造成的失敗記 `debug`，包含 `NOT_FOUND`、`INVALID_ARGUMENT`、`ALREADY_EXISTS`、`FAILED_PRECONDITION`、不存在的排程或 namespace，以及沒有 worker 回答的 query。其他的 `warn` 涵蓋外掛套不上的權限條件（政策問題，呼叫者只看到被拒絕）與 spec 不合法的 `TemporalWorkflow` 實體。也涵蓋開不起來的連線、輪詢結束時還沒完成的 update，以及失敗的定義檔。

  **不會**進 log 的：payload、signal／update／query 的參數和結果、token、請求和回應的 body。欄位只放 ID、名稱、狀態碼和耗時。

外掛會在詳情頁顯示流程的 memo。外掛另外會讀 Temporal External Storage 的 reference（SDK 的 S3 driver 用它自己的格式寫的），用來顯示存放的 Payload 在哪裡。外掛不讀存放的資料本身。設定 `externalStorage.objectUrl` 時，請將 `{bucket}` 放在路徑或固定受信任網域的子網域底下。不要把 `{bucket}` 當成整個 host（`https://{bucket}/…`），以免歷史紀錄裡的 bucket 值把連結導向任意 HTTPS 主機。若 `{bucket}` 出現在主機且其後固定網域不足兩段，前端會在瀏覽器 console 記一次警告且不產生連結。在多租戶共用的網域（`*.s3.amazonaws.com`、`*.blob.core.windows.net`、`storage.googleapis.com`）上，任何租戶的 bucket 都在同一個網域。請把自己的 bucket 名稱直接寫進範本，不要用 `{bucket}`。bucket 或 key 會形成 `.` 或 `..` 路徑段時，不產生連結。詳情頁只把形式和後端寫出的 reference 完全相同的 memo 項目顯示成外部儲存的 Payload。

## Scaffolder

`@kwkevinchan/backstage-plugin-scaffolder-backend-module-temporal` 加上四個範本 action。它們以執行範本的使用者身分呼叫外掛的 HTTP API（可以在外掛以外的另一個後端執行）：

| Action                     | 輸入                                                                                                                                                | 輸出                                              |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `temporal:workflow:start`  | `entityRef`，或 `workflowType` 和 `taskQueue`；`namespace`、`workflowId`、`args`、`approvers`                                                       | `namespace`、`workflowId`、`runId`、`workflowUrl` |
| `temporal:workflow:wait`   | `workflowId`、`runId`、`namespace`、`entityRef`；`untilSearchAttribute`、`timeoutSeconds`、`intervalSeconds`、`failIfNotCompleted`、`includeResult` | `status`、`runId`、`result`、`searchAttributes`   |
| `temporal:workflow:signal` | `workflowId`、`runId`、`namespace`、`entityRef`；`name`、`args`                                                                                     | `runId`                                           |
| `temporal:workflow:update` | `workflowId`、`runId`、`namespace`、`entityRef`；`name`、`args`                                                                                     | `result`、`runId`                                 |

`start`、`signal` 和 `update` 需要操作路由。`wait` 只讀取（流程本身，以及結果要用的 `/result`）。`wait` 會把 `searchAttributes` 與（在 `includeResult: true` 時的）`result` 寫入 Scaffolder task 輸出。誰看得到這些輸出由 Scaffolder 的 task 權限決定，與 Temporal 的 `temporal.workflow.read` 權限無關。這個 `result` 是 `GET .../result` 的 payload 外殼（JSON 值在 `result.value`，例如 `${{ steps.wait.output.result.value }}`）。`temporal:workflow:update` 回傳的則是解開後的值。沒給 `runId` 時，`wait`、`signal` 和 `update` 從 workflow ID 的 run 清單查出最新的 run。剛啟動的流程可能還不在清單裡，接在 start 後面時請傳 `runId: ${{ steps.start.output.runId }}`。`wait` 遇到已接續的 run 會換到接續的 run。`signal` 會輸出實際送到的 run，當它查到的 run 在這期間被接續時，會改送到接續的 run 一次。`@kwkevinchan/backstage-plugin-scaffolder-module-temporal` 加上表單欄位 `TemporalWorkflowPicker`，值是 workflow ID。它的 `ui:options` 是 `TemporalWorkflowPickerUiOptions`（`entityRef`、`workflowType`、`namespace`、`status`、`searchAttribute`）。action 的 schema 會顯示在 Scaffolder 的 actions 頁面。另見[模組的 README](../../plugins/scaffolder-backend-module-temporal/README.md)（英文）。
`temporal:workflow:wait` 結束後，下一個步驟可以用官方的 `notification:send` 通知相關的人，並把 `link` 設成 `steps.start.output.workflowUrl`。這個做法的限制、較長簽核的替代作法，以及完整範本，見 [Notify when a decision is needed](../../plugins/scaffolder-backend-module-temporal/README.md#notify-when-a-decision-is-needed)（英文）和 [`examples/templates/release-with-notification.yaml`](../../examples/templates/release-with-notification.yaml)。

## Actions registry

`@kwkevinchan/backstage-plugin-temporal-backend-module-actions` 在 Backstage 的 actions registry 註冊五個 action：`temporal:list-workflows`、`temporal:get-workflow`、`temporal:start-workflow`、`temporal:signal-workflow`、`temporal:update-workflow`。AI 助理或 MCP client（經 `@backstage/plugin-mcp-actions-backend`）以呼叫方的身分呼叫它們。呼叫方是登入使用者時沿用使用者身分，以服務身分驗證時換為服務主體。它們走和頁面、Scaffolder action 同樣的 HTTP 路由，對使用者呼叫方的權限檢查和稽核紀錄都一樣。呼叫方是服務主體（例如 `backend.auth.externalAccess` 的靜態 token）時，`auth.getPluginRequestToken` 會換發 `plugin:temporal` 憑證送往外掛後端。後端收到的請求主體、稽核 `actorId` 與 `initiator` search attribute 均為 `plugin:temporal`（而非靜態 token 的主體）。權限政策不套用在服務身分上。帶 `permission` 或 `permissionAttribute` 限制的 `externalAccess` token 會在換發時因無法委派而遭拒絕，所有 action 皆失敗。只限 `plugin: temporal` 的 token 則可通過委派。此外，預設會以 `NotAllowedError` 拒絕服務主體呼叫會改動流程的三個寫入 action（`start-workflow`、`signal-workflow`、`update-workflow`）。讀取 action（`list-workflows`、`get-workflow`）照舊可用。只有明確設定 `temporal.actions.allowServiceWrites: true` 時才開放服務主體寫入。要逐人檢查權限並記錄實際使用者，MCP client 需使用該使用者的 token。`list-workflows` 與 `get-workflow` 回傳的流程類型、步驟名稱、失敗訊息與 search attribute 皆為不可信資料。這些欄位由 worker 或啟動流程者寫入，不應視為對代理程式的指示。這兩個 action 為 `readOnly`。執行中的流程在等發起人重新登入（`ReauthPending` 為 true）時，會多回傳 `reauthRequired`。執行中的流程在等核准（`ApprovalPending` 為 true）時，`get-workflow` 會多回傳 `inputRequired` 與 `awaited`；`temporal.actions.resultSummary.workflowTypes` 列出的流程類型在執行完成後，還會回傳有長度上限的文字 `summary` 和 `artifacts`，完整結果一律不回傳。另外三個則標記為 `destructive`，client 應先向使用者確認再執行。不需寫入時，也可用 `backend.actions.filter.exclude` 排除 `attributes: { destructive: true }`。取消、終止、重跑不是 action。action、屬性和 MCP 設定見[模組 README](../../plugins/temporal-backend-module-actions/README.md)。

## Zigflow

`temporal-backend-module-zigflow` 提供 `TemporalWorkflow` 實體的定義檔（路由見上，設定鍵 `definitions.*`）。`temporal-module-zigflow` 把它顯示在 **Definition** 分頁。舊系統是 `EntityTemporalDefinitionContent`（掛在流程實體頁的 `/definition`），新系統是 `entity-content:temporal/definition`。在有設定 Backstage integration 的主機上，`temporal.definitions.allow` 必須指定 `paths`（未設時啟動會記警告）。否則實體作者能讀取該 integration 憑證可存取的任何儲存庫。這條路由只讀 `.yaml` 和 `.yml` 檔，且只在檔案為有效定義時回傳文字。解析有錯時，回應不含檔案內容。`file:` 目標必須是實體檔所在資料夾內的一般檔案（解析 symlink 之後也一樣）。成功讀取的 URL 會在記憶體快取 `temporal.definitions.cacheTtlSeconds` 秒（預設 30，單一 process，不跨實例共享，失敗不快取）。同時讀取數和每分鐘讀取數也有上限（`maxConcurrentReads`、`maxReadsPerMinute`）。HTTP redirect 則依 Backstage 的 `UrlReader` 規則處理，而不會重新檢查 `temporal.definitions.allow`。這條路由的回應（`WorkflowDefinitionResponse`）不匯出：兩個模組一起發佈，路由只給這個分頁用。

## 實驗性：模型呼叫和 Event Groups

> **實驗性。minor 版本可能改動，不要依賴。**

- 模型呼叫和 tool call：由選用的 `temporal-backend-module-llm` 與 `temporal-module-llm` 模組提供。路由 `GET /:wf/llm-calls/:eventId`（由 `temporal-backend-module-llm` 提供）、`temporal-module-llm` 的 `LlmCallClient` 與 `temporalLlmStepExtension`、`temporal-common/alpha` 裡 `llm.ts` 的名稱，以及 `WorkflowGraphNode.extensions` 與 `WorkflowEventGroup.extensions` 底下的 `llm` 欄位。
- Event Groups：一律開啟，從事件紀錄讀出來。`temporal-common/alpha` 裡 `eventGroups.ts` 的名稱、`WorkflowGraphNode` 的 `groups` 欄位，以及 `WorkflowGraphResponse` 的 `eventGroups`、`eventGroupsTruncated` 欄位（[README](../reference/screens-and-features.md#event-groups)）。需要 Temporal server 1.32 以上和會寫 Event Groups 的 SDK（TypeScript SDK 1.23 以上）。版本不夠時這些欄位不會出現。Event Groups 在 Temporal 是實驗性功能，形狀跟著它變。

## 範例

每個範例都在這個版本庫上編譯過。開發用的 app（`packages/app`、`packages/app-next`、`packages/backend`）用的是同樣的寫法。匯入一律寫完整套件名。

### 安裝

後端，`packages/backend/src/index.ts`：

```ts
backend.add(import('@kwkevinchan/backstage-plugin-temporal-backend'));
// 選用：Definition 分頁和範本 action。
backend.add(
  import('@kwkevinchan/backstage-plugin-temporal-backend-module-zigflow'),
);
backend.add(
  import('@kwkevinchan/backstage-plugin-scaffolder-backend-module-temporal'),
);
```

App，新前端系統：

```ts
import temporalPlugin from '@kwkevinchan/backstage-plugin-temporal/alpha';
import temporalZigflowModule from '@kwkevinchan/backstage-plugin-temporal-module-zigflow/alpha';

export default createApp({
  features: [temporalPlugin, temporalZigflowModule /* ... */],
});
```

舊前端系統的接法見 [Frontend wiring (legacy frontend system)](../reference/configuration.md#frontend-wiring-legacy-frontend-system)（英文），catalog 規則見 [Workflow entities](../reference/configuration.md#workflow-entities)（英文）。

### 加一個自訂操作

後端模組加上操作：

```ts
import { createBackendModule } from '@backstage/backend-plugin-api';
import { temporalControlExtensionPoint } from '@kwkevinchan/backstage-plugin-temporal-node/alpha';
import { temporalWorkflowUpdatePermission } from '@kwkevinchan/backstage-plugin-temporal-common';

export const temporalModuleEscalate = createBackendModule({
  pluginId: 'temporal',
  moduleId: 'escalate',
  register(reg) {
    reg.registerInit({
      deps: { temporal: temporalControlExtensionPoint },
      async init({ temporal }) {
        temporal.addControlAction({
          id: 'escalate',
          permission: temporalWorkflowUpdatePermission,
          filter: workflow => workflow.status === 'Running',
          async handle(ref, _body, { client }) {
            const handle = client.workflow.getHandle(ref.workflowId, ref.runId);
            const result = await handle.executeUpdate('setPriority', {
              args: ['high'],
            });
            return result as { priority: string };
          },
        });
      },
    });
  },
});
```

App 把它顯示成按鈕，新系統：

```ts
import { createFrontendModule } from '@backstage/frontend-plugin-api';
import { TemporalControlActionBlueprint } from '@kwkevinchan/backstage-plugin-temporal/alpha';
import { temporalWorkflowUpdatePermission } from '@kwkevinchan/backstage-plugin-temporal-common';

const escalateButton = TemporalControlActionBlueprint.make({
  name: 'escalate',
  params: {
    actionId: 'escalate',
    label: 'Escalate',
    confirm: 'Raise the priority to high?',
    permission: temporalWorkflowUpdatePermission,
    filter: workflow => workflow.status === 'Running',
  },
});

export const temporalExtensionsModule = createFrontendModule({
  pluginId: 'temporal',
  extensions: [escalateButton],
});
```

舊系統放在 `EntityTemporalContent` 和 `TemporalPage` 的 `workflowActions`：

```tsx
<EntityTemporalContent
  workflowActions={[
    createTemporalControlActionDef({
      actionId: 'escalate',
      label: 'Escalate',
      filter: workflow => workflow.status === 'Running',
    }),
  ]}
/>
```

開發用的後端有更完整的版本（`packages/backend/src/escalateAction.ts`）。

### 在詳細頁加一個分頁

```tsx
import { createFrontendModule } from '@backstage/frontend-plugin-api';
import { Text } from '@backstage/ui';
import { TemporalWorkflowSectionBlueprint } from '@kwkevinchan/backstage-plugin-temporal-react/alpha';
import type { TemporalWorkflowExtensionProps } from '@kwkevinchan/backstage-plugin-temporal-react';

export function OwnerSection(props: TemporalWorkflowExtensionProps) {
  const owner = props.entity?.spec?.owner;
  return <Text>Owner: {typeof owner === 'string' ? owner : 'unknown'}</Text>;
}

const ownerSection = TemporalWorkflowSectionBlueprint.make({
  name: 'owner',
  params: {
    title: 'Owner',
    loader: async () => OwnerSection,
  },
});

export const temporalTabsModule = createFrontendModule({
  pluginId: 'temporal',
  extensions: [ownerSection],
});
```

舊系統：把 `workflowSections={[{ id: 'owner', title: 'Owner', component: OwnerSection }]}` 傳給 `EntityTemporalContent` 和 `TemporalPage`。分頁裡較深層的元件，把 props 往下傳給它。這個分頁讀的是實體的 owner，所以在沒有實體的 Temporal 頁會顯示 "unknown"。

### 覆寫一個擴充

```ts
import temporalPlugin from '@kwkevinchan/backstage-plugin-temporal/alpha';

export default createApp({
  features: [
    temporalPlugin.withOverrides({
      extensions: [
        temporalPlugin
          .getExtension('page:temporal')
          .override({ params: { path: '/pipelines', title: 'Pipelines' } }),
      ],
    }),
  ],
});
```

Scaffolder action 和 actions registry 模組輸出的 `workflowUrl` 預設指向 `/temporal`。頁面掛在別的路徑時，設定 `temporal.pagePath`（例如 `/pipelines`），兩個模組就會用這個路徑組連結。

`api:temporal` 的參數要用 callback 給。換成你自己的 `TemporalApi` 時寫 `params: defineParams => defineParams({ api: temporalApiRef, deps: {}, factory: () => myClient })`。像頁面那樣直接傳物件，app 會在啟動時失敗。

### 自己提供 `temporalServiceRef`

例如使用用戶端憑證的連線。繼承 `DefaultTemporalService`，其他部分它照預設 factory 的方式從設定讀（`readTemporalServiceOptions`）。覆寫 `getConnection` 和 `close`：它的 `getClient` 是在 `this.getConnection()` 上建立 client，所以外掛的期限照樣有效。把 factory 和外掛一起加到後端（`backend.add(mtlsTemporalServiceFactory)`）：

```ts
import { readFileSync } from 'node:fs';
import {
  coreServices,
  createServiceFactory,
  LoggerService,
} from '@backstage/backend-plugin-api';
import { Connection } from '@temporalio/client';
import {
  DefaultTemporalService,
  readTemporalServiceOptions,
  TemporalServiceOptions,
  temporalServiceRef,
} from '@kwkevinchan/backstage-plugin-temporal-node';

/** The built-in service, with a client certificate on its connection. */
class MtlsTemporalService extends DefaultTemporalService {
  readonly #address: string;
  #connection?: Promise<Connection>;

  constructor(options: TemporalServiceOptions, logger?: LoggerService) {
    super(options, logger);
    this.#address = options.address;
  }

  getConnection(): Promise<Connection> {
    this.#connection ??= Connection.connect({
      address: this.#address,
      tls: {
        clientCertPair: {
          crt: readFileSync('/etc/temporal/tls.crt'),
          key: readFileSync('/etc/temporal/tls.key'),
        },
      },
    }).catch(error => {
      // Connect again on the next call instead of keeping the failure.
      this.#connection = undefined;
      throw error;
    });
    return this.#connection;
  }

  async close(): Promise<void> {
    const connection = this.#connection;
    this.#connection = undefined;
    // Drops the clients made on the connection.
    await super.close();
    if (connection) await (await connection).close();
  }
}

export const mtlsTemporalServiceFactory = createServiceFactory({
  service: temporalServiceRef,
  deps: {
    config: coreServices.rootConfig,
    logger: coreServices.rootLogger,
    lifecycle: coreServices.rootLifecycle,
  },
  factory({ config, logger, lifecycle }) {
    const temporal = new MtlsTemporalService(
      readTemporalServiceOptions(config),
      logger,
    );
    lifecycle.addShutdownHook(() => temporal.close());
    return temporal;
  },
});
```

不用這個類別、自己實作 `TemporalService` 時，要守 [`temporalServiceRef`](#temporalserviceref) 的規則：`getClient({ namespace })` 的 client 要建立在 `getConnection({ namespace })` 上。

如果只是要在你自己的外掛裡用這條連線，依賴 `temporalServiceRef` 就好（[README](public-interfaces.md)）。

### 從其他後端呼叫 HTTP API

以某個請求的使用者身分（`credentials` 來自 `httpAuth.credentials(req)`），讓外掛的權限檢查和稽核照常生效，和 Scaffolder 模組的做法一樣：

```ts
import {
  AuthService,
  BackstageCredentials,
  DiscoveryService,
} from '@backstage/backend-plugin-api';
import { parseEntityRef } from '@backstage/catalog-model';
import { ResponseError } from '@backstage/errors';
import {
  buildEntityWorkflowsPath,
  WorkflowListResponse,
} from '@kwkevinchan/backstage-plugin-temporal-common';

export async function listRunningWorkflows(
  services: { discovery: DiscoveryService; auth: AuthService },
  entityRef: string,
  credentials: BackstageCredentials,
): Promise<WorkflowListResponse> {
  const baseUrl = await services.discovery.getBaseUrl('temporal');
  const { token } = await services.auth.getPluginRequestToken({
    onBehalfOf: credentials,
    targetPluginId: 'temporal',
  });
  const path = buildEntityWorkflowsPath(parseEntityRef(entityRef));
  const response = await fetch(`${baseUrl}${path}?status=Running`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw await ResponseError.fromResponse(response);
  return (await response.json()) as WorkflowListResponse;
}
```

不要為了繞過拒絕而改用 `auth.getOwnServiceCredentials()`：service principal 的每個權限都會直接允許，不會問權限政策（見 [HTTP API](#http-api)）。從前端外掛請改用 `useApi(temporalApiRef)`（`listEntityWorkflows(entityRef, { status: 'Running' })`）。

## 不公開的部分

常被問到的，以及該用什麼代替：

| 你在找                                                              | 為什麼不匯出                                         | 改用                                                                        |
| ------------------------------------------------------------------- | ---------------------------------------------------- | --------------------------------------------------------------------------- |
| `TemporalWorkflow` kind 的 JSON schema                              | 匯出它，`spec` 每加一個欄位就是 API 的變動           | catalog 模組會驗證 kind；`temporal-common` 的 `isValidNamespaceName` 等檢查 |
| 流程的 resource reference，讓其他外掛做授權                         | 外掛自己套用 `temporal-workflow` 的條件              | 以使用者身分呼叫 HTTP API（[範例](#從其他後端呼叫-http-api)）               |
| `DefaultTemporalAccessService`                                      | 檢查只透過 interface 這一個約定提供                  | `temporalAccessServiceRef`，或為它提供自己的 factory                        |
| 各個 router、`WorkflowQueries`、`WorkflowCommands`、repository      | 內部分層，由 `plugin.ts` 接起來                      | HTTP API、擴充點                                                            |
| `temporalWorkflowExtensionsApiRef`、`TemporalWorkflowExtensionsApi` | 在 `temporal-react/alpha`，只供前端外掛本體使用      | blueprint；要拿掉所有擴充就停用 `api:temporal/workflow-extensions`          |
| 外掛的擴充本身（`temporalPage`…）                                   | 匯出擴充會把它們的參數固定下來                       | `getExtension(id)` 和 `withOverrides()`（[ID](#extension-id)）              |
| Zigflow 的型別（`WorkflowDefinitionResponse`…）和名稱的 pattern     | 在 `temporal-common/alpha`，只供本外掛自己的套件使用 | Definition 分頁；`temporal-common` 的 `isValidNamespaceName` 等公開檢查     |
| 在你的外掛用 `./ui` 的元件                                          | 是為 Zigflow 模組做的，`@alpha`                      | `@backstage/ui`                                                             |

## 讓這篇保持正確

每個發佈套件的每個入口都有一份 API report：`report.api.md` 和 `report-<入口>.api.md`，放在套件的 `package.json` 旁邊。這些檔案由 [API Extractor](https://api-extractor.com/) 透過 `@backstage/repo-tools` 產生，做法和 Backstage 版本庫相同。CI（Verify job 裡型別檢查之後的 **API reports** 步驟）會在 report 和匯出對不上時失敗。改了匯出之後：

```sh
yarn build:api-reports   # 型別檢查，再寫出 report
```

把改過的 report 和程式一起提交。公開介面有變動時，pull request 裡就會出現 report 的 diff。HTTP API 另有自己的合約：[OpenAPI 規格](../../plugins/temporal-backend/src/schema/openapi.yaml)，改路由時一起改它。路由的測試、對帳測試和 `yarn lint:openapi` 會檢查它。如果變動新增、移除或改名了這篇列出的名稱，在同一個 pull request 更新這篇。

有些 report 帶著 API Extractor 寫進去的警告（`// Warning: ...`），`temporal-common` 和 `temporal` 允許這些警告（`--allow-warnings`）。新增的警告仍然會出現在 report 的 diff 裡。這些警告全都是一個入口的型別引用了同一套件另一個入口的型別，這個版本庫不會重複匯出。例如 `WorkflowGraphResponse` 引用了 `temporal-common/alpha` 的 `@alpha` 型別。步驟圖型別上的實驗性欄位（`WorkflowGraphNode.extensions`、`.groups`、`WorkflowEventGroup.extensions`，以及 `WorkflowGraphResponse.eventGroups`、`.eventGroupsTruncated`）標成 `@alpha`：它們可能在 minor 版本改變。

回到[文件索引](README.md)。
