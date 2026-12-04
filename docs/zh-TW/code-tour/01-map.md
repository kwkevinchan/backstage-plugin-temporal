# 程式導讀 1：套件地圖

[English](../../code-tour/01-map.md) | 繁體中文

- **涵蓋路徑**：
  - `yarn.config.cjs`
  - `.dependency-cruiser.cjs`
  - `plugins/*/src/index.ts`
  - `plugins/*/src/alpha.ts`
  - `plugins/temporal-backend/src/plugin.ts`
  - `packages/backend/src/index.ts`
  - `packages/app-next/src/App.tsx`
- **對照 commit**：`df66215`
- **讀法等級**：`structure`（讀結構）

## 問題

13 個套件各從哪個檔案開始，誰可以匯入誰？

## 結論

版本庫發佈 13 個套件，分成共用／介面套件、核心外掛、選用模組三層。三個共用／介面套件（`temporal-common`、`temporal-node`、`temporal-react`）集中放置共用型別、service ref 與擴充 blueprint。核心後端與前端外掛各自接線，只依賴共用／介面套件。選用模組也只依賴共用／介面套件，不直接依賴 `temporal-backend`。兩項自動檢查（`yarn constraints` 與 `yarn lint:deps`）在每個 PR 守住這些相依方向。

## 敘述

平台工程師在 Backstage 後端加上一行 `backend.add()` 載入 Temporal 後端外掛。Backstage 拿到的預設匯出不是單一外掛，而是一個 feature loader。這個 loader 一次註冊四樣東西：`TemporalWorkflow`（與選用的 `TemporalTemplate`）catalog 模組、共用的授權服務 factory、history steps 服務 factory，以及 Temporal 後端外掛本體。這兩個服務 factory 只依賴 Backstage 核心服務與 `temporalServiceRef`，所以其他模組可以在核心外掛啟動前先載入。核心外掛啟動時建立 repository 與 service，註冊權限並依設定決定是否掛載控制路由。最後在自己的路由尾端掛上統一錯誤處理器。

## 流程圖

![套件分層與後端啟動流程](../images/code-tour-01-map.excalidraw.svg)

## 逐步解釋

1. **在 Backstage 後端加入套件。**
   - **做什麼**：後端呼叫 `backend.add()` 載入 `@kwkevinchan/backstage-plugin-temporal-backend`。
   - **為什麼**：一行就能同時裝好外掛、catalog kind，以及共用的授權與 history steps 服務。
   - **在哪裡**：`packages/backend/src/index.ts`
2. **透過 feature loader 載入四個元件。**
   - **做什麼**：預設匯出的 feature loader 回傳 `[temporalPlugin, temporalAccessServiceFactory, temporalHistoryStepsServiceFactory, catalogModuleTemporalWorkflowKind]`。
   - **為什麼**：安裝者不必分別匯入四個後端元件。
   - **在哪裡**：`plugins/temporal-backend/src/index.ts#temporalPlugin`
3. **註冊 `TemporalWorkflow`（與選用的 `TemporalTemplate`）catalog kind。**
   - **做什麼**：catalog 模組將 `TemporalWorkflowEntityProcessor` 掛進 Backstage catalog 處理擴充點，並一律掛上 `TemporalTemplateEntityProcessor`；`temporal.templates.enabled` 不是 `true` 時，它會拒絕 `TemporalTemplate` 實體。
   - **為什麼**：匯入實體時以 JSON Schema 驗證 `TemporalWorkflow` 欄位，並可選將 `TemporalTemplate` 轉置為 Scaffolder 範本與 `TemporalWorkflow` 定義。
   - **在哪裡**：
     - `plugins/temporal-backend/src/catalog/module.ts#catalogModuleTemporalWorkflowKind`
     - `plugins/temporal-backend/src/catalog/TemporalTemplateEntityProcessor.ts#TemporalTemplateEntityProcessor`
