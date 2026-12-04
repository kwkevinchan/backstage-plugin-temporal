# 程式導讀 10：測試與 CI

[English](../../code-tour/10-tests-and-ci.md) | 繁體中文

- **涵蓋路徑**：
  - `.github/workflows/ci.yml`
  - `yarn.config.cjs`
  - `.dependency-cruiser.cjs`
  - `scripts/check-boundaries.mjs`
  - `scripts/check-code-tour-refs.mjs`
  - `scripts/pin-backstage-release.mjs`
  - `scripts/event-group-graphs.mjs`
  - `plugins/temporal-backend/src/schema/openapi.test.ts`
  - `plugins/temporal-backend/src/schema/openapiReconciliation.test.ts`
  - `plugins/temporal-backend/src/__testUtils__/openapi.ts`
  - `playwright.config.ts`
  - `e2e-tests/`
- **對照 commit**：`df66215`
- **讀法等級**：`structure`（讀結構）

## 問題

一個 PR 會被檢查什麼？

## 結論

每個 PR 先經本機 git hook，再於 GitHub Actions 平行啟動 **Boundaries and secrets** 與 **Detect changes**（`changes`）。若只改到文件（`docs/**`、根目錄 `*.md`、`plugins/*/README.md`），**Verify (Backstage 1.56)** 只跑排版與文件引用檢查，並跳過 **Smoke (app)** 與 **Smoke (app-next)**。僅改動 `release.yml` 或 `.changeset/` 時，同樣以 `run_smoke=false` 略過 Smoke。若含程式或設定改動，**Verify** 會跑完整靜態檢查：13 套件約束、版本鎖定、schema、格式、導讀引用、測試圖與 OpenAPI。接著檢查型別、API report、ESLint、13 條分層規則、Jest、建置與 `TemporalTemplate` 範例轉置。後端路由測試還會即時比對 `openapi.yaml` 並雙向對帳無效請求處理。同時兩個 Smoke job 啟動真實 Temporal、RustFS 與 Zigflow 容器，跑 9 支主 Playwright 驗收，並在 `app` 加跑 `no-read` 權限測試（合計 10 支）。

## 敘述

貢獻者修改一個後端檔案並推送 PR。提交離開本機前，Husky hook 先檢查暫存區與提交訊息是否含本機路徑、金鑰或私人信箱。推上 GitHub 後，**Boundaries and secrets** 與 **Detect changes** 平行開跑。因偵測到程式碼改動（`docs_only=false`、`run_smoke=true`），接著扇出啟動 **Verify**、**Smoke (app)** 與 **Smoke (app-next)**。**Verify** 跑靜態約束、OpenAPI 對帳、13 套件 API report、分層 lint、Jest 與建置。同時兩個 Smoke job 起真實 Temporal、RustFS、Zigflow 與 Playwright，驗證新舊前端端對端正常。

## 流程圖

![本機 git hook 與四個平行 GitHub Actions CI job 流程](../images/code-tour-10-tests-and-ci.excalidraw.svg)

## 逐步解釋

1. **執行本機 Husky 邊界檢查。**
   - **做什麼**：`.husky/pre-commit` 跑 `check-boundaries.mjs --staged`（若有裝則加跑 `gitleaks`）。`commit-msg` 掃提交訊息。`pre-push` 掃 `merge-base..HEAD` 與 GitHub noreply 信箱。
   - **為什麼**：在進 git 歷史前即攔截本機路徑、機密與私人名稱。
   - **在哪裡**：`scripts/check-boundaries.mjs#RULES`
2. **執行 Job 1：`Boundaries and secrets`。**
   - **做什麼**：跑 `check-boundaries.test.mjs`、fixture 消毒與加密 codec 自測、`check-boundaries.mjs --tracked`、`--range BASE..HEAD` 與鎖定 commit SHA 的 `gitleaks-action`。
   - **為什麼**：不依賴本機 hook，在 CI 強制守住公開庫邊界。
   - **在哪裡**：
     - `.github/workflows/ci.yml#boundaries`
     - `scripts/check-boundaries.mjs#parseDenylist`
3. **執行 Job 2 靜態關卡：約束、schema、格式與導讀引用。**
   - **做什麼**：依序跑 `yarn install --immutable`、`yarn constraints`（13 套件分層）、`pin-backstage-release.mjs --check` 與 `repo fix --check --publish`。接著跑 `config:check --lax`、`prettier:check`、`yarn check:docs:selftest && yarn check:docs` 與 `sync:test-graphs:check`。
   - **為什麼**：提早攔截相依違規、過期測試圖、排版漂移與失效的文件 `path#symbol` 引用。
   - **在哪裡**：
     - `.github/workflows/ci.yml#verify`
     - `yarn.config.cjs#constraints`
     - `scripts/check-code-tour-refs.mjs#checkDocsRefs`
