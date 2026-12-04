# 11. 取消、終止、暫停／恢復與重跑流程

[English](../../user-guide/11-cancel-terminate-pause-rerun.md) | 繁體中文

## 你要做的事

在流程詳細頁執行 **Cancel**、**Terminate**、**Pause**、**Unpause** 或 **Rerun**，安全控制流程生命週期。

## 前提

- `temporal.control.enabled` 未設為 `false`。
- 具備對應權限：`temporal.workflow.cancel`、`temporal.workflow.terminate`、`temporal.workflow.pause`（須另設 `temporal.control.pauseEnabled: true`）或 `temporal.workflow.rerun`。
- 操作差異見[名詞表 — Cancel、Terminate](../glossary.md#cancelterminate)與 [Workflow controls](../../reference/permissions.md#workflow-controls)。

## 步驟

1. **優雅取消（Cancel）**：開啟執行中流程的詳細頁，點選 **Cancel**。在對話框點選 **Cancel workflow**。流程收到通知後可完成收尾，再以 `Canceled` 結束。

2. **強制終止（Terminate）**：開啟執行中流程的詳細頁，點選 **Terminate**。填寫原因並確認。伺服器立刻將流程標為 `Terminated`，不會跑收尾程式。

<!-- screenshot-id: ug-11-terminate-dialog -->

![執行中 ticketWorkflow 的 Terminate this workflow? 對話框。編號 2 標示必填 Reason 與 Terminate 按鈕。](../../images/user-guide/ug-11-terminate-dialog.excalidraw.svg)

3. **暫停與恢復（Pause / Unpause）**：對執行中流程點選 **Pause** 並填寫選用原因，停止派發新任務。要繼續執行時，在暫停中流程點選 **Unpause**。

<!-- screenshot-id: ug-11-pause-unpause -->

![執行中 ticketWorkflow 的 Pause this workflow? 對話框。編號 3 標示選用 Reason 與 Pause 按鈕。](../../images/user-guide/ug-11-pause-unpause.excalidraw.svg)

4. **以相同輸入重跑（Rerun）**：開啟**已結束**流程的詳細頁，點選 **Rerun**。在對話框點選 **Rerun** 確認，外掛將啟動新執行並自動跳轉。

<!-- screenshot-id: ug-11-rerun-dialog -->

![已結束 orderWorkflow 的 Run this workflow again? 對話框。編號 4 標示 Rerun 確認按鈕。](../../images/user-guide/ug-11-rerun-dialog.excalidraw.svg)

## 結果

- **Cancel** 與 **Terminate** 優先以執行鏈的 `firstExecutionRunId` 定位，即使流程已 Continue-As-New 仍會命中同一條執行鏈的現行 Run。
- **Terminate** 的原因會顯示在詳細頁摘要（`Stopped at: Terminated: <原因>`）與 **Details** 分頁的 **Failure** 底下。
- **Pause** 與 **Unpause** 會寫入 `WorkflowExecutionPaused` 與 `WorkflowExecutionUnpaused` 事件，並顯示於步驟圖與事件紀錄。
- **Rerun** 建立全新執行（預設 Workflow ID 為 `<舊 ID>-rerun-<suffix>`），不會覆寫原本已結束的 Run。

## 出問題時

| 情況                                 | 原因與處理方式                                                               |
| ------------------------------------ | ---------------------------------------------------------------------------- |
| 按 **Cancel** 但流程仍持續執行       | 流程程式可能正在執行收尾或選擇忽略取消；若需立刻停止請改用 **Terminate**     |
| **Terminate** 或 **Rerun** 回傳 409  | 執行鏈已結束、Workflow ID 已被佔用，或對仍在執行的流程按 **Rerun**           |
| 看不到 **Pause** 或 **Unpause** 按鈕 | 確認 `temporal.control.pauseEnabled: true` 與 `temporal.workflow.pause` 權限 |
| **Pause** 回傳 501                   | 確認 Temporal 伺服器為 1.30 以上且已開啟 `frontend.WorkflowPauseEnabled`     |

上一篇：[10. 送出 Signal、Update、Query 或完成核准](10-send-signal-update-query.md) ｜ 下一篇：[12. 管理排程（Schedules）](12-manage-schedules.md)
