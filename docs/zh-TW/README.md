# 文件

[English](../README.md) | 繁體中文

這幾篇文件說明外掛做了什麼、為什麼這樣設計。[參考手冊](../reference/README.md)（英文）收錄所有設定鍵、權限表、操作控制、安全與畫面細節。設定鍵另有中文版的[設定參考](reference/configuration.md)。[根目錄的 README](../../README.md) 提供簡介、套件表與快速安裝。這些文件用連結指過去，不重複內容。

| 文件                                                        | 什麼時候讀                                                                                                                   | 給誰看                       |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| [設定參考（`app-config.yaml`）](reference/configuration.md) | 要查所有 `temporal:` 設定鍵、預設值、認證、External Storage、實體與標註。                                                    | 平台工程師、所有人           |
| [參考手冊](../reference/README.md)                          | 要查權限表、操作控制、安全界線或畫面細節（英文）。                                                                           | 平台工程師、所有人           |
| [名詞表](glossary.md)                                       | 想確認某個 Temporal、Backstage、外掛或程式名詞的統一寫法與意思。                                                             | 所有人                       |
| [Temporal 入門](temporal-primer.md)                         | 沒用過 Temporal，或想在打開外掛前先熟悉名詞。                                                                                | 第一次接觸 Temporal 的人     |
| [從 Temporal 概念到外掛](concepts-to-plugin.md)             | 知道某個 Temporal 概念，想找它在哪個畫面、哪個設定，或想知道外掛自己加了什麼。                                               | 所有人                       |
| [運作方式](how-it-works.md)                                 | 想順著一個請求從瀏覽器走到 Temporal，或看一次從 Scaffolder 啟動到決定的過程，並知道權限檢查和稽核紀錄發生在哪裡。            | 安裝或擴充外掛的平台工程師   |
| [架構](architecture.md)                                     | 要決定裝哪些套件、寫後端模組或權限政策，或要參與開發。                                                                       | 平台工程師、貢獻者           |
| [程式導讀](code-tour/README.md)                             | 想從 10 個視角讀懂整套程式，每頁附 `path#symbol` 流程圖與規則表。                                                            | 貢獻者、審查者               |
| [外掛和 Temporal Web UI](compared-to-temporal-ui.md)        | 想知道還需不需要 Temporal Web UI，或某件事該用哪一個。                                                                       | 所有人                       |
| [流程和 catalog 的對應](catalog-model.md)                   | 想知道為什麼 execution 不是 catalog 實體、流程怎麼對到實體、誰可以宣告。                                                     | 平台工程師、catalog 的維護者 |
| [公開介面](public-interfaces.md)                            | 要安裝外掛、寫模組擴充它、或從別的程式呼叫它，想知道哪些介面可以依賴，並看範例。                                             | 對接的開發者、模組作者       |
| [可觀測性](observability.md)                                | 想看指標表，或想知道如何用 OpenTelemetry auto-instrumentation 啟用 tracing。                                                 | 安裝外掛的平台工程師         |
| [使用手冊](user-guide/README.md)                            | 想按任務一步一步安裝、設定、操作流程、設定 Codec Server 解密、審核待簽核流程、串接 Keycloak RBAC 或排解問題（20 個任務頁）。 | 所有人                       |
| [導覽](walkthrough.md)                                      | 想用本版本庫的範例 Worker，在自己的機器上把每個畫面和操作走一遍。                                                            | 所有人；約兩小時             |

第一次閱讀的建議順序：入門、概念對照，再做導覽。要修改或擴充外掛前，先讀「運作方式」和「架構」。要在它之上開發前，先讀「公開介面」。

圖是 [`images/`](images/) 裡的 SVG 檔。截圖和英文版共用（在 [`../images/`](../images/)）。畫面上的文字是英文，所以文件裡提到的畫面文字保留英文原文。