4. **執行 Job 2 合約關卡：OpenAPI、TypeScript、API report 與分層。**
   - **做什麼**：跑 `yarn lint:openapi`（嚴格 lint 與驗證）、`yarn tsc:full`、13 套件 `yarn build:api-reports:only --ci`、`repo lint` 與 `yarn lint:deps`（13 條 dependency-cruiser 規則）。
   - **為什麼**：確保公開 TypeScript 匯出、HTTP 合約與 clean architecture 邊界不會無聲漂移。
   - **在哪裡**：`.dependency-cruiser.cjs#forbidden`
5. **執行 Job 2 Jest 測試與即時 OpenAPI 驗證。**
   - **做什麼**：一般 PR 跑 `repo test --since origin/$BASE_REF --coverage`（動到共用設定或 fixture 時跑全量）。後端測試以 `withOpenApiValidation` 包裝每次回應，`openapi.test.ts` 比對路由與規格 1:1 對應。`openapiReconciliation.test.ts` 則比對規格與 Express 對無效輸入的判決。
   - **為什麼**：確保執行期回應、錯誤驗證與排版基準線與規格一致。
   - **在哪裡**：
     - `plugins/temporal-backend/src/__testUtils__/openapi.ts#withOpenApiValidation`
     - `plugins/temporal-backend/src/schema/openapi.test.ts#routesOf`
     - `plugins/temporal-backend/src/schema/openapiReconciliation.test.ts#createSpecApp`
6. **建置全部套件、驗證 `TemporalTemplate` 範例並確認工作樹乾淨。**
   - **做什麼**：跑 `yarn backstage-cli repo build --all` 與 `yarn check:examples:temporal-template`，並檢查 `git status --porcelain` 必須為空。
   - **為什麼**：確認所有發佈套件編譯無誤、範例範本轉置一致，且未遺漏未提交的自動產生檔案。
   - **在哪裡**：`.github/workflows/ci.yml#verify`
7. **執行 Job 3 與 Job 4：`Smoke (app)` 與 `Smoke (app-next)`。**
   - **做什麼**：啟動經 SHA-256 驗證的 Temporal CLI `1.10.1` 開發伺服器（含 3 個 Search Attribute）、RustFS S3、Zigflow `0.18.0-core` 與 `example-worker`。在舊前端與新前端各跑 9 支主 Playwright 驗收，`app` 另以 `TEMPORAL_E2E_POLICY=no-read` 跑第 10 支 `e2e-tests/no-read-policy.test.ts`。
   - **為什麼**：以真實服務驗證端對端流程、External Storage、Zigflow 與嚴格拒絕政策。
   - **在哪裡**：
     - `.github/workflows/ci.yml#e2e`
     - `playwright.config.ts#default`

## 規則表

| 規則                                                                     | 守住它的測試                                                                                                                                    |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 不得提交本機路徑、機密、私有 registry 或非 noreply 信箱                  | `scripts/check-boundaries.mjs` + `scripts/check-boundaries.test.mjs`、CI `Boundaries and secrets`                                               |
| 13 個發佈套件遵守三層相依且只依賴 `@temporalio/client`                   | `yarn.config.cjs#constraints`（`yarn constraints`）                                                                                             |
| 後端、前端與 Zigflow 遵守 13 條內部分層規則                              | `.dependency-cruiser.cjs`（`yarn lint:deps`）                                                                                                   |
| 名詞表與程式導讀的所有 `path#symbol` 引用與相對連結皆存在                | `scripts/check-code-tour-refs.mjs` + `scripts/check-code-tour-refs.test.mjs`（`yarn check:docs`）                                               |
| `openapi.yaml` 與掛載路由 1:1 對應、通過回應代理驗證且對無效輸入判決一致 | `yarn lint:openapi`、`plugins/temporal-backend/src/schema/openapi.test.ts`、`plugins/temporal-backend/src/schema/openapiReconciliation.test.ts` |
| 13 個發佈套件的 `@public`／`@alpha` 匯出與已提交 `report*.api.md` 一致   | `yarn build:api-reports:only --ci`                                                                                                              |
| 前端 `testGraphs/` 與目前後端 `buildWorkflowGraph` 輸出同步              | `yarn sync:test-graphs:check`（`scripts/event-group-graphs.mjs`）                                                                               |
| 無框 LR 與 Zigflow TB 座標符合提交的版面基準                             | `plugins/temporal/src/components/graph/eventGroups.test.ts`、`plugins/temporal-module-zigflow/src/components/definition/definition.test.ts`     |
| `temporal-common` 的 10 個權限與 `test-fixtures/permissions.json` 一致   | `plugins/temporal-common/src/permissions.test.ts`                                                                                               |
| 端對端流程與 `no-read` 政策在舊前端（`app`）與新前端（`app-next`）皆通過 | `e2e-tests/*.test.ts`、`e2e-tests/no-read-policy.test.ts`、CI `Smoke (app)` 與 `Smoke (app-next)`                                               |

## 延伸

- [名詞表](../glossary.md)
- [程式導讀 1：套件地圖](01-map.md)
- [程式導讀 5：安全邊界](05-security.md)
- [`CONTRIBUTING.md`](../../../CONTRIBUTING.md)
