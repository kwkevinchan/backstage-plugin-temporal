# 10. 送出 Signal、Update、Query 或完成核准

[English](../../user-guide/10-send-signal-update-query.md) | 繁體中文

## 你要做的事

在流程詳細頁透過 **Signal…**、**Update…** 與 **Query…** 與執行中的流程互動，或完成人工核准。

## 前提

- **Signal…** 需要 `temporal.workflow.signal` 權限，且 `temporal.control.enabled` 不為 `false`。
- **Update…** 需要 `temporal.workflow.update` 權限，且需要有 Worker 在線。
- **Query…** 需要 `temporal.workflow.query` 權限與 Worker 在線（即使 `temporal.control.enabled: false` 仍可用）。
- 訊息類型差異見[名詞表 — message、handler](../glossary.md#messagehandler)與 [Workflow controls](../../../README.md#workflow-controls)。

## 步驟

1. 開啟目標執行中的流程詳細頁（等待核准的流程通常會在進度欄顯示 `Waiting for approval`）。

2. **送出 Signal**：點選操作列的 **Signal…**，選擇或輸入名稱（例如 `addNote`）。填寫參數後點選 **Send signal**。

<!-- screenshot-id: ug-10-signal-dialog -->

![ticketWorkflow 的 Send a signal 對話框。編號 2 標示已選 addNote 並填入 Note 的對話框，以及 Send signal 按鈕。](../../images/user-guide/ug-10-signal-dialog.excalidraw.svg)

3. **送出 Update**：點選 **Update…**，選擇名稱並依表單或 JSON 填入參數。需要防止重複執行時填入選用的 `updateId`，再點選 **Send update**。

<!-- screenshot-id: ug-10-update-dialog -->

![ticketWorkflow 的 Send an update 對話框。編號 3 標示已選 setPriority 並填入 JSON 參數的對話框，以及 Send update 按鈕。](../../images/user-guide/ug-10-update-dialog.excalidraw.svg)

4. **執行 Query**：點選操作列的 **Query…**，選擇名稱（例如 `state`）並填入參數。點選 **Run query** 後於對話框檢視結果。

<!-- screenshot-id: ug-10-query-dialog -->

![ticketWorkflow 的 Query the workflow 對話框。編號 4 標示已選 state 並填入參數的對話框，以及 Run query 按鈕。](../../images/user-guide/ug-10-query-dialog.excalidraw.svg)

5. 送出完畢後，檢視對話框的成功回應與步驟圖更新。

## 結果

- **Signal** 立即回傳成功並寫入 Event History，步驟圖新增 Signal 方塊。流程處於 `Paused` 時仍可送出，待 Unpause 後處理。
- **Update** 會等待 Worker 執行完成並顯示回傳值。若被流程 validator 拒絕，對話框顯示拒絕原因（HTTP 400），且不寫入 Event History。
- **Query** 只讀取當下狀態，回傳 JSON 結果，不改變流程也不寫入 Event History。
- 所有 Signal、Update、Query 呼叫都會寫入 Backstage auditor，且在 Temporal 留下 `backstage:<主體>` 的操作者身分。

## 出問題時

| 情況                               | 原因與處理方式                                                                            |
| ---------------------------------- | ----------------------------------------------------------------------------------------- |
| 下拉選單沒有出現想要的訊息名稱     | 確認流程已在執行的 Worker 註冊 handler，或在 `TemporalWorkflow` 實體補上 `spec.messages`  |
| 送出 Signal 或 Update 被拒（400）  | 檢查 `temporal.control.allowedSignals` 或 `allowedUpdates` 白名單是否允許該名稱           |
| **Update…** 按鈕停用或回傳 409     | 流程處於 `Paused` 或已結束時不接受 Update；請先確認流程狀態                               |
| **Query…** 或 **Update…** 回傳 503 | 沒有在線的 Worker 監聽該 Task Queue，或處理超過期限（Query 35 秒、Update 每次輪詢 30 秒） |

上一篇：[9. 查看迴圈與分組（Event Groups）](09-inspect-event-groups.md) ｜ 下一篇：[11. 取消、終止、暫停／恢復與重跑流程](11-cancel-terminate-pause-rerun.md)
