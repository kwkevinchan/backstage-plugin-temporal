# 程式導讀 11：Approvals 模組

[English](../../code-tour/11-module-approvals.md) | 繁體中文

- **涵蓋路徑**：
  - `plugins/temporal-module-approvals/src/index.ts`
  - `plugins/temporal-module-approvals/src/alpha.tsx`
  - `plugins/temporal-module-approvals/src/routes.ts`
  - `plugins/temporal-module-approvals/src/components/approvalModel.ts`
  - `plugins/temporal-module-approvals/src/components/TemporalApprovalsPage.tsx`
  - `plugins/temporal-module-approvals/src/components/ApprovalDrawer.tsx`
  - `plugins/temporal-module-approvals/src/components/TemporalPendingApprovalsCard.tsx`
- **對照 commit**：`5284fd2`
- **讀法等級**：`line-by-line`（逐行讀）

## 問題

`temporal-module-approvals` 怎麼列出待簽核流程、依使用者篩選並送出簽核決策？

## 結論

`temporal-module-approvals` 是純前端選用模組，不需要額外後端套件。

- **Catalog 索引**：透過 `catalogApiRef` 讀取全部 `TemporalWorkflow` 實體並以 `${ns}:${workflowType}` 建立索引。沒有 `spec.approval` 的執行只要 `ApprovalPending` 為 `true` 仍會列出。
- **流程查詢**：一次只針對目前選取的 Namespace，依各相異簽核 `searchAttribute` 透過 `temporalApiRef` 查詢執行中流程。
- **身分篩選**：比對 `identityApiRef` 的 `ownershipEntityRefs` 與 `approvers`、`initiator` 屬性，分成三個分頁，預設停在 **All pending**（`all`）。
- **送出決策**：`ApprovalDrawer` 載入選用 `summaryQuery`，依固定優先序合併表單、`action.args` 與 `userField`，再送出 Signal 或 Update。

## 敘述

簽核人從側邊欄打開 `/temporal-approvals`。頁面載入全部 `TemporalWorkflow` 實體，並查詢所選 Namespace 中 `ApprovalPending`（或自訂屬性）為 `true` 的執行中流程。沒有 `spec.approval` 的執行也會一併列出。頁面預設開啟 **All pending**（`all`）分頁。切換到 **Awaiting my approval** 後，簽核人看到指派給自己或所屬群組的申請。點下 **Review** 後，`ApprovalDrawer` 顯示 `summaryQuery` 摘要。簽核人按下 **Confirm Approve**，`buildDecisionArgs` 以登入者身分覆寫 `userField`，並透過 `temporal-backend` 送出設定好的 Update。

## 流程圖

![Approvals 模組的簽核清單索引、篩選與抽屜決策流程](../images/code-tour-11-module-approvals.excalidraw.svg)

## 逐步解釋

1. **在兩套前端系統掛載頁面，並在舊系統提供首頁卡片。**
   - **做什麼**：`alpha.tsx` 以 `PageBlueprint` 在 `/temporal-approvals` 註冊 `temporalApprovalsPage`。`index.ts` 為舊系統匯出 `TemporalApprovalsPage`、`TemporalPendingApprovalsCard`（僅舊前端系統匯出）與 `temporalApprovalsRouteRef`。
   - **為什麼**：兩套前端系統透過 `temporalApiRef` 共用同一套 `TemporalApprovalsContent` 邏輯，舊系統同時可掛載首頁卡片。
   - **在哪裡**：
     - `plugins/temporal-module-approvals/src/alpha.tsx#temporalApprovalsPage`
     - `plugins/temporal-module-approvals/src/index.ts#TemporalApprovalsPage`
     - `plugins/temporal-module-approvals/src/components/TemporalPendingApprovalsCard.tsx#TemporalPendingApprovalsCard`
     - `plugins/temporal-module-approvals/src/routes.ts#temporalApprovalsRouteRef`
2. **索引 `TemporalWorkflow` catalog 實體。**
   - **做什麼**：`buildApprovalEntityIndex` 讀取全部 `TemporalWorkflow` 實體，以實體參照為鍵建立索引；`findApprovalEntity` 決定每個執行用哪個實體：先看執行記的實體，否則取 namespace、workflow type、task queue 相符的唯一一個。`collectNamespaceSearchAttributes` 收集目前選取的 Namespace 所需查詢的相異 Search Attribute，一律包含 `ApprovalPending`。
   - **為什麼**：避免不同 Namespace 的同名流程碰撞，並確保未設定 `spec.approval` 的執行只要 `ApprovalPending` 為 `true` 仍能被查出。
   - **在哪裡**：
     - `plugins/temporal-module-approvals/src/components/approvalModel.ts#buildApprovalEntityIndex`
     - `plugins/temporal-module-approvals/src/components/approvalModel.ts#collectNamespaceSearchAttributes`
