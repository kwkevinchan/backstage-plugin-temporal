# 1. 安裝後端與前端，連線到 Temporal

[English](../../user-guide/01-install-and-connect.md) | 繁體中文

## 你要做的事

在 Backstage 後端與前端安裝核心 Temporal 外掛，並設定連線到你的 Temporal Service。

## 前提

- Backstage 版本符合[相容性表](../../../README.md#compatibility)（Backstage 1.56、Node.js 22 或 24）。
- Backstage 後端已啟用 catalog 與權限框架。
- 已取得 Temporal Frontend 位址（例如 `localhost:7233` 或 Temporal Cloud 端點）與認證方式。
- 完整設定鍵與連線選項見 [Installation](../../../README.md#installation) 與 [Configuration](../../reference/configuration.md#configuration)。
- 伺服器與連線名詞見[名詞表 — 誰跟誰說話](../glossary.md#誰跟誰說話)。

## 步驟

1. 在後端套件加入核心後端外掛：

   ```sh
   yarn --cwd packages/backend add @kwkevinchan/backstage-plugin-temporal-backend
   ```

2. 在 `packages/backend/src/index.ts` 註冊後端外掛：

   ```ts
   backend.add(import('@kwkevinchan/backstage-plugin-temporal-backend'));
   ```

3. 在 `app-config.yaml` 加入連線與允許的 Namespace 設定（此處示範無驗證的本機伺服器）：

   ```yaml
   temporal:
     connection:
       address: ${TEMPORAL_ADDRESS}
       defaultNamespace: default
       namespaces:
         - default
     webUi:
       baseUrl: ${TEMPORAL_UI_URL}
   ```

4. 若連線到 Temporal Cloud 或受保護的叢集，在 `temporal.connection` 補上 TLS 與 API key：

   ```yaml
   temporal:
     connection:
       address: ${TEMPORAL_ADDRESS}
       tls: true
       auth:
         type: bearer
         token: ${TEMPORAL_API_KEY}
       defaultNamespace: my-ns.abcde
       namespaces:
         - my-ns.abcde
   ```

5. 在前端套件加入核心前端外掛：

   ```sh
   yarn --cwd packages/app add @kwkevinchan/backstage-plugin-temporal
   ```

6. 若使用**新前端系統**，在 `packages/app/src/App.tsx` 加入 `/alpha` 外掛：

   ```ts
   import temporalPlugin from '@kwkevinchan/backstage-plugin-temporal/alpha';

   export default createApp({
     features: [temporalPlugin],
   });
   ```

7. 若使用**舊前端系統**，在 `packages/app/src/App.tsx` 掛載 `/temporal` 路由，並在 `Root.tsx` 加入側邊欄項目。接著在 `EntityPage.tsx` 加入實體分頁與 `TemporalWorkflow` 實體頁：

   ```tsx
   // App.tsx
   import { TemporalPage } from '@kwkevinchan/backstage-plugin-temporal';

   <Route path="/temporal" element={<TemporalPage />} />;
   ```

   ```tsx
   // Root.tsx
   import AccountTreeIcon from '@material-ui/icons/AccountTree';

   <SidebarItem icon={AccountTreeIcon} to="temporal" text="Temporal" />;
   ```

   ```tsx
   // EntityPage.tsx
   import {
     EntityTemporalContent,
     isTemporalAvailable,
   } from '@kwkevinchan/backstage-plugin-temporal';

   <EntityLayout.Route
     path="/temporal"
     title="Temporal"
     if={isTemporalAvailable}
   >
     <EntityTemporalContent />
   </EntityLayout.Route>;
   ```

   ```tsx
   // EntityPage.tsx: a page for TemporalWorkflow entities
   import {
     EntityTemporalContent,
     EntityTemporalWorkflowSummaryCard,
     isTemporalWorkflowEntity,
   } from '@kwkevinchan/backstage-plugin-temporal';

   const temporalWorkflowPage = (
     <EntityLayout>
       <EntityLayout.Route path="/" title="Overview">
         <Grid container spacing={3}>
           <Grid item md={6} xs={12}>
             <EntityAboutCard />
           </Grid>
           <Grid item md={6} xs={12}>
             <EntityTemporalWorkflowSummaryCard />
           </Grid>
         </Grid>
       </EntityLayout.Route>
       <EntityLayout.Route path="/temporal" title="Temporal">
         <EntityTemporalContent />
       </EntityLayout.Route>
     </EntityLayout>
   );

   <EntitySwitch>
     <EntitySwitch.Case
       if={isTemporalWorkflowEntity}
       children={temporalWorkflowPage}
     />
     {/* ... */}
   </EntitySwitch>;
   ```

8. 啟動 Backstage 後端與前端，開啟側邊欄的 **Temporal** 頁面確認連線成功。

<!-- screenshot-id: ug-01-temporal-page -->

![側邊欄 Temporal 頁的 Workflows 分頁，列出 TemporalWorkflow 實體與執行次數。編號 8 標示側邊欄的 Temporal 連結。](../../images/user-guide/ug-01-temporal-page.excalidraw.svg)

## 語言

前端外掛內建英文與繁體中文（`zh-TW`）文字，你不用註冊。
外掛會翻譯說明、空狀態、錯誤與確認問句。下列文字維持英文：

- 按鈕、表頭與狀態值
- Temporal 名詞
- 審核通知

app 提供其他語言之前，Backstage 只顯示英文。語言代碼必須是 `zh-TW`。

### 新前端系統的語言設定

在 `app-config.yaml` 設定語言：

```yaml
app:
  extensions:
    - api:app/app-language:
        config:
          availableLanguages: [en, zh-TW]
          defaultLanguage: zh-TW
```

### 舊前端系統的語言設定

在 `packages/app/src/App.tsx` 設定語言：

```ts
const app = createApp({
  __experimentalTranslations: {
    availableLanguages: ['en', 'zh-TW'],
    defaultLanguage: 'zh-TW',
  },
  // ...
});
```

### 使用自己的文字

每個前端套件都從 `./alpha` 匯出自己的翻譯 ref，例如 `temporalTranslationRef`。
若你為某個 ref 註冊自己的 `zh-TW` 文字，它會整組取代該套件內建的文字。
Backstage 不會合併兩組文字。你沒寫的文字會顯示英文。

## 結果

- 後端在 `/api/temporal` 提供讀取、Query 與操作路由，並註冊 `TemporalWorkflow` catalog kind。
- 前端顯示 **Temporal** 獨立頁面，且已對應的 catalog 實體顯示 **Temporal** 分頁。
- 若後端沒有 catalog 外掛，catalog 模組會自動略過，不影響其餘路由啟動。

## 出問題時

| 情況                                                          | 原因與處理方式                                                                                                 |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| 頁面提示缺少 `@kwkevinchan/backstage-plugin-temporal-backend` | 確認後端已執行 `backend.add(...)` 並重新啟動後端                                                               |
| 回傳 503 且訊息為 `Temporal is not reachable`                 | 檢查 `temporal.connection.address`、防火牆與 `tls` 設定                                                        |
| 需要 mTLS 用戶端憑證                                          | 透過 `temporalServiceRef` 提供自訂 factory，見[公開介面](../public-interfaces.md#自己提供-temporalserviceref)  |
| catalog 拒收 `TemporalWorkflow` 實體                          | 在 `catalog.rules` 允許 `TemporalWorkflow`，拆開部署時將 `catalogModuleTemporalWorkflowKind` 裝到 catalog 後端 |

上一篇：[0. 在本機試用](00-try-locally.md) ｜ 下一篇：[2. 把流程對應到 catalog 實體](02-map-workflows-to-entities.md)