4. **提供共用的授權與 history steps 服務。**
   - **做什麼**：`temporalAccessServiceFactory` 為 `temporalAccessServiceRef` 建立 `DefaultTemporalAccessService`。`temporalHistoryStepsServiceFactory` 提供 `temporalHistoryStepsServiceRef`，以外掛的事件上限與解碼器讀取一個 Run 的歷史並回傳解析好的步驟。
   - **為什麼**：Zigflow 與 LLM 模組可透過 `temporal-node/alpha` 做授權、讀取解析後的步驟，不必匯入 `temporal-backend`。
   - **在哪裡**：
     - `plugins/temporal-backend/src/access/temporalAccessServiceFactory.ts#temporalAccessServiceFactory`
     - `plugins/temporal-node/src/alpha.ts#temporalAccessServiceRef`
     - `plugins/temporal-backend/src/temporalHistoryStepsServiceFactory.ts#temporalHistoryStepsServiceFactory`
     - `plugins/temporal-node/src/alpha.ts#temporalHistoryStepsServiceRef`
5. **註冊控制操作與流程圖擴充點。**
   - **做什麼**：`temporalPlugin` 在 `register()` 階段註冊 `temporalControlExtensionPoint` 與 `temporalGraphExtensionPoint`，並驗證自訂操作與 graph enricher 的 ID。
   - **為什麼**：外部模組可在路由掛載前註冊自訂操作與 graph enricher（例如 LLM 模組的）。
   - **在哪裡**：
     - `plugins/temporal-backend/src/plugin.ts#temporalPlugin`
     - `plugins/temporal-node/src/alpha.ts#temporalControlExtensionPoint`
     - `plugins/temporal-node/src/alpha.ts#temporalGraphExtensionPoint`
6. **建立各層物件並掛載路由。**
   - **做什麼**：`temporalPlugin` 初始化指標、註冊 `temporalPermissions`、建立 repository 與 service、掛載 `createRouter`，並在未關閉時掛載 `createControlRouter`。
   - **為什麼**：全部接線集中在單一 composition root，不引入額外 DI 容器。
   - **在哪裡**：
     - `plugins/temporal-backend/src/plugin.ts#temporalPlugin`
     - `plugins/temporal-backend/src/routes/router.ts#createRouter`
     - `plugins/temporal-backend/src/routes/controlRoutes.ts#createControlRouter`
7. **在路由尾端掛上非預期錯誤處理器。**
   - **做什麼**：外掛在自己的 Express router 最後掛上 `unexpectedErrorHandler`。
   - **為什麼**：未捕捉 5xx 錯誤轉固定訊息（保留狀態碼或預設 500），不影響其他模組路由。
   - **在哪裡**：`plugins/temporal-backend/src/routes/unexpectedErrors.ts#unexpectedErrorHandler`

### 13 個套件的進入點

