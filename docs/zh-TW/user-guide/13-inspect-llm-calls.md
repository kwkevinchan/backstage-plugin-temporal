# 13. 查看 AI 流程的模型與工具呼叫

[English](../../user-guide/13-inspect-llm-calls.md) | 繁體中文

## 你要做的事

在步驟圖與 **LLM** 面板檢視官方 Temporal AI 整合的模型呼叫、對話、思考過程、工具呼叫與 token 用量。

## 前提

- 後端已安裝 `@kwkevinchan/backstage-plugin-temporal-backend-module-llm`，前端已安裝 `@kwkevinchan/backstage-plugin-temporal-module-llm`（見[任務 4](04-install-optional-modules.md)）。
- 具備目標流程的讀取權限（與 `/graph` 相同，無需額外權限或設定鍵）。
- 支援的整合版本與限制見 [Model calls and tool calls](../../reference/screens-and-features.md#model-calls-and-tool-calls)。
- 模型與工具呼叫名詞見[名詞表 — 外掛自己的名詞](../glossary.md#外掛自己的名詞)。

## 步驟

1. 開啟使用官方 Temporal AI 整合的流程執行詳細頁（在本機試用環境中為 `example-agent-…` 或 `mixedAgentWorkflow`）。

2. 在 **Steps** 步驟圖中辨識模型呼叫與虛線工具方塊。模型方塊會顯示模型名稱、輸入輸出 token 數、耗時與工具數。

<!-- screenshot-id: ug-13-llm-graph -->

![agentWorkflow 的步驟流程圖。編號 2 標示模型呼叫方塊（token 與耗時）；編號 3 標示虛線連結的工具呼叫方塊。](../../images/user-guide/ug-13-llm-graph.excalidraw.svg)

3. 留意工具方塊上的連結圖示。沒有記錄 tool call ID 而透過推斷配對的步驟會標示 **Inferred link**。

4. 點選模型呼叫方塊開啟右側 **LLM** 面板。依序檢視 **Input**、**Thinking**、**Output**、**Tool calls**、**Usage** 與 **Details**。

<!-- screenshot-id: ug-13-llm-panel -->

![模型呼叫的 LLM 面板。編號 4 標示右側面板的 Input、展開的 Thinking、Output 與 Tool calls。](../../images/user-guide/ug-13-llm-panel.excalidraw.svg)

5. 在 **Tool calls** 點選 **Go to step →** 跳轉至該工具節點。在工具面板也可點連結回到對應的模型呼叫。

6. 若需原始資料，開啟面板上方的 **Raw JSON** 開關。各區塊右上角皆有複製按鈕。

7. 切換到 **Timeline** 分頁檢視模型與工具標記。若有 Event Groups，可在 **Event Groups** 分頁檢視 **Tokens** 欄位。

## 結果

- 你可以不改動任何 Worker 程式，就從既有 Event History 還原完整的 agent 對話、推論過程與工具呼叫鏈。
- 超過單段 50,000 字元或 200 筆訊息的長內容會在畫面截斷顯示，同時保留完整內容的複製按鈕。

## 出問題時

| 情況                                           | 原因與處理方式                                                                    |
| ---------------------------------------------- | --------------------------------------------------------------------------------- |
| 模型步驟只顯示為一般 Activity 方塊             | 確認前後端兩個 LLM 模組皆已安裝，且未啟用加密 Payload Codec（加密後無法解析）     |
| 點開面板提示缺少 `temporal-backend-module-llm` | 前端已裝 LLM 模組但後端未安裝對應模組；請於後端註冊 `temporal-backend-module-llm` |
| 模型面板缺少輸入或顯示 External Storage 位置   | 該筆模型呼叫的輸入或結果存在 External Storage，外掛不讀取外部物件內容             |
| 找不到超過 5,000 筆事件後的模型呼叫（404）     | `GET .../llm-calls/:eventId` 共用 5,000 事件讀取上限，請改至 Temporal Web UI 檢視 |

上一篇：[12. 管理排程（Schedules）](12-manage-schedules.md) ｜ 下一篇：[14. 用軟體範本啟動流程（Scaffolder）](14-start-from-template.md)
