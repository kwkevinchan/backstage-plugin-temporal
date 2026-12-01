# 15. 查看 YAML 流程定義與執行狀態（Zigflow）

[English](../../user-guide/15-view-yaml-definition.md) | 繁體中文

## 你要做的事

在 `TemporalWorkflow` 實體的 **Definition** 分頁並排檢視 Serverless Workflow YAML 定義與流程圖，並疊加實際執行的步驟狀態。

## 前提

- 後端已安裝 `@kwkevinchan/backstage-plugin-temporal-backend-module-zigflow`，前端已安裝 `@kwkevinchan/backstage-plugin-temporal-module-zigflow`（見[任務 4](04-install-optional-modules.md)）。
- 目標 `TemporalWorkflow` 實體已在 `spec.definition` 指定 `.yaml` 或 `.yml` 定義檔來源，且遠端網址符合 `temporal.definitions.allow`。
- 具備該實體的 `temporal.workflow.read` 權限。
- 設定與安全限制見 [Workflow definitions](../../reference/screens-and-features.md#workflow-definitions)。
- 流程定義名詞見[名詞表 — message、handler、definition](../glossary.md#messagehandlerdefinition)。

## 步驟

1. 在 Backstage **Catalog** 開啟以 YAML 定義的 `TemporalWorkflow` 實體（在本機試用環境中為 **Example YAML order workflow**）。

2. 點選 **Definition** 分頁，檢視左側 YAML 與右側流程圖。上方會標示檔名、檔案大小與 task 數量。

<!-- screenshot-id: ug-15-definition -->

![Example YAML order workflow 的 Definition 分頁。編號 2 標示左側 YAML；編號 3 標示右側流程圖。](../../images/user-guide/ug-15-definition.excalidraw.svg)

3. 點選右側流程圖的方塊，左側 YAML 會捲動並標亮對應區塊。點選左側任一行 YAML，右側會選中最內層 task。

4. 點選右上角的 **Show a run** 下拉選單，挑選一筆最近的執行（例如 `Completed · example-yaml-order-…` 或 `Failed · example-yaml-unpaid-…`）。

<!-- screenshot-id: ug-15-definition-run -->

![同一分頁疊加 Completed 執行。編號 4 標示 Show a run 下拉選單；編號 5 標示 Open the run。任務方塊依結果著色並顯示執行次數。](../../images/user-guide/ug-15-definition-run.excalidraw.svg)

5. 檢視各任務方塊的上色狀態與執行次數。點選 **Open the run** 前往該次執行的詳細頁。

## 結果

- 你可以對照原始 YAML 定義與實際執行結果，快速看出哪個分支被執行、哪個任務重試或失敗。
- 若目標 `TemporalWorkflow` 實體是用程式碼而非 YAML 定義，**Definition** 分頁會顯示 `This workflow is written in code` 並提供 **View the file** 連結。

## 出問題時

| 情況                            | 原因與處理方式                                                                                |
| ------------------------------- | --------------------------------------------------------------------------------------------- |
| 分頁提示後端未提供流程定義      | 確認 `temporal-backend-module-zigflow` 已安裝在與 `temporal-backend` 相同的後端               |
| 無法讀取遠端或本機 YAML 檔案    | 遠端網址須符合 `temporal.definitions.allow`；`file:` 目標必須位於實體檔同資料夾內且為一般檔案 |
| YAML 有語法錯誤時畫面不顯示內容 | 基於安全考量，解析失敗或超過限制的定義檔只回報錯誤，不回傳原始文字                            |
| 流程圖過大無法排版              | `DefinitionGraph` 會捕捉排版上限錯誤並保留左側 YAML 檢視可用                                  |

上一篇：[14. 用軟體範本啟動流程（Scaffolder）](14-start-from-template.md) ｜ 下一篇：[16. 看不到資料時：權限不足、無法解碼的 Payload、External Storage](16-troubleshoot-missing-data.md)
