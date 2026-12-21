# 18. 在 `/temporal-approvals` 審核與簽核流程

[English](../../user-guide/18-approve-workflows.md) | 繁體中文

## 你要做的事

安裝 Approvals 模組、在 `TemporalWorkflow` 或混合版 `TemporalTemplate` 宣告 `spec.approval`，並在 `/temporal-approvals` 頁面集中審核與核准或駁回待簽核流程。

## 前提

- 在 `packages/app` 安裝 `@kwkevinchan/backstage-plugin-temporal-module-approvals`（見[任務 4](04-install-optional-modules.md)）。
- 在目標 Temporal Namespace 登錄 `spec.approval.searchAttribute` 使用的布林型（`Bool`）Search Attribute（預設 `ApprovalPending`）。自寫 worker 流程須自行在等待簽核時設為 `true`、決定後設為 `false`。使用 `TemporalTemplate` 轉譯出的流程會自動注入這兩步。
- 若需針對單筆執行指定動態審核對象（例如透過 `${{ parameters.approverGroup }}`），請在 Temporal Namespace 登錄 `KeywordList` Search Attribute（例如 `ApprovalGroups`）。接著在 `app-config.yaml` 設定 `temporal.searchAttributes.approvers: ApprovalGroups`。
- 授予簽核者 `temporal.workflow.list`、`temporal.workflow.read` 以及 `temporal.workflow.signal` 或 `temporal.workflow.update` 權限（若有設定 `summaryQuery`，另須 `temporal.workflow.query`）。
- 開發環境已備好一組：`examples/entities.yaml` 的 `example-approval-workflow` 實體（審核人 `group:default/guests`，核准用 `approve` Update，駁回用 `reject` Signal），以及 `yarn workspace example-worker start` 啟動的 `example-approval-…` 執行。
- 若需切換多個 Namespace，請在 `app-config.yaml` 設定 `temporal.connection.namespaces`。若需使用 **Initiated by me** 篩選，請設定 `temporal.searchAttributes.initiator`。
- 若使用混合版 `kind: TemporalTemplate`，請在 `catalog.rules` 允許 `TemporalTemplate`、`Template` 與 `TemporalWorkflow`，並於 `app-config.yaml` 設定 `temporal.templates.enabled: true`。建議範本使用 `spec.scaffolderExecution: in-process` 搭配 `@kwkevinchan/backstage-plugin-temporal-backend-module-scaffolder-worker`（不產生隱藏執行範本）。若仍使用已棄用的 `external-task` 模式，開啟前須先在 Permission Policy 呼叫 `restrictInternalTemporalTemplates` 鎖定 `internal-only` 執行範本；見[權限參考（英文）](../../reference/permissions.md#locking-internal-execution-templates)、[permissionPolicy.snippet.ts](../../../examples/temporal-template-approval/permissionPolicy.snippet.ts) 與[任務 19](19-configure-rbac-with-keycloak.md)。

## 步驟

1. 在 `TemporalWorkflow` 實體宣告 `spec.approval`（或由 `kind: TemporalTemplate` 從 `listen.to.any`／`listen.to.all` 自動推導）。在 `approvers` 中明確列出 Backstage `group:...` 或 `user:...` 實體參照。`spec.owner` 僅代表流程維護團隊，絕不當作審核人：

   ```yaml
   spec:
     workflowType: prodServiceRequest
     messages:
       signals:
         - name: approve
           userField: approvedBy
           inputSchema:
             type: object
             properties:
               comment:
                 type: string
         - name: reject
           userField: rejectedBy
           inputSchema:
             type: object
             required: [reason]
             properties:
               reason:
                 type: string
     approval:
       searchAttribute: ApprovalPending
       approvers:
         - group:default/platform-approvers
       approve:
         kind: signal
         name: approve
       reject:
         kind: signal
         name: reject
   ```

   完整的 `TemporalTemplate` 轉置規則見[流程和 catalog 的對應](../catalog-model.md#temporaltemplate混合式簽核範本)，端對端範例見 [temporal-template-approval 範例目錄](../../../examples/temporal-template-approval/README.md)。

   若要在進入等待審核時通知審核對象，可在 `listen` 步驟前加上自訂的通知 Activity。將同一份 `approvers` 清單送給 Backstage Notifications API（`@backstage/plugin-notifications`）或團隊自有通知通道。

2. 從 Backstage 側邊欄開啟 **Approvals**（`/temporal-approvals`），或從首頁的 `TemporalPendingApprovalsCard` 點選 **View all**。

3. 使用上方控制列切換 Namespace（有設定多個 `temporal.connection.namespaces` 時）。你也可切換篩選：**All pending**、**Awaiting my approval** 或 **Initiated by me**（需設定 `temporal.searchAttributes.initiator`）。**Awaiting my approval** 會比對登入者 `ownershipEntityRefs` 與單筆 `workflow.approvers`（來自 `temporal.searchAttributes.approvers`）。這筆執行沒有自己的 approvers 時，退回靜態 `spec.approval.approvers`。

<!-- screenshot-id: ug-18-approvals-list -->

![以 Awaiting my approval 篩選的 Approvals 頁面。編號 2 標示側邊欄的 Approvals；編號 3 標示 All pending、Awaiting my approval、Initiated by me 篩選；編號 4 標示一筆待簽核列與它的 Review 按鈕。](../../images/user-guide/ug-18-approvals-list.excalidraw.svg)

4. 在待簽核列按 **Review** 開啟 **ApprovalDrawer**：
   - 抽屜會顯示解析後的 **Approvers**，並懶載入 `spec.approval.summaryQuery`（未設定時改顯示流程起始輸入）。若已設定 `temporal.codec.endpoint`，抽屜會自動於瀏覽器端解密。
   - 切換 **Approve** 或 **Reject**，填寫依 schema 產生的欄位，再按 **Confirm Approve** 或 **Confirm Reject** 送出。若有設定 `userField`，會自動帶入目前登入的 Backstage 使用者 ref 並鎖定為唯讀。

<!-- screenshot-id: ug-18-approval-drawer -->

![範例簽核流程的 ApprovalDrawer，已選 Reject。編號 4 標示 Approvers、取自起始輸入的 Request summary、Approve 與 Reject 按鈕、Reason 欄位、唯讀的 Rejected by 欄位與 Confirm Reject。](../../images/user-guide/ug-18-approval-drawer.excalidraw.svg)

## 結果

- 外掛透過 `/api/temporal` 送出對應的 Signal 或 Update，並執行 Backstage 權限檢查與寫入稽核紀錄。
- 已送出的執行會先在清單中樂觀隱藏，直到 Temporal 更新 Search Attribute，並以提示訊息確認送出結果。
- `userField` **僅作稽核署名用途**（且僅適用於物件參數的 handler），誰有資格簽核一律由 Backstage Permission Policy 決定。

## 出問題時

| 現象                                            | 原因與排法                                                                                                                                                                                                                                 |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 抽屜只顯示提示訊息而沒有 Approve／Reject 按鈕   | 對應的 `TemporalWorkflow` 尚未宣告 `spec.approval`，或 `temporal.control.enabled` 為 `false`。                                                                                                                                             |
| 頁面出現黃色警告列出查詢失敗的 Search Attribute | 該 `spec.approval.searchAttribute` 尚未在 Temporal Namespace 登錄；其他已登錄的屬性結果仍會正常顯示。                                                                                                                                      |
| 待簽核清單顯示前 100 筆截斷提示                 | 每個 Search Attribute 查詢上限為 100 筆（`LIST_PAGE_SIZE.max`）；請切換 Namespace 或先處理較舊的待簽核流程。                                                                                                                               |
| **Awaiting my approval** 篩選結果為空           | 請在 `spec.approval.approvers`（或啟動時透過 `temporal.searchAttributes.approvers`）明確指定 `group:...`／`user:...`；`spec.owner` 不會參與比對。                                                                                          |
| **Initiated by me** 篩選結果為空                | 確認已設定 `temporal.searchAttributes.initiator`，且流程啟動時有寫入該 Search Attribute。                                                                                                                                                  |
| 一般使用者在 `/create` 看得到或能跑 Template 2+ | 建議改用 `spec.scaffolderExecution: in-process`（不再產生 Template 2+）；若仍用已棄用 `external-task` 模式，須設定 Permission Policy 對人類使用者拒絕 `temporal.io/internal-execution-template: 'true'` 的 `catalogEntityReadPermission`。 |

上一篇：[17. 設定瀏覽器端 Codec Server 解密加密 Payload](17-configure-codec-server.md) ｜ 下一篇：[19. 使用 Keycloak 與 Backstage RBAC 設定 Temporal 審核角色](19-configure-rbac-with-keycloak.md)
