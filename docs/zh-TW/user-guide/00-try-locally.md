# 0. 在本機試用

[English](../../user-guide/00-try-locally.md) | 繁體中文

## 你要做的事

在本機啟動 Temporal 開發伺服器、Backstage 開發 app 與範例 Worker，直接體驗所有畫面與操作。

## 前提

- 已安裝 Node.js 22 或 24，並透過 Corepack 啟用 Yarn 4。
- 已安裝 [Temporal CLI](https://docs.temporal.io/cli)（也可改用 Docker，見 [Development](../../../CONTRIBUTING.md#development)）。
- 建議先讀完[Temporal 入門](../temporal-primer.md)前半部，熟悉 Workflow Execution、Activity、Signal、Query、Update。
- 選用步驟（External Storage 與 Zigflow）需要本機 Docker。
- 核心名詞見[名詞表 — 流程本身](../glossary.md#流程本身)。

## 步驟

1. 安裝相依套件：

   ```sh
   corepack enable
   yarn install
   ```

2. 在第一個終端機啟動 Temporal 開發伺服器，並註冊三個 Search Attribute：

   ```sh
   temporal server start-dev \
     --search-attribute BackstageEntityRef=Keyword \
     --search-attribute BackstageInitiator=Keyword \
     --search-attribute ApprovalPending=Bool
   ```

3. 若想讓 **Open in Temporal UI** 連到本機 Web UI，先設定環境變數：

   ```sh
   export TEMPORAL_UI_URL=http://localhost:8233
   ```

4. 在第二個終端機啟動後端與舊前端系統開發 app（新前端系統改執行 `yarn start:next`）：

   ```sh
   yarn start
   ```

5. 用瀏覽器開啟 `http://localhost:3000`，點選 **Enter** 以 guest 身分登入。

6. 在第三個終端機啟動一批範例流程：

   ```sh
   yarn workspace example-worker start
   ```

7. 啟動常駐範例 Worker，讓 Signal、Update、Query 與新啟動的流程能持續推進：

   ```sh
   yarn workspace example-worker serve
   ```

8. 開啟 **Catalog**，點進 **Example orders service** 的 **Temporal** 分頁，檢視剛剛建立的範例流程。

<!-- screenshot-id: ug-00-entity-tab -->

![Example orders service 的 Temporal 分頁。編號 8 標示 Temporal 分頁；橘色外框標示 Workflow executions 清單。](../../images/user-guide/ug-00-entity-tab.excalidraw.svg)

9. 體驗完畢後，在各終端機按下 `Ctrl+C` 停止所有行程。

## 結果

- Temporal 開發伺服器監聽 `localhost:7233`，Web UI 位於 `http://localhost:8233`。
- Backstage 前端位於 `http://localhost:3000`，後端位於 `http://localhost:7007`（採 allow-all 權限政策）。
- **Example orders service** 的 **Temporal** 分頁列出成功、失敗、執行中、重試、子流程與 AI 範例執行。
- 完整的兩小時逐項練習路徑，可參考[導覽](../walkthrough.md)。

## 出問題時

| 情況                                 | 原因與處理方式                                                              |
| ------------------------------------ | --------------------------------------------------------------------------- |
| 頁面顯示 `Temporal is not reachable` | 確認步驟 2 的 `temporal server start-dev` 仍在執行，且監聽 `localhost:7233` |
| 清單看不到剛啟動的流程               | 確認步驟 6 已執行完成，且等待數秒讓 Visibility 索引更新                     |
| Update 或 Query 逾時回傳 503         | 確認步驟 7 的 `yarn workspace example-worker serve` 仍在執行                |
| **Open in Temporal UI** 連不到畫面   | 確認步驟 3 已在啟動 `yarn start` 的同一個終端機設定 `TEMPORAL_UI_URL`       |

下一篇：[1. 安裝後端與前端，連線到 Temporal](01-install-and-connect.md) ｜ 回到[使用手冊索引](README.md)