| 套件                                 | 角色                                           | 進入點                                                                                                                                                                    |
| ------------------------------------ | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `temporal-common`                    | 共用型別、權限、路徑、範本轉置器               | `plugins/temporal-common/src/index.ts`、`plugins/temporal-common/src/alpha.ts`                                                                                            |
| `temporal-node`                      | 共用 Temporal 連線、HTTP client、alpha 合約    | `plugins/temporal-node/src/index.ts#temporalServiceRef`、`plugins/temporal-node/src/alpha.ts#temporalAccessServiceRef`                                                    |
| `temporal-react`                     | 前端 API ref、Codec ref 與新前端系統 blueprint | `plugins/temporal-react/src/index.ts#temporalApiRef`、`plugins/temporal-react/src/alpha.ts#TemporalWorkflowActionBlueprint`                                               |
| `temporal-backend`                   | 核心後端外掛與 catalog kind                    | `plugins/temporal-backend/src/index.ts#temporalPlugin`、`plugins/temporal-backend/src/alpha.ts#temporalWorkflowPermissionRules`                                           |
| `temporal`                           | 核心前端外掛與共用 UI 子入口                   | `plugins/temporal/src/index.ts#temporalPlugin`、`plugins/temporal/src/alpha.tsx#TemporalControlActionBlueprint`、`plugins/temporal/src/ui.ts#GraphCanvas`                 |
| `temporal-module-approvals`          | 獨立 `/temporal-approvals` 簽核清單與首頁卡片  | `plugins/temporal-module-approvals/src/index.ts#TemporalApprovalsPage`、`plugins/temporal-module-approvals/src/alpha.tsx#temporalApprovalsPage`                           |
| `temporal-backend-module-zigflow`    | YAML 定義檔後端模組                            | `plugins/temporal-backend-module-zigflow/src/module.ts#temporalModuleZigflow`                                                                                             |
| `temporal-backend-module-actions`    | Backstage actions registry 模組                | `plugins/temporal-backend-module-actions/src/module.ts#temporalActionsModule`                                                                                             |
| `temporal-backend-module-llm`        | LLM graph enricher 與模型呼叫路由模組          | `plugins/temporal-backend-module-llm/src/module.ts#temporalModuleLlm`                                                                                                     |
| `scaffolder-backend-module-temporal` | Scaffolder 後端動作（4 個 action）             | `plugins/scaffolder-backend-module-temporal/src/module.ts#scaffolderTemporalModule`                                                                                       |
| `temporal-module-zigflow`            | YAML 定義檔前端分頁                            | `plugins/temporal-module-zigflow/src/plugin.ts#EntityTemporalDefinitionContent`、`plugins/temporal-module-zigflow/src/alpha.tsx#temporalDefinitionContent`                |
| `temporal-module-llm`                | LLM 步驟畫面（流程圖、面板、時間軸）           | `plugins/temporal-module-llm/src/index.ts#temporalLlmStepExtension`、`plugins/temporal-module-llm/src/alpha.tsx#temporalLlmStepExtensionBlueprint`                        |
| `scaffolder-module-temporal`         | Scaffolder 流程選擇器欄位與任務自動跳轉        | `plugins/scaffolder-module-temporal/src/index.ts#TemporalWorkflowPickerFieldExtension`、`plugins/scaffolder-module-temporal/src/alpha.ts#temporalWorkflowPickerFormField` |

## 規則表

| 規則                                                                                                             | 守住它的測試                                                                                                                                                                                                                                                                                              |
| ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 套件相依遵循三層方向；後端模組不得依賴 `temporal-backend`；發佈套件只能依賴 `@temporalio/client`                 | `yarn.config.cjs#constraints`（`yarn constraints`）                                                                                                                                                                                                                                                       |
| 套件內部分層規則：`services/` 不得匯入 Express 或執行期 `repositories/`；純前端邏輯檔不得匯入 React 或 `@xyflow` | `.dependency-cruiser.cjs`（`yarn lint:deps`）                                                                                                                                                                                                                                                             |
| 跨外掛匯入必須透過共用／介面套件                                                                                 | `yarn lint:all`（`@backstage/no-mixed-plugin-imports`）                                                                                                                                                                                                                                                   |
| `temporal-backend/alpha` 匯出規則與 factory 時，不載入 `plugin.ts` 或路由                                        | `plugins/temporal-backend/src/entryPoints.test.ts`                                                                                                                                                                                                                                                        |
| `temporal-node` 與 `temporal-react` 匯出固定名稱的 service ref 與 data ref ID                                    | `plugins/temporal-node/src/entryPoints.test.ts`、`plugins/temporal-react/src/entryPoints.test.ts`                                                                                                                                                                                                         |
| feature loader 掛載讀取與控制路由、註冊 `TemporalWorkflow`，並支援覆寫 `temporalAccessServiceRef`                | `plugins/temporal-backend/src/featureLoader.test.ts`                                                                                                                                                                                                                                                      |
| 舊前端與新前端系統進入點匯出預期擴充                                                                             | `plugins/temporal/src/publicApi.test.tsx`、`plugins/temporal/src/alpha.test.tsx`、`plugins/temporal-module-approvals/src/alpha.test.tsx`、`plugins/temporal-module-zigflow/src/alpha.test.tsx`、`plugins/temporal-module-llm/src/alpha.test.tsx`、`plugins/scaffolder-module-temporal/src/alpha.test.tsx` |

## 延伸

- [名詞表](../glossary.md)
- [程式導讀 2：讀取請求](02-read-request.md)
- [程式導讀 9：選用模組](09-modules.md)
- [程式導讀 10：測試與 CI](10-tests-and-ci.md)
