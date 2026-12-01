# 8. 用時間軸查看耗時分布（Timeline）

[English](../../user-guide/08-inspect-timeline.md) | 繁體中文

## 你要做的事

在 **Timeline** 分頁檢視每個步驟的排隊等待時間、重試區間與實際執行時間，找出效能瓶頸。

## 前提

- 已開啟一筆流程執行的詳細頁（具備讀取權限）。
- Timeline 說明見 [Workflow details](../../reference/screens-and-features.md#workflow-details)。
- 步驟與重試名詞見[名詞表 — 流程裡的步驟](../glossary.md#流程裡的步驟)。

## 步驟

1. 在執行詳細頁點選 **Timeline** 分頁。

2. 觀察每個步驟列的長條顏色。淺色代表在佇列等待、先前失敗與重試退避；實心代表最後一次執行。

<!-- screenshot-id: ug-08-timeline -->

![paymentWorkflow 的 Timeline 分頁。編號 1 標示 Timeline 分頁；編號 2 與橘色外框標示步驟長條，淺色為排隊等待、實心為最後一次執行。](../../images/user-guide/ug-08-timeline.excalidraw.svg)

3. 將游標移到長條上方，查看排定時間、開始與結束時間、嘗試次數與總耗時。

4. 若步驟密集，在時間軸區域按住滑鼠拖曳選取範圍以放大檢視。按住 Ctrl（或 ⌘）並捲動滑鼠滾輪，會以指標為中心縮放；按住 Shift 並捲動則左右平移。

5. 若流程包含 Event Groups，點選 **Expand groups** 或 **Collapse groups** 展開或收合群組列。

6. 點選任一步驟長條，開啟右側步驟面板檢視輸入、輸出與失敗細節。

## 結果

- 你可以一眼區分耗時是卡在「等待 Worker 領取（淺色長條過長）」還是「Activity 本身執行慢（實心長條過長）」。
- 並行步驟會垂直對齊在相同時間軸上，方便判讀整體關鍵路徑。

## 出問題時

| 情況                            | 原因與處理方式                                                                               |
| ------------------------------- | -------------------------------------------------------------------------------------------- |
| 淺色長條很長、實心長條很短      | 通常是 Task Queue 積壓或 Activity 重試多次；點選長條確認嘗試次數與上次失敗                   |
| 放大後想回到完整時間範圍        | 點選時間軸工具列的 **Whole run** 恢復全覽                                                    |
| 看不到超過 5,000 筆事件後的步驟 | **Timeline** 與 **Steps** 共用 `/graph` 回應（5,000 事件上限）；完整紀錄請開 Temporal Web UI |

上一篇：[7. 查看流程進度與失敗步驟](07-inspect-progress-and-failures.md) ｜ 下一篇：[9. 查看迴圈與分組（Event Groups）](09-inspect-event-groups.md)
