# 7. 查看流程進度與失敗步驟

[English](../../user-guide/07-inspect-progress-and-failures.md) | 繁體中文

## 你要做的事

開啟一筆流程執行的詳細頁，從步驟流程圖、右側步驟面板與 **Details** 分頁找出目前進度或失敗根因。

## 前提

- 具備目標實體的 `temporal.workflow.read` 權限，或涵蓋該流程的 `temporal.workflow.list` 權限。
- 詳細頁規則與截斷上限見 [Workflow details](../../reference/screens-and-features.md#workflow-details)。
- 事件紀錄名詞見[名詞表 — 紀錄與重播](../glossary.md#紀錄與重播)。

## 步驟

1. 從執行清單點選目標流程，開啟詳細頁並停留在預設的 **Steps** 分頁。

2. 查看上方標頭的狀態、Run 位置（例如 `Run 2 of 3`）與進度摘要。有前一個 Run 時可點 **← Run 1** 切換。

3. 在步驟流程圖找出紅色（失敗）或藍色（執行中）方塊。點選該方塊開啟右側步驟面板。

<!-- screenshot-id: ug-07-details-graph -->

![失敗的 paymentWorkflow 詳細頁。編號 2 標示摘要列的 Failed at chargeCard；編號 3 標示紅色失敗步驟；編號 4 標示右側步驟面板的錯誤與輸入。](../../images/user-guide/ug-07-details-graph.excalidraw.svg)

4. 在右側面板檢視失敗類型、錯誤訊息、嘗試次數（例如 `×3`）、輸入與結果。

5. 若該步驟是子流程，點選右側面板的 **Workflow** 連結前往子流程詳細頁。

6. 切換到 **Details** 分頁，在 **Failure** 展開原因鏈（`cause` 最多 20 層）。同時可檢視 **Pending activities** 與 Search Attribute。

7. 若需比對原始事件，切換到 **Events** 分頁檢視 **Grouped** 或 **Raw** 事件。需要內部任務事件時開啟 **Show workflow tasks**。

## 結果

- 你可以直接定位是哪一個步驟失敗、重試了幾次、傳入什麼參數以及最深層的失敗原因。
- 執行中的流程在瀏覽器分頁位於前景時每 10 秒自動更新，可透過 **Auto refresh** 開關暫停自動更新。

## 出問題時

| 情況                                 | 原因與處理方式                                                                                              |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| 步驟圖提示事件紀錄已截斷             | 後端單次建圖上限為 5,000 筆事件；請點選 **Open in Temporal UI** 檢視完整歷史                                |
| 長鏈步驟圖不顯示流程圖               | 超過 `CHAIN_LAYOUT_LIMIT`（1,200 步）或 `COMPOUND_LIMIT`（1,000 步）時請改看 **Steps** 表或 **Events** 分頁 |
| Activity 顯示 `Waiting for a worker` | 目前沒有 Worker 輪詢該 Task Queue；請檢查負責團隊的 Worker 部署狀態                                         |
| 執行中流程沒有自動更新               | 確認 **Auto refresh** 開關已開啟，且瀏覽器分頁位於前景；**Raw** 事件須手動按 **Refresh**                    |

上一篇：[6. 找到一筆流程執行](06-find-a-workflow.md) ｜ 下一篇：[8. 用時間軸查看耗時分布（Timeline）](08-inspect-timeline.md)
