# 程式導讀 5：安全邊界

[English](../../code-tour/05-security.md) | 繁體中文

- **涵蓋路徑**：
  - `plugins/temporal-backend/src/access/`
  - `plugins/temporal-backend/src/routes/params.ts`
  - `plugins/temporal-backend/src/routes/shared.ts`
  - `plugins/temporal-backend/src/routes/unexpectedErrors.ts`
  - `plugins/temporal-backend/src/services/visibilityQuery.ts`
  - `plugins/temporal-common/src/pathSegment.ts`
  - `plugins/temporal-backend-module-zigflow/src/`
  - `plugins/temporal-backend-module-actions/src/`
  - `plugins/scaffolder-backend-module-temporal/src/`
- **對照 commit**：`df66215`
- **讀法等級**：`line-by-line`（逐行讀）

## 問題

一個請求在哪裡被擋下？

## 結論

防線從 HTTP 驗證一路排到輸出消毒，讓無權限者無法探測 Namespace、catalog 實體或隱藏流程。功能開關（`temporal.control.enabled`、`pauseEnabled`、`temporal.templates.enabled` 與模組 `allowServiceWrites`）會在任何處理器執行前關閉寫入或範本路徑。權限檢查一律早於 catalog 讀取、Namespace 白名單與自訂操作查詢，且有條件的 visibility 規則採 fail-closed。實體歸屬檢查會把無權限流程收斂成與不存在相同的 404。Zigflow 則以白名單、`O_NOFOLLOW` 與 YAML 上限隔離讀檔。最後所有錯誤都經過固定訊息轉換與 5xx 攔截器，不外洩 Temporal 內部細節。

## 敘述

一位沒有權限的使用者嘗試猜測別隊的 Workflow ID 與 Run ID 開啟流程。首先 Backstage 驗證身分，並擋下含 `..` 的不合法路徑段。若呼叫者帶上無權讀取的實體參照，權限檢查在查詢 catalog 與檢查 Namespace 白名單前就會直接回 403。若不帶實體參照，後端先同時檢查 `temporal.workflow.list` 與 `temporal.workflow.read`。即使呼叫者有自家團隊實體權限，歸屬檢查仍會驗證流程歸屬。確認該流程屬於別隊後，後端只回傳與不存在完全相同的 404。

## 流程圖

![請求在各層安全邊界被擋下的順序](../images/code-tour-05-security.excalidraw.svg)

## 逐步解釋

1. **驗證身分與功能開關。**
   - **做什麼**：`httpAuth.credentials(req)` 驗證 Backstage 憑證。`temporal.control.enabled` 為 `false` 時不掛載控制路由，`pauseEnabled` 非 `true` 時不掛載暫停路由。`temporal.templates.enabled` 非 `true` 時不啟用 `TemporalTemplate`。選用 `spec.scaffolderExecution: in-process` 的範本不產生隱藏執行範本，改由 `temporalScaffolderWorkerModule` 以空白預設 `allowedActions` 白名單、區塊雜湊、流程類型／Namespace 與參數 schema 驗證後在 process 內執行。仍使用已棄用 `external-task` 模式的範本，部署者須在 Permission Policy 呼叫 `restrictInternalTemporalTemplates` 或使用 `excludeInternalTemporalTemplatesCondition` 隱藏內部執行範本。Actions 與 Scaffolder 模組在 `allowServiceWrites` 為 `false` 時，以 403 擋下非使用者主體寫入。
   - **為什麼**：關閉的功能完全不可達，並預設防止 service token 繞過使用者權限政策。
   - **在哪裡**：
     - `plugins/temporal-backend/src/plugin.ts#temporalPlugin`
     - `plugins/temporal-backend/src/access/internalTemplates.ts#restrictInternalTemporalTemplates`
     - `plugins/temporal-backend-module-scaffolder-worker/src/executeScaffolderBlock.ts#createExecuteScaffolderBlockActivity`
     - `plugins/temporal-backend-module-actions/src/actions.ts#registerTemporalActions`
     - `plugins/scaffolder-backend-module-temporal/src/module.ts#scaffolderTemporalModule`
