# 14. 用軟體範本啟動流程（Scaffolder）

[English](../../user-guide/14-start-from-template.md) | 繁體中文

## 你要做的事

透過 Backstage **Create** 頁面執行包含 Temporal action 的軟體範本，挑選流程、啟動執行並追蹤結果。

## 前提

- 後端已安裝 `@kwkevinchan/backstage-plugin-scaffolder-backend-module-temporal`，前端已安裝 `@kwkevinchan/backstage-plugin-scaffolder-module-temporal`（見[任務 4](04-install-optional-modules.md)）。
- 執行範本的使用者具備目標實體的 `temporal.workflow.start`（及送訊號／更新所需）權限，且 `temporal.control.enabled` 未設為 `false`。
- 四個範本 action 的輸入輸出規格見 [Templates (Scaffolder)](../../reference/screens-and-features.md#templates-scaffolder) 與[公開介面](../public-interfaces.md#scaffolder)。
- Scaffolder 與 catalog 名詞見[名詞表 — Backstage 的名詞](../glossary.md#backstage-的名詞)。

## 步驟

1. 在 Backstage 左側導覽列開啟 **Create**，點選整合 Temporal 的軟體範本（點選 **Choose**）。

2. 在 **TemporalWorkflowPicker** 欄位點選目標流程。欄位的值是 Workflow ID，供後續 `temporal:workflow:signal`、`temporal:workflow:update` 或 `temporal:workflow:wait` 使用。

<!-- screenshot-id: ug-14-scaffolder-picker -->

3. 填入其餘範本參數，點選 **Review** 確認輸入無誤後點選 **Create** 開始執行範本任務。

4. 在任務執行頁觀察每個步驟的進度：
   - `temporal:workflow:start` 會以你的使用者身分呼叫 Temporal 後端啟動流程。
   - `temporal:workflow:wait` 會持續輪詢狀態（若設了 `untilSearchAttribute`，會在該屬性條件成立或流程結束時返回）。
   - `temporal:workflow:signal` 與 `temporal:workflow:update` 會對指定執行送出訊息。

<!-- screenshot-id: ug-14-scaffolder-task -->

5. 等待任務完成。若範本輸出同源 Temporal 流程連結（`temporal:workflow:start` 產生的 `workflowUrl`），`@kwkevinchan/backstage-plugin-scaffolder-module-temporal` 會自動跳轉。跳轉會以 `replace` 方式開啟該筆 Workflow Execution 詳細頁。重新開啟已完成的任務網址則會留在 Scaffolder 任務頁。

## 結果

- 範本動作以登入使用者身分（`onBehalfOf`）呼叫 `/api/temporal`。後端套用與頁面相同的權限檢查與稽核紀錄。
- 即使流程處於 `Paused` 狀態，`temporal:workflow:wait` 也會繼續等待而不會誤判流程已結束。
- 新前端系統安裝 `@kwkevinchan/backstage-plugin-scaffolder-module-temporal/alpha` 即自動啟用跳轉。舊前端系統可在 `ScaffolderPage` 傳入 `TemplateOutputsComponent={TemporalTemplateOutputs}`。

## 出問題時

| 情況                                  | 原因與處理方式                                                                                                       |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 表單看不到 `TemporalWorkflowPicker`   | 確認前端已註冊 `scaffolder-module-temporal`                                                                          |
| 啟動步驟失敗並提示控制功能已關閉      | 目標 Temporal 後端的 `temporal.control.enabled` 為 `false`                                                           |
| 任務失敗回傳 `NotAllowedError` 或 403 | 確認使用者具備目標實體的 `temporal.workflow.start` 與 `read` 權限；自動化服務主體預設被拒絕寫入                      |
| `temporal:workflow:wait` 逾時失敗     | 檢查流程是否卡在等待 Worker 或等待人工 Signal，並確認範本步驟的 `timeoutSeconds` 設定                                |
| 任務完成後沒有自動跳轉                | 跳轉只接受同源 `/temporal/...` 連結；若 `app.baseUrl` 與瀏覽器網址不同源（例如反向代理），會安全停留在原本的輸出頁。 |

上一篇：[13. 查看 AI 流程的模型與工具呼叫](13-inspect-llm-calls.md) ｜ 下一篇：[15. 查看 YAML 流程定義與執行狀態（Zigflow）](15-view-yaml-definition.md)
