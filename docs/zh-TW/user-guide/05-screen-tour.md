# 5. 畫面導覽：外掛出現在哪裡

[English](../../user-guide/05-screen-tour.md) | 繁體中文

## 你要做的事

認識外掛在 Backstage 裡的四個主要畫面位置，知道該從哪個入口開始找資料。

## 前提

- 已登入 Backstage，並具備 `temporal.workflow.read` 或 `temporal.workflow.list` 權限。
- 畫面架構圖可對照[從 Temporal 概念到外掛](../concepts-to-plugin.md)與 [The Temporal page](../../../README.md#the-temporal-page)。

## 步驟

1. **實體 Temporal 分頁**：開啟任一已對應的實體，點選 **Temporal** 分頁。頁面顯示 **Workflow executions** 與 **Schedules**。

<!-- screenshot-id: ug-05-entity-tab -->

![元件的 Temporal 分頁：顯示 Workflow executions 清單與進度。](../../images/entity-tab.png)

2. **`TemporalWorkflow` 實體頁**：開啟任一 `TemporalWorkflow` 實體，檢視 **Workflow type** 卡片。卡片顯示 Namespace、Task Queue、Workflow Type、統計與 **Open in Temporal UI**。

<!-- screenshot-id: ug-05-workflow-entity -->

3. **獨立的 Temporal 頁**：從左側導覽列點選 **Temporal**（路徑 `/temporal`）。**Workflows** 分頁顯示流程類型總覽，**Executions** 分頁跨實體列出執行與排程。

<!-- screenshot-id: ug-05-temporal-page -->

4. **單一執行的詳細頁**：在任一清單點選一筆 Workflow Execution 進入詳細頁。下方分頁包含 **Steps**、**Timeline**、**Events**、**Event Groups** 與 **Details**。

<!-- screenshot-id: ug-05-workflow-detail -->

![失敗執行的詳細頁：上方是標頭與操作列，下方是步驟流程圖與右側步驟面板。](../../images/details-graph.png)

## 結果

- 你能區分「看單一實體的流程（實體 **Temporal** 分頁）」與「跨實體總覽（側邊欄 **Temporal** 頁）」。
- 你知道每個執行詳細頁都包含步驟圖、時間軸、事件紀錄與詳細屬性分頁。

## 出問題時

| 情況                         | 原因與處理方式                                                                                       |
| ---------------------------- | ---------------------------------------------------------------------------------------------------- |
| 側邊欄看不到 **Temporal** 頁 | 確認前端已註冊 `/temporal` 路由（或新前端系統已啟用 `page:temporal`）                                |
| **Temporal** 頁顯示沒有權限  | 跨實體清單需要 `temporal.workflow.list` 權限；若只有實體讀取權限，請改從實體的 **Temporal** 分頁進入 |
| 看不到 **Definition** 分頁   | 該分頁需要安裝 Zigflow 前後端模組，且只出現在 `TemporalWorkflow` 實體頁                              |

上一篇：[4. 安裝選用模組：LLM、Zigflow、Scaffolder、Actions](04-install-optional-modules.md) ｜ 下一篇：[6. 找到一筆流程執行](06-find-a-workflow.md)
