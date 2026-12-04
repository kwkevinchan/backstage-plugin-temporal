# 程式導讀 8：Catalog 對應

[English](../../code-tour/08-catalog.md) | 繁體中文

- **涵蓋路徑**：
  - `plugins/temporal-backend/src/catalog/`
  - `plugins/temporal-common/src/workflowEntity.ts`
  - `plugins/temporal-common/src/temporalTemplate.ts`
  - `plugins/temporal-common/src/annotations.ts`
  - `plugins/temporal-backend/src/access/DefaultTemporalAccessService.ts`
  - `plugins/temporal-backend/src/services/EntityWorkflowSources.ts`
  - `plugins/temporal-backend/src/services/visibilityQuery.ts`
  - `plugins/temporal-backend/src/services/WorkflowQueries.ts`
  - `plugins/temporal-backend/src/access/WorkflowTypeEntities.ts`
  - `plugins/temporal-backend/src/services/CatalogWorkflowQueries.ts`
- **對照 commit**：`df66215`
- **讀法等級**：`structure`（讀結構）

## 問題

流程怎麼算到 catalog 的實體名下？

## 結論

流程執行存在 Temporal 裡，不進 Backstage catalog；外掛透過標註、`TemporalWorkflow` 規格、`dependsOn` 關係與選用 Search Attribute 把流程對到實體。匯入 catalog 時，`TemporalWorkflowEntityProcessor` 驗證規格（包含選用的 `spec.approval`）並建立標準擁有與相依關係；在 `temporal.templates.enabled` 為 `true` 時，`TemporalTemplateEntityProcessor` 還會將 `TemporalTemplate` 轉置為 Scaffolder `Template`、`TemporalWorkflow` 與隱藏的內部執行範本。開啟實體時，`DefaultTemporalAccessService` 只展開一層、最多 20 個同 Namespace 且已授權的相關 `TemporalWorkflow` 實體。`EntityWorkflowSources` 把來源編成清單用的 visibility 查詢與單筆歸屬檢查（子流程最多追 3 層父流程）。三個不同欄位嚴格區分授權依據（`matchedEntityRef`）、相關實體操作預檢（`workflowEntityRef`）與純顯示連結（`workflowTypeEntityRef`）。

## 敘述

一個服務 `Component` 宣告了 `spec.dependsOn: [temporalworkflow:default/order]`。工程師打開該服務的 Temporal 分頁時，後端先檢查服務與各相關 `TemporalWorkflow` 實體的讀取權限。接著將服務標註、相關實體的 `spec.workflowType`／`spec.taskQueue` 與選用 `entityRef` Search Attribute 組成 visibility 查詢。點開單筆流程時，後端會驗證歸屬，必要時往上追最多 3 層父流程。同時記下比對到的實體，讓後續操作在兩邊都過權限檢查。

## 流程圖

![Temporal 流程與 Backstage catalog 實體的對應流程](../images/code-tour-08-catalog.excalidraw.svg)

## 逐步解釋

1. **在 catalog 匯入時驗證 `TemporalWorkflow`（與選用的 `TemporalTemplate`）實體。**
   - **做什麼**：`catalogModuleTemporalWorkflowKind` 註冊 `TemporalWorkflowEntityProcessor`，以 `temporalWorkflowEntityV1alpha1Schema` 驗證 `temporal.io/v1alpha1` 實體（含 `spec.approval`），並發出雙向 `ownedBy`、`partOf` 與 `dependsOn` 關係。也一律註冊 `TemporalTemplateEntityProcessor`；`temporal.templates.enabled` 不是 `true` 時，它會拒絕 `TemporalTemplate` 實體，啟用時則透過 `transpileTemporalTemplate` 驗證並發出轉置後的 catalog 實體。
   - **為什麼**：不合法的規格在匯入階段即攔截，並融入 Backstage 原生關聯圖與 Scaffolder。
   - **在哪裡**：
     - `plugins/temporal-backend/src/catalog/module.ts#catalogModuleTemporalWorkflowKind`
     - `plugins/temporal-backend/src/catalog/TemporalWorkflowEntityProcessor.ts#TemporalWorkflowEntityProcessor`
     - `plugins/temporal-backend/src/catalog/temporalWorkflowEntitySchema.ts#temporalWorkflowEntityV1alpha1Schema`
     - `plugins/temporal-backend/src/catalog/TemporalTemplateEntityProcessor.ts#TemporalTemplateEntityProcessor`
     - `plugins/temporal-common/src/temporalTemplate.ts#transpileTemporalTemplate`
2. **授權主實體並單層展開 `dependsOn`。**
   - **做什麼**：`DefaultTemporalAccessService.loadEntity` 先查主實體權限，並用 `getDependsOnTemporalWorkflowRefs` 取出 `TemporalWorkflow` 參照。清單截斷至 `MAX_RELATED_WORKFLOW_ENTITIES`（20），批次授權並靜默排除無權限實體。
   - **為什麼**：限制 catalog 與 Visibility 查詢擴散量，也不洩漏無權讀取的實體流程。
   - **在哪裡**：
     - `plugins/temporal-backend/src/access/DefaultTemporalAccessService.ts#MAX_RELATED_WORKFLOW_ENTITIES`
     - `plugins/temporal-common/src/annotations.ts#getDependsOnTemporalWorkflowRefs`
3. **彙整同 Namespace 的流程來源。**
   - **做什麼**：`EntityWorkflowSources.filterOf` 讀取直接標註（`parseTemporalAnnotations`）或 `TemporalWorkflow` 規格（`getTemporalWorkflowSource`）。會跳過跨 Namespace 或規格無效的相關實體，並加入已設定的 `entityRef` Search Attribute。
   - **為什麼**：Temporal Visibility 每次只查單一 Namespace，不能混入其他 Namespace 的來源。
   - **在哪裡**：
     - `plugins/temporal-backend/src/services/EntityWorkflowSources.ts#EntityWorkflowSources`
     - `plugins/temporal-common/src/annotations.ts#parseTemporalAnnotations`
     - `plugins/temporal-common/src/workflowEntity.ts#getTemporalWorkflowSource`
