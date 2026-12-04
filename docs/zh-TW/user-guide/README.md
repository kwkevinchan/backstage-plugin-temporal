# 使用手冊

[English](../../user-guide/README.md) | 繁體中文

這份使用手冊以「一頁一個任務」的方式組織，涵蓋安裝設定、日常操作與疑難排解。名詞寫法統一以[名詞表](../glossary.md)為準，完整設定鍵與權限表見[根目錄 README](../../../README.md)。

## 開始

| #   | 任務                                                                                         | 對象       |
| --- | -------------------------------------------------------------------------------------------- | ---------- |
| 0   | [在本機試用](00-try-locally.md)                                                              | 所有人     |
| 1   | [安裝後端與前端，連線到 Temporal](01-install-and-connect.md)                                 | 平台工程師 |
| 2   | [把流程對應到 catalog 實體](02-map-workflows-to-entities.md)                                 | 平台工程師 |
| 3   | [設定權限與開啟操作按鈕](03-configure-permissions-and-controls.md)                           | 平台工程師 |
| 4   | [安裝選用模組：Approvals、LLM、Zigflow、Scaffolder、Actions](04-install-optional-modules.md) | 平台工程師 |

## 日常操作

| #   | 任務                                                                                         | 對象       |
| --- | -------------------------------------------------------------------------------------------- | ---------- |
| 5   | [畫面導覽：外掛出現在哪裡](05-screen-tour.md)                                                | 所有人     |
| 6   | [找到一筆流程執行](06-find-a-workflow.md)                                                    | 所有人     |
| 7   | [查看流程進度與失敗步驟](07-inspect-progress-and-failures.md)                                | 所有人     |
| 8   | [用時間軸查看耗時分布（Timeline）](08-inspect-timeline.md)                                   | 所有人     |
| 9   | [查看迴圈與分組（Event Groups）](09-inspect-event-groups.md)                                 | 所有人     |
| 10  | [送出 Signal、Update、Query 或完成核准](10-send-signal-update-query.md)                      | 開發與維運 |
| 11  | [取消、終止、暫停／恢復與重跑流程](11-cancel-terminate-pause-rerun.md)                       | 開發與維運 |
| 12  | [管理排程（Schedules）](12-manage-schedules.md)                                              | 開發與維運 |
| 13  | [查看 AI 流程的模型與工具呼叫](13-inspect-llm-calls.md)                                      | AI 開發者  |
| 14  | [用軟體範本啟動流程（Scaffolder）](14-start-from-template.md)                                | 開發者     |
| 15  | [查看 YAML 流程定義與執行狀態（Zigflow）](15-view-yaml-definition.md)                        | 開發者     |
| 17  | [設定瀏覽器端 Codec Server 解密加密 Payload](17-configure-codec-server.md)                   | 平台工程師 |
| 18  | [在 `/temporal-approvals` 審核與簽核流程](18-approve-workflows.md)                           | 簽核與維運 |
| 19  | [使用 Keycloak 與 Backstage RBAC 設定 Temporal 審核角色](19-configure-rbac-with-keycloak.md) | 平台工程師 |

## 疑難排解

| #   | 任務                                                                                            | 對象   |
| --- | ----------------------------------------------------------------------------------------------- | ------ |
| 16  | [看不到資料時：權限不足、無法解碼的 Payload、External Storage](16-troubleshoot-missing-data.md) | 所有人 |

回到[文件索引](../README.md)。
