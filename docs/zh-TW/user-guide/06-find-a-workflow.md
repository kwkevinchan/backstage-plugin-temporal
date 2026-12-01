# 6. 找到一筆流程執行

[English](../../user-guide/06-find-a-workflow.md) | 繁體中文

## 你要做的事

透過狀態篩選、Workflow ID 前綴、Workflow Type 與 **Show all runs** 快速定位目標執行。

## 前提

- 在實體頁查清單需具備該實體的 `temporal.workflow.read` 權限。
- 在側邊欄 **Temporal** 頁跨實體查詢需具備 `temporal.workflow.list` 權限。
- 篩選條件與 Visibility 行為見 [The Temporal page](../../reference/screens-and-features.md#the-temporal-page)。
- Visibility 與 Search Attribute 見[名詞表 — 搜尋流程](../glossary.md#搜尋流程)。

## 步驟

1. 開啟目標實體的 **Temporal** 分頁，或開啟側邊欄 **Temporal** 頁的 **Executions** 分頁。

2. 若在跨實體 **Executions** 分頁，視需要輸入 **Workflow type** 或 **Workflow ID starts with**。

3. 使用 **Status** 篩選器選擇目標狀態（`All`、`Running`、`Paused`、`Completed`、`Failed`、`Canceled`、`Terminated`、`Continued as new`、`Timed out`）。

4. 若想查看已 Continue-As-New 的歷史 Run，開啟 **Show all runs** 切換開關。

5. 點選 **Search** 套用 **Workflow ID starts with** 與 **Workflow type**。

6. 點選目標執行列的 **Workflow ID**，開啟該筆 Run 的詳細頁。

<!-- screenshot-id: ug-06-find-workflow -->

![Temporal 頁 Executions 分頁以 example-payment- 與 paymentWorkflow 篩選。編號 2 標示 Workflow ID starts with；編號 3 標示 Status；編號 4 標示 Show all runs；編號 6 標示目標執行列。](../../images/user-guide/ug-06-find-workflow.excalidraw.svg)

## 結果

- 篩選條件會即時同步到網址查詢參數，重新整理或按瀏覽器上一頁都會保留相同的篩選狀態。
- 未開啟 **Show all runs** 且未指定狀態時，清單自動略過已是 `Continued as new` 的舊 Run，每個長跑流程只佔一列。

## 出問題時

| 情況                            | 原因與處理方式                                                         |
| ------------------------------- | ---------------------------------------------------------------------- |
| 剛啟動的流程沒出現在清單        | Temporal Visibility 採最終一致性，等待數秒後點選 **Refresh**           |
| 很舊的流程查不到                | 該執行可能已超過 Namespace 的保留期限（retention）而被伺服器刪除       |
| 輸入完整 Workflow ID 仍查無結果 | 確認已點開正確實體或具備 `temporal.workflow.list`                      |
| 清單看不到子流程                | 實體清單預設不列出子流程；請打開父流程詳細頁，點選圖上的子流程方塊前往 |

上一篇：[5. 畫面導覽：外掛出現在哪裡](05-screen-tour.md) ｜ 下一篇：[7. 查看流程進度與失敗步驟](07-inspect-progress-and-failures.md)
