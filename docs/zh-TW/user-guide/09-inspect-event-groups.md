# 9. 查看迴圈與分組（Event Groups）

[English](../../user-guide/09-inspect-event-groups.md) | 繁體中文

## 你要做的事

在步驟圖、**Event Groups** 分頁與時間軸中展開或收合巢狀群組與迴圈輪次。

## 前提

- 流程執行於 Temporal Server 1.32 以上，且使用支援寫入 Event Groups 的 SDK（TypeScript SDK 1.23 以上）。
- Event Groups 為內建讀取功能，不需額外設定鍵。細節見 [Event groups](../../reference/screens-and-features.md#event-groups)。
- 步驟與群組名詞見[名詞表 — 流程裡的步驟](../glossary.md#流程裡的步驟)。

## 步驟

1. 開啟帶有 Event Groups 的流程執行詳細頁，停留在 **Steps** 分頁。

2. 在步驟流程圖中檢視群組外框。外層群組包住子群組，展開迴圈時每一輪上下堆疊顯示。

<!-- screenshot-id: ug-09-event-groups -->

![groupLoop 的步驟流程圖。編號 2 標示 Loop draft-review 外框，內含三輪 draft-review 子群組。](../../images/user-guide/ug-09-event-groups.excalidraw.svg)

3. 點選群組外框標題列，收合或展開該群組內的步驟與子群組。

4. 若已安裝選用 LLM 模組，觀察群組標題列上的累計 token 與呼叫統計摘要。

5. 切換到 **Event Groups** 分頁，瀏覽所有群組的名稱、狀態、步驟數與耗時。有裝 LLM 模組時另顯示 **Tokens** 欄位。

<!-- screenshot-id: ug-09-event-groups-tab -->

![同一筆執行的 Event Groups 分頁。編號 5 標示 Event Groups 分頁；橘色外框標示群組名稱、狀態、步驟數與耗時。](../../images/user-guide/ug-09-event-groups-tab.excalidraw.svg)

6. 切換到 **Timeline** 分頁，點選 **Expand groups** 或 **Collapse groups** 在時間軸上依群組檢視耗時。

## 結果

- 複雜的迴圈與多階段流程會依業務群組收斂成清楚的外框，不需在平面圖裡人工追數百個步驟。
- 某一輪中收到的 Signal 會顯示在該輪外框內、主線步驟下方。

## 出問題時

| 情況                           | 原因與處理方式                                                                        |
| ------------------------------ | ------------------------------------------------------------------------------------- |
| 畫面上看不到任何群組外框或分頁 | 確認 Temporal 伺服器為 1.32 以上、SDK 為 1.23 以上，且流程程式有呼叫 Event Groups API |
| 標頭顯示群組已截斷             | 事件紀錄超過 5,000 筆上限時 `eventGroupsTruncated` 為 `true`，僅呈現前段事件內的群組  |
| 群組上沒有顯示 **Tokens** 欄位 | 需同時安裝 `temporal-backend-module-llm` 與 `temporal-module-llm` 選用模組            |

上一篇：[8. 用時間軸查看耗時分布（Timeline）](08-inspect-timeline.md) ｜ 下一篇：[10. 送出 Signal、Update、Query 或完成核准](10-send-signal-update-query.md)
