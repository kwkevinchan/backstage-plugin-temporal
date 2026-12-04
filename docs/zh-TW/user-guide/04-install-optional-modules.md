# 4. 安裝選用模組：Approvals、LLM、Zigflow、Scaffolder、Actions

[English](../../user-guide/04-install-optional-modules.md) | 繁體中文

## 你要做的事

依團隊需求加裝選用的前後端模組。可啟用待簽核清單頁、AI 模型檢視、YAML 定義分頁、軟體範本整合或 AI 助理動作。

## 前提

- 已完成[安裝後端與前端](01-install-and-connect.md)。
- 每個後端模組與對應的前端模組須使用相同版本發佈的套件。
- 套件總覽見 [Packages](../../../README.md#packages) 與[公開介面](../public-interfaces.md#模組)。
- 外掛模組名詞見[名詞表 — 外掛自己的名詞](../glossary.md#外掛自己的名詞)。

## 步驟

1. **待簽核清單（`/temporal-approvals`）**：安裝前端模組（不需額外後端模組）：

   ```sh
   yarn --cwd packages/app add @kwkevinchan/backstage-plugin-temporal-module-approvals
   ```

   在新前端系統加入 `@kwkevinchan/backstage-plugin-temporal-module-approvals/alpha`。舊前端系統掛載 `<Route path="/temporal-approvals" element={<TemporalApprovalsPage />} />` 與側邊欄連結（首頁可選加 `TemporalPendingApprovalsCard`）。`spec.approval` 與 Search Attribute 設定見[任務 18](18-approve-workflows.md)。

2. **LLM 模型與工具呼叫檢視（實驗性）**：安裝後端與前端模組：

   ```sh
   yarn --cwd packages/backend add @kwkevinchan/backstage-plugin-temporal-backend-module-llm
   yarn --cwd packages/app add @kwkevinchan/backstage-plugin-temporal-module-llm
   ```

   在後端 `packages/backend/src/index.ts` 加入：

   ```ts
   backend.add(
     import('@kwkevinchan/backstage-plugin-temporal-backend-module-llm'),
   );
   ```

   在新前端系統加入 `@kwkevinchan/backstage-plugin-temporal-module-llm/alpha`（舊前端系統將 `temporalLlmStepExtension` 傳入 `stepExtensions` prop）。

3. **Zigflow YAML 定義分頁**：安裝後端與前端模組：

   ```sh
   yarn --cwd packages/backend add @kwkevinchan/backstage-plugin-temporal-backend-module-zigflow
   yarn --cwd packages/app add @kwkevinchan/backstage-plugin-temporal-module-zigflow
   ```

   在後端註冊模組，並在 `app-config.yaml` 設定讀取白名單 `temporal.definitions.allow`：

   ```ts
   backend.add(
     import('@kwkevinchan/backstage-plugin-temporal-backend-module-zigflow'),
   );
   ```

   ```yaml
   temporal:
     definitions:
       allow:
         - host: github.com
           paths:
             - /my-org/workflows/
   ```

   在新前端系統加入 `@kwkevinchan/backstage-plugin-temporal-module-zigflow/alpha`（舊前端系統於 `TemporalWorkflow` 實體頁掛載 `EntityTemporalDefinitionContent`）。

4. **Scaffolder 範本動作、流程選擇器與自動跳轉**：安裝後端與前端模組：

   ```sh
   yarn --cwd packages/backend add @kwkevinchan/backstage-plugin-scaffolder-backend-module-temporal
   yarn --cwd packages/app add @kwkevinchan/backstage-plugin-scaffolder-module-temporal
   ```

   在執行 Scaffolder 的後端加入：

   ```ts
   backend.add(
     import('@kwkevinchan/backstage-plugin-scaffolder-backend-module-temporal'),
   );
   ```

   在新前端系統加入 `@kwkevinchan/backstage-plugin-scaffolder-module-temporal/alpha`（同時啟用任務完成後自動跳轉至 Temporal 執行頁）。舊前端系統於 `ScaffolderFieldExtensions` 加入 `TemporalWorkflowPickerFieldExtension`，並在 `ScaffolderPage` 傳入 `TemplateOutputsComponent={TemporalTemplateOutputs}`。

5. **Actions registry（供 AI 助理與 MCP client 使用）**：在與核心外掛相同的後端安裝模組：

   ```sh
   yarn --cwd packages/backend add @kwkevinchan/backstage-plugin-temporal-backend-module-actions
   ```

   ```ts
   backend.add(
     import('@kwkevinchan/backstage-plugin-temporal-backend-module-actions'),
   );
   ```

6. 重新啟動後端與前端，確認各選用功能正常出現。

## 結果

- **Approvals 模組**：新增 `/temporal-approvals` 側邊欄頁面、簽核抽屜與選用的 `TemporalPendingApprovalsCard`。
- **LLM 模組**：官方 Temporal AI 整合步驟在步驟圖顯示模型卡片與工具虛線邊，點選開啟 **LLM** 面板。
- **Zigflow 模組**：`TemporalWorkflow` 實體顯示 **Definition** 分頁，並排呈現 YAML 與流程圖。
- **Scaffolder 模組**：範本可使用四個 `temporal:workflow:*` action、`TemporalWorkflowPicker` 欄位與零設定自動跳轉。
- **Actions 模組**：Backstage actions registry 註冊五個 `temporal:*` 動作，寫入動作預設拒絕非使用者服務主體。

## 出問題時

| 情況                                              | 原因與處理方式                                                                                         |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| LLM 步驟只顯示一般 Activity 方塊                  | 確認前後端兩個 LLM 模組都已安裝並註冊                                                                  |
| **Definition** 分頁提示後端未提供定義路由         | 確認 `temporal-backend-module-zigflow` 已安裝在與 `temporal-backend` 相同的後端                        |
| 讀取遠端 YAML 定義被拒                            | 檢查 `temporal.definitions.allow` 是否包含該 host 與路徑前綴                                           |
| MCP client 呼叫寫入 action 收到 `NotAllowedError` | 服務主體寫入預設關閉；請改用使用者 token，或明確評估後設定 `temporal.actions.allowServiceWrites: true` |

上一篇：[3. 設定權限與開啟操作按鈕](03-configure-permissions-and-controls.md) ｜ 下一篇：[5. 畫面導覽：外掛出現在哪裡](05-screen-tour.md)