3. **查詢所選 Namespace 的執行中候選流程並比對實體。**
   - **做什麼**：`listApprovalCandidates` 針對目前選取的 Namespace 依各相異 Search Attribute 呼叫 `temporalApiRef.listWorkflows`，並用 `describeAttributeFailures` 整理局部錯誤。`matchApprovalItemsByAttribute` 將每筆執行對應到符合的 `TemporalWorkflow` 實體，同時保留未設定 `spec.approval` 的執行。
   - **為什麼**：查詢一次只針對單一選取 Namespace。個別屬性查詢失敗時，其餘正常的簽核清單仍可顯示並附警告橫幅。
   - **在哪裡**：
     - `plugins/temporal-module-approvals/src/components/approvalModel.ts#listApprovalCandidates`
     - `plugins/temporal-module-approvals/src/components/approvalModel.ts#matchApprovalItemsByAttribute`
     - `plugins/temporal-module-approvals/src/components/approvalModel.ts#describeAttributeFailures`
4. **依登入者身分篩選清單。**
   - **做什麼**：`filterPendingApprovals` 依 **All pending**（`all`，預設分頁）、**Awaiting my approval**（`isAwaitingMyApproval`）與 **Initiated by me**（`isInitiatedByUser`）過濾項目。`resolveItemApprovers` 優先讀取每筆執行的 `approvers` Search Attribute，缺少時退回 `spec.approval.approvers`。
   - **為什麼**：預設呈現該 Namespace 全部待簽核流程，同時讓簽核人切到待處理項目。`spec.owner` 絕不混充簽核人。
   - **在哪裡**：
     - `plugins/temporal-module-approvals/src/components/approvalModel.ts#filterPendingApprovals`
     - `plugins/temporal-module-approvals/src/components/approvalModel.ts#resolveItemApprovers`
     - `plugins/temporal-module-approvals/src/components/approvalModel.ts#isAwaitingMyApproval`
     - `plugins/temporal-module-approvals/src/components/approvalModel.ts#isInitiatedByUser`
5. **在 `ApprovalDrawer` 載入申請摘要。**
   - **做什麼**：點開任一列會掛載 `ApprovalDrawer`，執行 `spec.approval.summaryQuery`。未設定 `summaryQuery` 時，改由 `/graph` 讀取 `workflowStarted` 輸入，並以 `PayloadView` 顯示（支援瀏覽器端 Codec Server 解碼）。
   - **為什麼**：沒有自訂 Query 的流程也能讓簽核人先檢視申請內容再決策。
   - **在哪裡**：
     - `plugins/temporal-module-approvals/src/components/ApprovalDrawer.tsx#ApprovalDrawer`
6. **組裝決策參數並送出 Signal 或 Update。**
   - **做什麼**：`toApprovalMessageDefinition` 從表單 schema 移除固定 `action.args` 鍵。`buildDecisionArgs` 依 `form -> action.args -> userField` 嚴格順序合併參數。送出後呼叫 `temporalApi.updateWorkflow` 或 `temporalApi.signalWorkflow`，權限不足時顯示 403 錯誤。
   - **為什麼**：防止表單偽造固定欄位或 `userField`，並讓所有授權集中在 `temporal-backend`。
   - **在哪裡**：
     - `plugins/temporal-module-approvals/src/components/approvalModel.ts#toApprovalMessageDefinition`
     - `plugins/temporal-module-approvals/src/components/approvalModel.ts#buildDecisionArgs`
     - `plugins/temporal-module-approvals/src/components/ApprovalDrawer.tsx#ApprovalDrawer`

## 規則表

| 規則                                                                                                             | 守住它的測試                                                                      |
| ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `TemporalApprovalsPage` 以 `${ns}:${workflowType}` 索引 `TemporalWorkflow` 實體、查詢所選 Namespace 並依身分篩選 | `plugins/temporal-module-approvals/src/components/TemporalApprovalsPage.test.tsx` |
| `buildDecisionArgs` 遵守 `form -> action.args -> userField` 順序，防止表單覆寫固定參數與使用者身分               | `plugins/temporal-module-approvals/src/components/TemporalApprovalsPage.test.tsx` |
| `ApprovalDrawer` 透過 `temporalApiRef` 送出 Signal 或 Update，並顯示 403 拒絕訊息                                | `plugins/temporal-module-approvals/src/components/TemporalApprovalsPage.test.tsx` |
| 新前端系統進入點於 `/temporal-approvals` 註冊 `page:temporal/approvals`                                          | `plugins/temporal-module-approvals/src/alpha.test.tsx`                            |

## 延伸

- [名詞表](../glossary.md)
- [程式導讀 9：選用模組總覽](09-modules.md)
- [程式導讀 3：操作請求](03-operation-request.md)
- [任務 18：在 `/temporal-approvals` 審核與簽核流程](../user-guide/18-approve-workflows.md)
