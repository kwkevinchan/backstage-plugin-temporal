# 程式導讀 14：Zigflow 模組

[English](../../code-tour/14-module-zigflow.md) | 繁體中文

- **涵蓋路徑**：
  - `plugins/temporal-backend-module-zigflow/src/module.ts`
  - `plugins/temporal-backend-module-zigflow/src/router.ts`
  - `plugins/temporal-backend-module-zigflow/src/service/definition.ts`
  - `plugins/temporal-backend-module-zigflow/src/service/definitionTarget.ts`
  - `plugins/temporal-backend-module-zigflow/src/service/definitionAllow.ts`
  - `plugins/temporal-backend-module-zigflow/src/service/definitionFile.ts`
  - `plugins/temporal-backend-module-zigflow/src/service/definitionYaml.ts`
  - `plugins/temporal-module-zigflow/src/plugin.ts`
  - `plugins/temporal-module-zigflow/src/alpha.tsx`
  - `plugins/temporal-module-zigflow/src/components/definition/`
- **對照 commit**：`5284fd2`
- **讀法等級**：`line-by-line`（逐行讀）

## 問題

Zigflow 前後端模組怎麼安全讀取 YAML 定義檔、排版定義圖並疊加即時執行狀態？

## 結論

Zigflow 模組在不耦合 `temporal-backend` 內部實作的前提下，為 Serverless Workflow YAML 定義提供 **Definition** 分頁。

- **沙盒後端路由**：`temporalModuleZigflow` 在 `pluginId: 'temporal'` 掛載 `GET /entities/:kind/:namespace/:name/definition`，經 `temporalAccessServiceRef` 授權。
- **目標與檔案防線**：`resolveDefinitionTarget` 與 `compileAllowRule` 僅對 `http(s)` 網址套用白名單，且預設關閉 `file:` 位置（`readFileLocations: false`）。`readFileLimited` 阻擋符號連結競態（`O_NOFOLLOW`）與路徑穿越。
- **上限保護 YAML 解析**：`parseDefinition` 限制 alias（20）、深度（64）與膨脹率（4 倍），解析失敗時由 `DefinitionReader.read` 省略原始 `content`。
- **定義圖與即時疊圖**：`DefinitionContent` 透過 `temporal/ui` 由上而下排版任務，再以選定 Run 的狀態上色。

## 敘述

工程師在指向 Serverless Workflow YAML 的 `TemporalWorkflow` 實體打開 **Definition** 分頁。前端呼叫 `GET /api/temporal/entities/.../definition`。Zigflow 後端先經 `temporalAccessServiceRef` 驗證 `temporal.workflow.read`，再由 `resolveDefinitionTarget` 檢查目標（僅對 `http(s)` 網址比對 `temporal.definitions.allow`，且 `file:` 位置需設定 `readFileLocations: true`）。網址讀取受並發、頻率、快取與大小上限保護，本機讀檔則受大小與符號連結檢查保護。讀取完成後再安全解析 YAML。前端由 `buildDefinitionGraph` 由上而下排版任務，並由 `overlayRun` 將選定執行的步驟狀態疊加到節點上。

## 流程圖

![Zigflow 後端沙盒讀取 YAML 與前端定義圖及即時狀態疊圖流程](../images/code-tour-14-module-zigflow.excalidraw.svg)

## 逐步解釋

1. **掛載定義路由並檢查讀取權限。**
   - **做什麼**：`temporalModuleZigflow` 經由 `createRouter` 在 `pluginId: 'temporal'` 掛載 `GET /entities/:kind/:namespace/:name/definition`，透過 `temporalAccessServiceRef` 檢查 `temporal.workflow.read`。
   - **為什麼**：不需匯入 `temporal-backend`，即可共用核心實體授權。
   - **在哪裡**：
     - `plugins/temporal-backend-module-zigflow/src/module.ts#temporalModuleZigflow`
     - `plugins/temporal-backend-module-zigflow/src/router.ts#createRouter`
2. **驗證定義檔目標路徑與網址白名單。**
   - **做什麼**：`resolveDefinitionTarget` 拒絕控制字元、編碼後的 `?`/`#`（`%3f`/`%23`）、反斜線、網址帳密、非 YAML 副檔名與跨 repo 相對路徑跳脫。它僅對 `http(s)` 網址比對 `temporal.definitions.allow`（`compileAllowRule`），且除非 `temporal.definitions.readFileLocations` 為 `true`（預設 `false`），否則拒絕 `file:` 位置。
   - **為什麼**：在接觸 `UrlReader` 或本機檔案系統前，先封鎖 SSRF、網址混淆、任意磁碟讀取與路徑穿越。
   - **在哪裡**：
     - `plugins/temporal-backend-module-zigflow/src/service/definitionTarget.ts#resolveDefinitionTarget`
     - `plugins/temporal-backend-module-zigflow/src/service/definitionAllow.ts#compileAllowRule`
     - `plugins/temporal-backend-module-zigflow/src/service/repoUrl.ts#parseRepoUrl`
3. **在網址與檔案系統上限內讀取定義檔。**
   - **做什麼**：`DefinitionReader` 僅對網址讀取套用並發上限（`DEFAULT_MAX_CONCURRENT_READS = 4`）、頻率上限（`DEFAULT_MAX_READS_PER_MINUTE = 120`）與快取，並限制檔案大小。本機讀檔（啟用 `readFileLocations` 時）透過 `readFileLimited` 檢查 `realpath`、以 `O_NOFOLLOW` 開檔並比對裝置與 inode。
   - **為什麼**：避免遠端網址讀取耗盡資源，同時防禦符號連結 TOCTOU 競態與任意檔案外洩。
   - **在哪裡**：
     - `plugins/temporal-backend-module-zigflow/src/service/definition.ts#DefinitionReader`
     - `plugins/temporal-backend-module-zigflow/src/service/definitionFile.ts#readFileLimited`
