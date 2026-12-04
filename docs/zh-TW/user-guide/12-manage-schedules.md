# 12. 管理排程（Schedules）

[English](../../user-guide/12-manage-schedules.md) | 繁體中文

## 你要做的事

檢視實體或 Namespace 的 Temporal Schedule，並執行暫停（Pause）、恢復（Resume）或立即觸發（Run now）。

## 前提

- 檢視實體排程需要 `temporal.workflow.read` 權限。檢視整個 Namespace 的排程需要無條件的 `temporal.workflow.list` 權限。
- 操作排程需要 `temporal.workflow.start` 權限，且 `temporal.control.enabled` 未設為 `false`。
- 排程與 overlap policy 說明見[名詞表 — Schedule、overlap policy](../glossary.md#scheduleoverlap-policy)與 [Schedules](../../reference/screens-and-features.md#schedules)。

## 步驟

1. 開啟實體 **Temporal** 分頁並捲動至 **Schedules** 區塊。也可開啟側邊欄 **Temporal** 頁的排程清單。

2. 在清單中檢視 Schedule ID、目標 Workflow Type、狀態與附註。同時可確認最近一次與下一次預定時間。

<!-- screenshot-id: ug-12-schedules-list -->

![實體 Temporal 分頁的 Schedules 區塊。編號 2 標示 Schedule ID、狀態、Next run 與 Actions 欄的 Resume、Run now。](../../images/user-guide/ug-12-schedules-list.excalidraw.svg)

3. **暫停排程**：點選目標排程列的 **Pause**，填寫選用 Reason 後確認。

4. **恢復排程**：對已暫停的排程點選 **Resume**，填寫選用 Reason 後確認。排程會恢復依既定週期觸發。

5. **立即執行一次**：點選目標排程列的 **Run now** 並確認。Temporal 會依該排程的 overlap policy 立即觸發執行。

<!-- screenshot-id: ug-12-schedule-actions -->

![已暫停排程的 Resume this schedule? 對話框。編號 4 標示選用 Reason 與 Resume 按鈕。](../../images/user-guide/ug-12-schedule-actions.excalidraw.svg)

## 結果

- 暫停與恢復會更新排程狀態與附註，並寫入 Backstage auditor。
- 點選 **Run now** 後，新觸發的 Workflow Execution 會出現在對應的 **Workflow executions** 清單中。

## 出問題時

| 情況                                  | 原因與處理方式                                                                             |
| ------------------------------------- | ------------------------------------------------------------------------------------------ |
| 排程清單看不到操作按鈕                | 確認 `temporal.control.enabled` 未設為 `false`，且具備 `temporal.workflow.start` 權限      |
| 跨實體頁看不到任何排程                | `/schedules` 需要無條件的 `temporal.workflow.list` 權限；若只有實體權限請改從實體分頁操作  |
| 按 **Run now** 沒啟動新流程或回傳 409 | 排程的 overlap policy（預設 `Skip`）可能因前一筆仍在執行而略過，或伺服器拒絕該狀態下的操作 |

上一篇：[11. 取消、終止、暫停／恢復與重跑流程](11-cancel-terminate-pause-rerun.md) ｜ 下一篇：[13. 查看 AI 流程的模型與工具呼叫](13-inspect-llm-calls.md)
