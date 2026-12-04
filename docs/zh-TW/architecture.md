# 架構

[English](../architecture.md) | 繁體中文

名詞寫法統一以[名詞表](glossary.md)為準。

這篇回答：外掛由哪些套件組成？每一層負責什麼？可以從哪裡擴充？為什麼這樣設計？在你選擇要裝的套件、寫後端模組或權限政策、或要參與開發之前，先讀這篇。安裝和設定請看 [README](../../README.md)（英文）。貢獻流程請看 [CONTRIBUTING.md](../../CONTRIBUTING.md)（英文）。

- [套件](#套件)
- [各層](#各層)
- [擴充點](#擴充點)
- [設計決定](#設計決定)

## 套件

![十三個套件：Backstage app 裡是 temporal-react（前端函式庫）、temporal 和它的四個模組；中間是 temporal-common（共用函式庫）；Backstage 後端裡是 temporal-node（後端函式庫）、temporal-backend 和它的四個模組。後端模組依賴 temporal-node 與 temporal-common；scaffolder-module-temporal 依賴 temporal-react 與 temporal-common；temporal-module-approvals、temporal-module-zigflow 與 temporal-module-llm 依賴 temporal、temporal-react 與 temporal-common。前端透過 HTTP 呼叫後端。](images/package-map.excalidraw.svg)

所有套件名稱都有 `@kwkevinchan/backstage-plugin-` 前綴。青綠色是核心與函式庫套件，紫色是選用模組。每個套件的角色表在 [README](../../README.md#packages)，裡面也有[該裝哪些](../../README.md#packages)。

- **共用套件**（`temporal-common`）：主要入口（`.`）提供權限、HTTP API 型別與路徑、annotation 常數、`TemporalWorkflow` 實體工具與 `TemporalTemplate` 轉置器。`./alpha` 提供實驗性型別和本外掛各套件內部共用的輔助函式。前後端與模組都直接依賴它。
- **Node 函式庫**（`temporal-node`）：主要入口（`.`）提供共用的 Temporal client 服務（`temporalServiceRef`）與 `TemporalPluginClient`。`./alpha` 提供存取服務 ref、步驟紀錄讀取服務 ref、控制與步驟圖擴充點、權限 resource ref 與 visibility 查詢工具。後端模組只依賴 `temporal-node` 和 `temporal-common`，不依賴 `temporal-backend`。
- **Web 函式庫**（`temporal-react`）：`temporalApiRef`、`TemporalApi`、`temporalCodecApiRef`、`TemporalCodecApi`、舊前端系統的擴充定義與 props 型別（`.`），以及五個流程、排程與步驟 blueprint（`./alpha`）。其他前端外掛與模組可直接 import `temporal-react`，不會觸發 `@backstage/no-mixed-plugin-imports`。
- **核心，後端**（`temporal-backend`）：提供 `/api/temporal`，讀取和操作流程、檢查存取權限、把 `TemporalWorkflow` 與 `TemporalTemplate` kind 加進 catalog，並匯出權限規則與條件（`./alpha`）。一行 `backend.add()` 就全部裝好。
- **核心，前端**（`temporal`）：實體分頁、詳細頁、Temporal 頁、瀏覽器端 Codec Server 解密和各操作的按鈕，兩套前端系統都支援。它需要後端。
- **Approvals**（`temporal-module-approvals`）：獨立的 `/temporal-approvals` 待簽核清單、簽核抽屜與首頁待簽核卡片（供宣告 `spec.approval` 的流程使用），不需額外後端模組。
- **LLM**（`temporal-module-llm`、`temporal-backend-module-llm`）：官方 Temporal AI 整合的模型與工具呼叫擴充、`GET .../llm-calls/:eventId` 路由，以及步驟圖、時間軸與 LLM 面板（實驗性）。各自需要它那一邊的核心。
- **Zigflow**（`temporal-module-zigflow`、`temporal-backend-module-zigflow`）：Definition 分頁。各自需要它那一邊的核心。
- **Actions registry**（`temporal-backend-module-actions`）：五個 action，讓 AI 助理和 MCP client 以使用者身分呼叫。
- **Scaffolder**（`scaffolder-backend-module-temporal`、`scaffolder-module-temporal`）：範本 action、選擇流程的表單欄位與任務完成後自動跳轉。
- **只供開發**（不發佈）：`packages/app`、`packages/app-next`、`packages/backend`、`packages/example-worker`。

哪些組合能用：

| 你裝了                                                | 得到什麼                                                                                                                                                                                                                 |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 只有 `temporal-backend`                               | API（讀取、Query，以及各項操作（`temporal.control.enabled` 設為 false 時沒有））、`TemporalWorkflow` kind（開啟 `temporal.templates.enabled` 時含 `TemporalTemplate`），以及給你自己的後端程式用的共用 client 和擴充點。 |
| `temporal-backend`，但後端沒有 catalog 外掛           | 同上，但沒有 kind：後端略過 catalog 模組。                                                                                                                                                                               |
| `temporal` 加 `temporal-backend`                      | 兩套前端系統裡外掛的每個核心頁（設定 `temporal.codec.endpoint` 時含瀏覽器端 Codec Server 解密）；沒有 `/temporal-approvals` 頁、沒有 Definition 分頁、沒有 LLM 面板，也沒有 Scaffolder 欄位。                            |
| `temporal`，但連不到 `temporal-backend`               | 頁面會載入，並顯示指名 `@kwkevinchan/backstage-plugin-temporal-backend` 的錯誤（後端整個連不到時，顯示請求本身的錯誤）；功能都不能用。                                                                                   |
| Approvals 前端模組（`temporal-module-approvals`）     | 獨立的 `/temporal-approvals` 待簽核清單、簽核抽屜與首頁待簽核卡片；直接搭配 `temporal-backend`，不需額外後端模組。                                                                                                       |
| LLM 前端模組加 LLM 後端模組                           | 步驟圖裡的模型與工具呼叫節點、時間軸標記與 LLM 面板（實驗性）。沒有後端模組時，步驟維持一般步驟。                                                                                                                        |
| Zigflow 前端模組，但沒有 Zigflow 後端模組             | Definition 分頁說明後端沒有提供流程定義。                                                                                                                                                                                |
| Zigflow 後端模組，但同一個後端沒有 `temporal-backend` | 後端略過這個模組；路由不存在。                                                                                                                                                                                           |
| Scaffolder 後端模組                                   | 四個 action，以使用者的身分呼叫連得到的 `temporal-backend`（可以在另一個後端）。那邊關掉操作時，`start`、`signal` 和 `update` 會失敗並說明原因。                                                                         |

### 為什麼是兩個核心套件

後端是核心：沒有前端時，Backstage 的後端程式仍然可以透過它呼叫 Temporal。前端一定搭配後端，不會單獨安裝。`TemporalWorkflow` kind 是後端需要的（後端要讀這些實體來決定哪些流程屬於它們），所以跟著後端。操作是同一個功能的兩半，路由和按鈕，所以兩半各自放在那一邊的核心，由同一個設定鍵（`temporal.control.enabled`）控制。目標是最少設定就能上手：後端一個套件、一行 `backend.add()`，app 一個套件。

代價：

- **操作預設開著。** 外掛一裝好就能改動流程。誰能做由權限政策決定，或用設定鍵整個關掉（見 [Security](../reference/security.md)）。

## 各層

`temporal-backend` 裡的一個請求依序經過四個資料夾（[圖一](how-it-works.md#圖一一個請求經過各層)）。表格和各個類別在 [CONTRIBUTING.md](../../CONTRIBUTING.md#backend-layout) 有說明。簡單說：

| 層              | 職責                                                                                                                                                                                                                                                   | 用 clean architecture 的詞 |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------- |
| `routes/`       | 解析並驗證請求，檢查權限（以及要啟動的流程是否屬於該實體），記錄操作的稽核，呼叫 services。                                                                                                                                                            | Controllers                |
| `access/`       | `DefaultTemporalAccessService`：權限檢查和 catalog 查詢。                                                                                                                                                                                              | Authorization              |
| `services/`     | 查詢類別（`EntityWorkflowSources`、`WorkflowHistoryReader`、`WorkflowListQueries`、`WorkflowQueries`、`CatalogWorkflowQueries`）、`WorkflowCommands`（操作）、`ScheduleOwnership`（呼叫者可以操作哪些排程），以及把 Temporal 資料轉成 API 型別的轉換。 | Use cases                  |
| `repositories/` | `TemporalReadRepository`（讀取的呼叫）、`TemporalWriteRepository`（操作）、`TemporalScheduleRepository`（排程）、`callTemporal`（每個呼叫的期限和錯誤轉換），以及 Temporal 錯誤的轉換。                                                                | Gateways                   |

Model（API 型別）在 `temporal-common`，共用的 client 和擴充點在 `temporal-node`。這些類別都是一般的類別。`plugin.ts` 建立並接起它們，外掛內部沒有 repository interface，也沒有依賴注入容器。改動流程的路由是獨立的 router（`routes/controlRoutes.ts`），除非 `temporal.control.enabled` 是 false，否則由 `plugin.ts` 掛上。對 Temporal 的每個呼叫都由這三個 repository 之一發出，並經過 `callTemporal`（見[期限](#期限)）。services 拿到的是建立好的 repository。兩層都要用的東西（payload 格式、期限、固定的錯誤訊息）放在 `lib/`。實驗性的 LLM 紀錄解析與路由拆成獨立的後端模組 `temporal-backend-module-llm`，透過 `temporalGraphExtensionPoint` 與 `temporalHistoryStepsServiceRef` 接入。

### 期限

Temporal 的 client 不會替呼叫設期限：伺服器不回應時，呼叫會一直等下去。後端的每個呼叫都有期限，由 `repositories/` 的 `callTemporal` 用 `connection.withDeadline` 設定。它涵蓋呼叫裡發出的每個 gRPC 請求，排程 client 的也算在內。期限是常數，不是設定項：

| 呼叫                                                                                      | 期限       |
| ----------------------------------------------------------------------------------------- | ---------- |
| 單筆讀取：流程的 describe、一頁 history、排程的 describe                                  | 10 秒      |
| 清單和計數（`listWorkflowExecutions`、`countWorkflowExecutions`、排程清單連同它的每一頁） | 15 秒      |
| 操作：signal、cancel、terminate、start、rerun，排程的 pause、unpause、trigger             | 10 秒      |
| 使用者發的 query                                                                          | 35 秒      |
| 讀取流程 metadata 的 query                                                                | 5 秒       |
| update：送出，以及之後最多五次查詢結果的輪詢                                              | 每次 30 秒 |

沒有 Worker 回應的 query，Temporal 伺服器在 30 秒後結束。update 的送出和每次輪詢，伺服器最多 20 秒就回，還沒完成時回 update 目前的階段。query 和 update 的期限稍長一點，讓伺服器自己的回應先到。慢但在輪詢內完成的 update 會成功。

超過期限的呼叫回 `503`（「Temporal did not answer in time」，query、update 和操作是「No worker answered in time」）。被 Temporal 限流的呼叫（`RESOURCE_EXHAUSTED`）和開不了的連線（「Temporal is not reachable」，和伺服器無法使用時一樣）也回 `503`。其中限流對象是後端自己的連線，不是這位使用者。期限不跟著 HTTP 請求：瀏覽器放棄的請求，仍會等它的呼叫結束。

授權服務位在 routes 和 services 之間，但它也會用到查詢 service（要讀過流程才能決定誰能看）。在查詢 service 之中，`EntityWorkflowSources` 供 `WorkflowHistoryReader`、`WorkflowQueries` 和 `WorkflowListQueries` 使用。`WorkflowHistoryReader` 供 `WorkflowQueries` 和 `WorkflowListQueries` 使用，並透過 `temporalHistoryStepsServiceRef` 開放給 `temporal-backend-module-llm` 這類模組。`CatalogWorkflowQueries` 使用 `WorkflowQueries` 和 `WorkflowListQueries`。沒有任何一個依賴到用到它的類別。

前端方面，`TemporalClient`（預設的 `temporalApiRef`）透過後端讀取與操作。各操作的按鈕自己讀 `temporal.control.enabled`，是 false 時什麼都不顯示，兩套前端系統都一樣。畫面使用 `@backstage/ui`。

## 擴充點

不用改外掛就能擴充它。用法和範例在 [Extending](public-interfaces.md)。下表列出有哪些。

| 你想要                         | 使用                                                                                                                                               | 位置                                                   |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| 在詳細頁加按鈕                 | `TemporalWorkflowActionBlueprint`（新前端系統）或 `workflowActions`（舊系統）                                                                      | `temporal-react/alpha`、`temporal`                     |
| 在詳細頁加分頁                 | `TemporalWorkflowSectionBlueprint` 或 `workflowSections`                                                                                           | `temporal-react/alpha`、`temporal`                     |
| 在流程清單上方加控制項         | `TemporalWorkflowListActionBlueprint` 或 `workflowListActions`                                                                                     | `temporal-react/alpha`、`temporal`                     |
| 自訂步驟圖／時間軸／面板呈現   | `TemporalStepExtensionBlueprint` 或 `stepExtensions`                                                                                               | `temporal-react/alpha`、`temporal`                     |
| 從別的外掛呼叫這個外掛         | `temporalApiRef`                                                                                                                                   | `temporal-react`                                       |
| 從其他後端程式呼叫 Temporal    | `temporalServiceRef`（`getClient()`）                                                                                                              | `temporal-node`                                        |
| 加一個會改動流程的後端 action  | `temporalControlExtensionPoint.addControlAction()`；以 `POST …/actions/:actionId` 提供，走同樣的授權檢查、它自己的權限、選用的 `filter` 和稽核紀錄 | `temporal-node/alpha`                                  |
| 為步驟圖加上自訂資料           | `temporalGraphExtensionPoint.addGraphEnricher()`（搭配 `temporalHistoryStepsServiceRef` 讀取歷史步驟）                                             | `temporal-node/alpha`                                  |
| 把後端 action 顯示成按鈕       | `TemporalControlActionBlueprint` 或 `createTemporalControlActionDef()`                                                                             | `temporal`（`/alpha`）                                 |
| 在自己的路由重用外掛的存取檢查 | `temporalAccessServiceRef`（`loadWorkflow()`、`authorizeOn()`）                                                                                    | `temporal-node/alpha`                                  |
| 用別的方式決定存取             | 為 `temporalAccessServiceRef` 加自己的 factory；預設的 factory 就會被略過                                                                          | 後端                                                   |
| 為流程加權限規則               | 用 `temporalWorkflowPermissionResourceRef` 呼叫 `permissionsRegistry.addPermissionRules`                                                           | `temporal-node/alpha`                                  |
| 限制誰能做什麼                 | 用外掛的權限和條件寫 Backstage 權限政策                                                                                                            | [Permissions](../reference/permissions.md#permissions) |

自訂 action 拿到的 Temporal client 帶著後端的連線和憑證。它能碰到 Namespace 裡的每一個流程，以及這些憑證能到的其他 Namespace，但權限只檢查了這次請求的流程。會動到其他流程的 action 必須自己檢查那些流程的權限。詳見 [Extending](public-interfaces.md)。

## 設計決定

下面是程式碼所依賴的決定，以及理由。

- **操作放在核心裡，由一個設定鍵控制。** `temporal.control.enabled: false` 會拿掉改動流程的路由（回 404，不是 403）和按鈕。只想看流程的安裝可以確定後端沒有這種路由。自訂 action 的擴充點仍然註冊，所以加了 action 的模組照樣能啟動。
- **授權服務只有一份，共用。** 讀取路徑和操作路徑呼叫同一個 `loadWorkflow()`。模組透過 `temporalAccessServiceRef` 重用它，而不是重寫檢查，所以「誰能看這個流程」只有一個定義。這個 interface 是外掛裡唯一刻意設的契約（見 [CONTRIBUTING.md](../../CONTRIBUTING.md#backend-layout)）。
- **共用定義放在 `temporal-common`。** 前端和後端必須對型別、權限名稱和路徑有一致的看法。`plugins/temporal-common` 是唯一的來源，用一份 fixture 測試，前後端都直接匯入它。
- **外掛沒有資料庫。** Temporal 本來就是記錄系統。外掛每次都向它查詢，只保留小的記憶體快取（已結束 Run 的進度）。因此沒有需要搬移或維持一致的資料。
- **流程屬於哪個實體，靠比對而不是登記。** 實體的流程是：流程類型相同且在它的 Task Queue 上（標註或 `TemporalWorkflow` spec），或在 Search Attribute 裡帶著它的參照。catalog 裡不會為每次執行存任何東西。
- **一個 `TemporalWorkflow` 實體就是一個 Workflow Type，元件用 `dependsOn` 連過去。** `dependsOn` 的語意正好符合這個關係（「需要它才能運作」）。catalog 圖和 about 卡片本來就會顯示它，也不需為其他 kind 另外寫 processor（[README](../reference/configuration.md#workflow-entities)）。
- **流程是一種權限資源。** `temporal.workflow.list` 是 `temporal-workflow` 上的資源權限，規則（流程類型、Task Queue、Namespace、啟動者）由後端轉成清單用的 Temporal visibility 查詢。實體權限則留在 catalog 實體上，所以 catalog 的規則（例如 `isEntityOwner`）可以用。
- **外掛不讀 External Storage 裡的 Payload。** 要讀就得在外掛裡放 AWS 憑證和 SDK，還需要存取客戶資料 bucket 的讀取權限。但外掛只是用來看流程的。它只顯示 Payload 存在哪裡，並可選用連到你自己主控台的連結。誰能讀物件由那個主控台的權限決定（[Large payloads](../reference/configuration.md#large-payloads-external-storage)）。
- **一般的類別，不事先做抽象。** 沒有 repository interface，也沒有容器：各層就是資料夾，由 `plugin.ts` 把物件互相傳進去。
- **在 dagre 之上自寫幾何排版，而不是改用 ELK。** 平面步驟圖原本就在 `@xyflow/react` 中以 `@dagrejs/dagre`（MIT）同步計算排版。在 dagre 之上漸進加上 event group 外框、最小可讀縮放下的折行、迴圈／分組堆疊與正交邊分道。這種做法能維持同步排版，讓沒有外框的圖保留完全相同的座標（由 `layoutBaseline.ts` 驗證）。這也避免引入體積較大且採非同步／worker 模型的 `elkjs`。至於事前是否曾針對這些需求正式評測或原型驗證 ELK，版本庫中沒有相關紀錄，屬未確認事項。
- **在上限內維持同步排版（`CHAIN_LAYOUT_LIMIT`、`ARROW_LAYOUT_LIMIT` 與 `COMPOUND_LIMIT`）。** 以合成資料於 Chromium V8（與 Node 24）量測 1,000 步稀疏流程的純排版耗時。一般 1,000 步（1,776 條邊）為 `171.8 ms`（Node `286.4 ms`，`edgeKindTint` 掃描全部 1,776 條邊僅 `0.7 ms`）。1,000 步／100 個群組為 `80.1 ms`（Node `169.4 ms`），無群組 1,000 步長鏈為 `124.7 ms`（Node `208.0 ms`）。獨立生產組態 `WorkflowGraph` 首次繪製為 `326–840 ms`。因稀疏的 1,000 步排版遠低於 1 秒門檻，外掛維持同步排版，不搬至 Web Worker。原有的節點繪製（不開啟 `onlyRenderVisibleElements`）與既有查找實作也維持不動。密集平行圖會產生大量箭頭並拖慢 dagre 的交叉最小化。因此另設 `ARROW_LAYOUT_LIMIT`（`2400`），在進入 dagre 前攔截過密箭頭並引導改用 Steps 分頁。dagre 遞迴 DFS 在無群組長鏈會於 Node `1,755` 步（Chromium `1,772` 步）用完呼叫堆疊。外掛以 `COMPOUND_LIMIT`（`1000`）節制複合群組外框。另以 `CHAIN_LAYOUT_LIMIT`（`1200`）在進入 dagre 前攔截過深長鏈並引導改用 Steps 分頁。
- **SDK 的 major 就是外掛的 major。** 後端用 `@temporalio/client` 1.x，一次只接一個 minor（`~`）。它出新的 major，外掛的套件就出新的 major（[Compatibility](../../README.md#compatibility)）。
- **選用的套件不進不需要的 app。** Zigflow 分頁與官方 Temporal AI 整合的 LLM 畫面各自拆成獨立的前後端模組（`temporal-module-zigflow` / `temporal-backend-module-zigflow`、`temporal-module-llm` / `temporal-backend-module-llm`）。沒有用到的 app 就不必帶 YAML 編輯器或 LLM 介面。Event Groups 則由核心直接從事件紀錄讀取。
- **Worker 寫入的格式，兩邊都有測試。** 官方 Temporal AI 整合的 payload 和 Event Groups 以 history 錄在 `test-fixtures/llm-integrations` 與 `test-fixtures/event-groups`。後端用自己的程式碼讀回，前端畫面測試讀同一批 history 建出的 graph。
- **同步查詢 `llmCall` 耗時遠低於 200 ms 門檻。** 在 Node `v24.22.2` 以約 5,000 筆事件的合成 agent history 實測 `LlmWorkflowQueries.llmCall`（位於 `temporal-backend-module-llm`）。測試涵蓋 Vercel AI SDK `toolCallId`、OpenAI Agents SDK 推斷與密集推斷情境。每個情境對第一、中間與最後一個模型呼叫步驟做 3 次預熱與 15 次計時。各情境中位數皆落在 `28.21–41.02 ms`（單次最高 `52.76 ms`），遠低於 `200 ms` 單次請求門檻。因此維持既有搭配 `MAX_STEP_EVENTS`（`5000`）的實作，不額外複雜化。
- **大 Payload 建圖維持不截斷、同步解碼（尚無大小上限）。**
  Temporal 預設單一 payload 上限為 2 MB（512 KB 警告）。單次執行事件紀錄上限為 50 MB 或 51,200 筆事件（10 MB / 10,240 筆警告）。在 Node `v24.22.2` 直接對編譯後的 `plugins/temporal-backend/dist/services/graph.cjs.js` 執行程序內基準測試。測試使用 `plugins/temporal-backend/src/__testUtils__/syntheticHistory.ts` 的合成紀錄，做 3 次預熱與 10 次計時。無插樁量測 `buildWorkflowGraph` 與 `JSON.stringify`，另包裹 `convert.decodePayloads` 量測解碼佔比，期間 `toDisplayJson` 呼叫次數為 0。實測數字如下：

  | 情境                                                             | `buildWorkflowGraph` 中位 / 最高 | `decodePayloads` 中位 | 其他部分中位 | `JSON.stringify` 中位 / 最高 | 回應 JSON 大小               |
  | ---------------------------------------------------------------- | -------------------------------- | --------------------- | ------------ | ---------------------------- | ---------------------------- |
  | 24 步 × ~2 MB 結果，巢狀物件（149 事件，原始 payload 48.00 MB）  | `196.55 / 214.09 ms`             | `168.49 ms`           | `4.21 ms`    | `176.25 / 194.17 ms`         | `48.03 MB`（`48,030,510 B`） |
  | 24 步 × ~2 MB 結果，字串 blob（149 事件，原始 payload 48.00 MB） | `66.40 / 91.28 ms`               | `59.06 ms`            | `2.58 ms`    | `138.16 / 157.56 ms`         | `48.03 MB`（`48,031,390 B`） |
  | 4,985 事件，830 × 10 KiB 輸入與輸出，巢狀物件（原始 16.95 MB）   | `85.45 / 101.83 ms`              | `63.50 ms`            | `19.62 ms`   | `58.98 / 70.67 ms`           | `18.00 MB`（`17,997,747 B`） |
  | 4,985 事件，830 × 10 KiB 輸入與輸出，字串 blob（原始 17.00 MB）  | `32.98 / 59.36 ms`               | `15.64 ms`            | `16.26 ms`   | `39.78 / 51.24 ms`           | `18.04 MB`（`18,044,937 B`） |

  量測顯示 `buildWorkflowGraph` 耗時主要來自 `decodePayloads` 的 base64 解碼與 `JSON.parse`。逼近 50 MB 紀錄上限且含結構化大物件時，`buildWorkflowGraph` 與 `JSON.stringify` 合計達 ~373 ms。流程圖的回應一律帶著解碼後的 payload。重測用的大 payload 產生器（`largePayloadFewStepsHistory`、`largePayloadManyEventsHistory`）收錄於 `plugins/temporal-backend/src/__testUtils__/syntheticHistory.ts`。

回到[文件索引](README.md)。