4. **在資源上限內解析 YAML。**
   - **做什麼**：`parseDefinition` 將 alias 上限設為 `MAX_ALIAS_COUNT`（20）、巢狀深度上限設為 64、膨脹倍率設為 4 倍。無效定義時，由 `DefinitionReader.read` 從回應省略原始 `content`。
   - **為什麼**：防禦 YAML 炸彈，且不把未通過驗證的原始內容回傳前端。
   - **在哪裡**：
     - `plugins/temporal-backend-module-zigflow/src/service/definitionYaml.ts#parseDefinition`
     - `plugins/temporal-backend-module-zigflow/src/service/definitionYaml.ts#MAX_ALIAS_COUNT`
     - `plugins/temporal-backend-module-zigflow/src/service/definition.ts#DefinitionReader`
5. **將傳輸層注入 Definition 分頁。**
   - **做什麼**：`EntityTemporalDefinitionContentPage`（舊系統 `EntityTemporalDefinitionContent` 或 `./alpha` `temporalDefinitionContent`）建立 `DefinitionClient`，以 `DefinitionSource` prop 注入 `DefinitionContent`。
   - **為什麼**：讓顯示元件與 HTTP 傳輸解耦，符合測試與 dependency-cruiser 規則。
   - **在哪裡**：
     - `plugins/temporal-module-zigflow/src/plugin.ts#EntityTemporalDefinitionContent`
     - `plugins/temporal-module-zigflow/src/alpha.tsx#temporalDefinitionContent`
     - `plugins/temporal-module-zigflow/src/components/definition/DefinitionContentPage.tsx#EntityTemporalDefinitionContentPage`
6. **建立並由上而下排版定義圖。**
   - **做什麼**：`buildDefinitionGraph` 將 Serverless Workflow 任務轉成節點與邊（`next`、`loop`、`error`、`jump`）。`DefinitionGraph` 呼叫 `temporal/ui` 的 `layoutSteps`（TB）與 `GraphCanvas`，捕捉 `RangeError` 確保 `YamlView` 仍可使用。
   - **為什麼**：重用核心畫布，且在超大定義無法排版時保留 YAML 閱讀功能。
   - **在哪裡**：
     - `plugins/temporal-module-zigflow/src/components/definition/dslGraph.ts#buildDefinitionGraph`
     - `plugins/temporal-module-zigflow/src/components/definition/DefinitionGraph.tsx#DefinitionGraph`
     - `plugins/temporal-module-zigflow/src/components/definition/YamlView.tsx#YamlView`
     - `plugins/temporal/src/ui.ts#layoutSteps`
7. **把即時執行狀態疊加到定義任務。**
   - **做什麼**：`DefinitionContent` 透過 `temporalApiRef` 抓取近期執行與選定 Run 的流程圖。`taskIdentities` 建立確定性任務對應（略過同名歧義），`overlayRun` 為節點上色並在歷史截斷時將未對應任務標為 `Unknown`。
   - **為什麼**：讓靜態 YAML 定義直接對應即時執行進度，且不在同名任務上亂猜。
   - **在哪裡**：
     - `plugins/temporal-module-zigflow/src/components/definition/DefinitionContent.tsx#DefinitionContent`
     - `plugins/temporal-module-zigflow/src/components/definition/overlay.ts#taskIdentities`
     - `plugins/temporal-module-zigflow/src/components/definition/overlay.ts#overlayRun`

## 規則表

| 規則                                                                                                | 守住它的測試                                                                                                                                                                                                                    |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Zigflow 拒絕 `%3f`/`%23`、強制網址白名單、`realpath`/`O_NOFOLLOW`、限流與 YAML `RangeError` 上限    | `plugins/temporal-backend-module-zigflow/src/service/definition.test.ts`、`plugins/temporal-backend-module-zigflow/src/service/definitionYaml.rangeError.test.ts`、`plugins/temporal-backend-module-zigflow/src/router.test.ts` |
| `DefinitionGraph` 捕捉 `layoutSteps` 拋出的 `RangeError`，且 TB 座標符合 `definitionLayoutBaseline` | `plugins/temporal-module-zigflow/src/components/definition/DefinitionGraph.test.tsx`、`plugins/temporal-module-zigflow/src/components/definition/definition.test.ts`                                                            |
| Zigflow UI 元件由 prop 接收 `DefinitionSource`，不自行建立 client                                   | `.dependency-cruiser.cjs`（`yarn lint:deps`）、`plugins/temporal-module-zigflow/src/components/definition/DefinitionContent.test.tsx`                                                                                           |
| 新前端系統進入點註冊 `entity-content:temporal/definition`                                           | `plugins/temporal-module-zigflow/src/alpha.test.tsx`                                                                                                                                                                            |

## 延伸

- [名詞表](../glossary.md)
- [程式導讀 9：選用模組總覽](09-modules.md)
- [程式導讀 5：安全邊界](05-security.md)
- [程式導讀 7：流程圖排版](07-graph-layout.md)
- [任務 15：檢視 YAML 流程定義](../user-guide/15-view-yaml-definition.md)