2. **拒絕不合法路徑段與網址參數。**
   - **做什麼**：`encodePathSegment` 與 `isValidPathId` 拒絕空字串、`.` 與 `..`。`isValidPathId` 另擋超過 1,000 字元的 ID。Zigflow 的 `resolveDefinitionTarget` 另拒絕控制字元、編碼後的 `?`／`#`、反斜線、網址帳密、非 YAML 副檔名與跨 repo 路徑跳脫。
   - **為什麼**：在進入內部查詢或外部讀取前封鎖路徑穿越與網址混淆。
   - **在哪裡**：
     - `plugins/temporal-common/src/pathSegment.ts#encodePathSegment`
     - `plugins/temporal-backend/src/routes/params.ts#isValidPathId`
     - `plugins/temporal-backend-module-zigflow/src/service/definitionTarget.ts#resolveDefinitionTarget`
3. **先查權限，再查 catalog 與 Namespace。**
   - **做什麼**：`DefaultTemporalAccessService` 在讀 catalog 與檢查 Namespace 前，先執行 `authorizeOn`（有實體）或同時評估 `temporal.workflow.list` 與 `temporal.workflow.read`（無實體）。有條件的 `temporal.workflow.list` 透過 `criteriaToVisibilityQuery` 與 `validatePermissionVisibilityQuery` 拒絕未知規則、非布林 `not` 與危險語法。
   - **為什麼**：防止 403 與 400／404 差異洩漏資訊，也阻擋 SQL 風格 visibility 查詢注入。會攔截註解（`--`、`#`、`//`、`/*`）、未閉合引號與不對稱括號。
   - **在哪裡**：
     - `plugins/temporal-backend/src/access/DefaultTemporalAccessService.ts#criteriaToVisibilityQuery`
     - `plugins/temporal-backend/src/access/rules.ts#temporalWorkflowPermissionRules`
     - `plugins/temporal-backend/src/services/visibilityQuery.ts#validatePermissionVisibilityQuery`
4. **檢查 Namespace 白名單。**
   - **做什麼**：`EntityWorkflowSources.checkNamespace` 以 HTTP 400 拒絕未列於 `temporal.connection.namespaces` 的 Namespace。
   - **為什麼**：把後端對 Temporal 的存取限制在核准的 Namespace 內。
   - **在哪裡**：`plugins/temporal-backend/src/services/EntityWorkflowSources.ts#EntityWorkflowSources`
5. **驗證實體歸屬與雙重實體操作權限。**
   - **做什麼**：`WorkflowQueries.assertBelongs` 確認流程歸屬已授權實體（最多追 3 層父流程），不符時一律回傳統一 404。操作路由透過 `authorizeOnWorkflow` 同時檢查 `entityRef` 與 `matchedEntityRef`，無 `?entityRef=` 時先重驗 Search Attribute 實體連結。
   - **為什麼**：避免跨隊列舉流程，也防止透過 `dependsOn` 或偽造 Search Attribute 越權操作。
   - **在哪裡**：
     - `plugins/temporal-backend/src/services/WorkflowQueries.ts#assertBelongs`
     - `plugins/temporal-backend/src/routes/shared.ts#authorizeOnWorkflow`
6. **隔離 Zigflow 定義檔讀取（網址、檔案系統、YAML）。**
   - **做什麼**：`DefinitionReader` 強制檢查 `temporal.definitions.allow`（`compileAllowRule`）、限流與大小上限。本機讀檔（`readFileLimited`）檢查 `realpath` 範圍、以 `O_NOFOLLOW` 開檔並比對開啟後的裝置與 inode。`parseDefinition` 限制 YAML alias（20）、深度（64）與膨脹倍率（4），無效定義時省略原始 `content`。
   - **為什麼**：防禦 SSRF、符號連結競態、YAML 炸彈與任意檔案外洩。
   - **在哪裡**：
     - `plugins/temporal-backend-module-zigflow/src/service/definition.ts#DefinitionReader`
     - `plugins/temporal-backend-module-zigflow/src/service/definitionAllow.ts#compileAllowRule`
     - `plugins/temporal-backend-module-zigflow/src/service/definitionFile.ts#readFileLimited`
     - `plugins/temporal-backend-module-zigflow/src/service/definitionYaml.ts#parseDefinition`