4. **組出實體的 visibility 查詢。**
   - **做什麼**：`buildEntityVisibilityQuery` 以 `OR` 串起主實體的 `(TaskQueue AND WorkflowType)`、每個相關 `TemporalWorkflow` 條件與 `entityRef` 屬性條件，再補上狀態與搜尋篩選。
   - **為什麼**：用單一分頁 Visibility 查詢一次列出服務與其相依流程的執行紀錄。
   - **在哪裡**：`plugins/temporal-backend/src/services/visibilityQuery.ts#buildEntityVisibilityQuery`
5. **驗證單筆歸屬並向上追溯父流程。**
   - **做什麼**：`WorkflowQueries.assertBelongs` 確認 `workflow.namespace === context.namespace`，再依序呼叫 `matchedWorkflowEntity`。優先序為：（1）`entityRef` 屬性吻合主實體、（2）主實體標註吻合、（3）相關 `TemporalWorkflow` 吻合。未吻合時最多沿 `parent` 追 `MAX_PARENT_DEPTH`（3）層，否則回 `404`。
   - **為什麼**：讓開發者開啟自家服務啟動的子流程，不必開放全 Namespace 清單權限。
   - **在哪裡**：
     - `plugins/temporal-backend/src/services/WorkflowQueries.ts#MAX_PARENT_DEPTH`
     - `plugins/temporal-backend/src/services/WorkflowQueries.ts#assertBelongs`
     - `plugins/temporal-backend/src/services/visibilityQuery.ts#matchedWorkflowEntity`
6. **區分 `matchedEntityRef`、`workflowEntityRef` 與 `workflowTypeEntityRef`。**
   - **做什麼**：`matchedEntityRef` 驅動後端雙重實體授權，`workflowEntityRef` 帶在 API 回應供前端預檢相關實體權限。`WorkflowTypeEntities.link` 產生純顯示用 `workflowTypeEntityRef`（精確 `taskQueue` 勝過萬用，平手回傳 `undefined`）。
   - **為什麼**：避免純顯示連結意外擴大授權範圍，或在多個實體撞名時亂挑一個。
   - **在哪裡**：
     - `plugins/temporal-backend/src/access/WorkflowTypeEntities.ts#WorkflowTypeEntities`
     - `plugins/temporal-backend/src/services/CatalogWorkflowQueries.ts#CatalogWorkflowQueries`
7. **合併實體 `spec.messages` 與 Worker 訊息定義。**
   - **做什麼**：`CatalogWorkflowQueries.messageDefinitions` 將 `TemporalWorkflow` 實體的 `spec.messages`（說明、JSON Schema、範例）疊加到 Worker 回報的定義上。若檢視不同類型的子流程，則不套用父流程實體的 `spec.messages`。
   - **為什麼**：提供正確的 Signal／Update／Query 對話框提示，不把父流程參數格式誤套到子流程。
   - **在哪裡**：`plugins/temporal-backend/src/services/CatalogWorkflowQueries.ts#CatalogWorkflowQueries`

## 規則表

| 規則                                                                                                     | 守住它的測試                                                                                                                                                                                                           |
| -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TemporalWorkflow` JSON Schema 驗證（含 `spec.approval`）、雙向關係與 `TemporalTemplate` 轉置成立        | `plugins/temporal-backend/src/catalog/TemporalWorkflowEntityProcessor.test.ts`、`plugins/temporal-backend/src/catalog/TemporalTemplateEntityProcessor.test.ts`、`plugins/temporal-common/src/temporalTemplate.test.ts` |
| 標註與規格解析、`getTemporalWorkflowSource` 與 `isTemporalAvailable` 行為一致                            | `plugins/temporal-common/src/common.test.ts`、`plugins/temporal-common/src/workflowSource.test.ts`                                                                                                                     |
| `dependsOn` 展開上限 20 個（`MAX_RELATED_WORKFLOW_ENTITIES`）、僅展開一層、排除無權限與跨 Namespace 實體 | `plugins/temporal-backend/src/plugin.test.ts`、`plugins/temporal-backend/src/access/temporalAccessService.test.ts`                                                                                                     |
| visibility 查詢跳脫、`matchesSource`、`matchedWorkflowEntity` 優先序與排程歸屬成立                       | `plugins/temporal-backend/src/services/visibilityQuery.test.ts`                                                                                                                                                        |
| 子流程追溯止於 `MAX_PARENT_DEPTH`（3）或缺少 `parent.runId`                                              | `plugins/temporal-backend/src/plugin.test.ts`                                                                                                                                                                          |
| `matchedEntityRef !== context.entityRef` 時操作觸發雙重實體授權                                          | `plugins/temporal-backend/src/conditionalPermissions.test.ts`、`plugins/temporal-backend/src/controls.test.ts`                                                                                                         |
| `workflowTypeEntityRef` 精確 `taskQueue` 優先、平手省略、絕不參與授權；子流程不繼承父 `spec.messages`    | `plugins/temporal-backend/src/plugin.test.ts`、`plugins/temporal-backend/src/services/CatalogWorkflowQueries.test.ts`                                                                                                  |

## 延伸

- [名詞表](../glossary.md)
- [程式導讀 2：讀取請求](02-read-request.md)
- [程式導讀 5：安全邊界](05-security.md)
- [流程和 catalog 的對應](../catalog-model.md)
