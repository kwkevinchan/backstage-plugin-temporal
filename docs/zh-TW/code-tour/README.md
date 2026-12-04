# 程式導讀

[English](../../code-tour/README.md) | 繁體中文

這份程式導讀從 10 個視角拆解整套版本庫。每一頁回答一個問題，以單一具體情境搭配 SVG 流程圖逐步拆解，並列出不變條件與守住它的測試。

對照版本：`df66215`。用詞依循[名詞表](../glossary.md)。

| #   | 視角                                       | 這頁回答的問題                                                  | 讀法   |
| --- | ------------------------------------------ | --------------------------------------------------------------- | ------ |
| 1   | [套件地圖](01-map.md)                      | 13 個套件各從哪個檔案開始，誰可以匯入誰？                       | 讀結構 |
| 2   | [讀取請求](02-read-request.md)             | 一個讀取請求怎麼從路由走到 Temporal？                           | 讀結構 |
| 3   | [操作請求](03-operation-request.md)        | 一個操作請求怎麼檢查權限、找執行鏈、寫稽核？                    | 逐行讀 |
| 4   | [事件紀錄到流程圖](04-history-to-graph.md) | 事件紀錄怎麼變成流程圖和進度？                                  | 讀結構 |
| 5   | [安全邊界](05-security.md)                 | 一個請求在哪裡被擋下？                                          | 逐行讀 |
| 6   | [前端資料流](06-frontend-data.md)          | 一個頁面怎麼拿到資料、怎麼顯示錯誤？                            | 讀結構 |
| 7   | [流程圖排版](07-graph-layout.md)           | 一張流程圖怎麼排出來？                                          | 看行為 |
| 8   | [Catalog 對應](08-catalog.md)              | 流程怎麼算到 catalog 的實體名下？                               | 讀結構 |
| 9   | [選用模組](09-modules.md)                  | Approvals、Zigflow、Scaffolder、Actions、LLM 模組怎麼接到核心？ | 逐行讀 |
| 10  | [測試與 CI](10-tests-and-ci.md)            | 一個 PR 會被檢查什麼？                                          | 讀結構 |

所有頁面與流程圖裡的 `path#symbol` 引用都由 CI 的 `yarn check:docs`（`scripts/check-code-tour-refs.mjs`）驗證。模板與維護流程見 [`CONTRIBUTING.md`](../../../CONTRIBUTING.md#writing-docs)。