7. **消毒錯誤訊息、Payload 與 External Storage 輸出。**
   - **做什麼**：`errors.ts` 以 `TEMPORAL_ERROR_MESSAGES` 取代原始 gRPC 訊息，`unexpectedErrorHandler` 將未捕捉 5xx 改為 `'Internal server error'`。`payloads.ts` 在流程圖回應隱藏無法解碼的位元組。原始信封只出現在通過讀取授權的 `/events/:eventId/payloads`，以及 Query 與 Update 結果的 `raw` 欄位。瀏覽器端 `TemporalCodecClient` 據此解碼，後端不持有解密金鑰。`storageReference.ts` 只解析 S3 參照中繼資料而不讀 S3。
   - **為什麼**：確保伺服器細節、mTLS 路徑、解密金鑰與物件儲存憑證不外洩到後端回應與 log。
   - **在哪裡**：
     - `plugins/temporal-backend/src/lib/errorMessages.ts#TEMPORAL_ERROR_MESSAGES`
     - `plugins/temporal-backend/src/routes/unexpectedErrors.ts#unexpectedErrorHandler`
     - `plugins/temporal-backend/src/lib/payloads.ts#describeUndecodable`
     - `plugins/temporal-backend/src/lib/storageReference.ts#parseStorageReference`

## 規則表

| 規則                                                                                         | 守住它的測試                                                                                                                                                                                                                           |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 權限檢查早於 catalog、Namespace 與自訂操作查詢；操作執行雙重實體授權                         | `plugins/temporal-backend/src/access/temporalAccessService.test.ts`、`plugins/temporal-backend/src/controls.test.ts`                                                                                                                   |
| 無權限流程統一回 `404`；無 `entityRef` 的操作重新驗證關聯實體                                | `plugins/temporal-backend/src/access/withoutEntityRef.test.ts`、`plugins/temporal-backend/src/operationsWithoutEntityRef.test.ts`                                                                                                      |
| 有條件清單規則對 `not`、未知規則、註解、未閉合引號與不對稱括號採 fail-closed                 | `plugins/temporal-backend/src/access/workflowConditions.test.ts`、`plugins/temporal-backend/src/conditionalPermissions.test.ts`、`plugins/temporal-backend/src/services/visibilityQuery.test.ts`                                       |
| 共用路徑建構器與後端路由參數一律拒絕空字串、`.` 與 `..`                                      | `plugins/temporal-common/src/paths.test.ts`、`plugins/temporal-backend/src/routes/params.test.ts`                                                                                                                                      |
| `allowServiceWrites` 為 `false` 時，Actions 與 Scaffolder 擋下非使用者寫入；內部範本維持隱藏 | `plugins/temporal-backend-module-actions/src/actions.test.ts`、`plugins/scaffolder-backend-module-temporal/src/actions.test.ts`、`plugins/temporal-backend/src/access/internalTemplates.test.ts`                                       |
| Zigflow 執行權限、網址白名單、編碼 `?`/`#` 拒絕、`O_NOFOLLOW` 符號連結檢查、YAML 上限與限流  | `plugins/temporal-backend-module-zigflow/src/router.test.ts`、`plugins/temporal-backend-module-zigflow/src/service/definition.test.ts`、`plugins/temporal-backend-module-zigflow/src/service/definitionYaml.rangeError.test.ts`        |
| 固定錯誤訊息、`unexpectedErrorHandler`、無法解碼 Payload 遮蔽與 S3 僅讀參照成立              | `plugins/temporal-backend/src/repositories/errors.test.ts`、`plugins/temporal-backend/src/failureVisibility.test.ts`、`plugins/temporal-backend/src/lib/payloads.test.ts`、`plugins/temporal-backend/src/lib/storageReference.test.ts` |

## 延伸

- [名詞表](../glossary.md)
- [程式導讀 2：讀取請求](02-read-request.md)
- [程式導讀 3：操作請求](03-operation-request.md)
- [程式導讀 9：選用模組](09-modules.md)
