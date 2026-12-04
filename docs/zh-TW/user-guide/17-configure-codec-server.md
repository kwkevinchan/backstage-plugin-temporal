# 17. 設定瀏覽器端 Codec Server 解密加密 Payload

[English](../../user-guide/17-configure-codec-server.md) | 繁體中文

## 你要做的事

設定瀏覽器端 Temporal Payload 解密，讓使用者能在 Backstage 內直接檢視加密的步驟輸入、輸出與 Query／Update 結果，同時不把任何解密金鑰交給 Backstage 後端。

## 前提

- 已有可從使用者瀏覽器連到的 [Temporal Codec Server](https://docs.temporal.io/codec-server)（`http://` 或 `https://` 網址）。
- 已安裝 `@kwkevinchan/backstage-plugin-temporal` 與 `@kwkevinchan/backstage-plugin-temporal-backend`（見[任務 1](01-install-and-connect.md)）。
- CORS、CSP 與憑證規則見[Payload 解密（Codec Server）](../reference/configuration.md#payload-解密codec-server)與[安全說明（英文）](../../reference/security.md)。
- Payload Codec 名詞見[名詞表 — 資料](../glossary.md#資料)。
- 想在開發環境試用時，執行 `yarn workspace example-worker codec`：它會在 `http://localhost:8888` 起一個 Codec Server（CORS 允許 `http://localhost:3000`），並啟動一筆加密的執行 `example-codec-…`。啟動 Backstage 時加上 `APP_CONFIG_temporal_codec_endpoint=http://localhost:8888`。這個 Codec Server 的金鑰是寫死的範例值，只供本機示範。

## 步驟

1. 在 `app-config.yaml` 加入 `temporal.codec`：

   ```yaml
   temporal:
     codec:
       endpoint: https://codec.example.com
       includeCredentials: true
   ```

   `temporal.codec.endpoint` 僅接受 `http:` 或 `https:` 網址。`temporal.codec.includeCredentials` 預設為 `true`，讓瀏覽器呼叫 Codec Server 時自動附帶 cookie 或 SSO 登入工作階段。

2. 在 Codec Server 針對 Backstage 前端來源設定 CORS：

   - `Access-Control-Allow-Origin`：填入 Backstage 前端的實際來源（例如 `https://backstage.example.com`）。當 `includeCredentials` 為 `true` 時，瀏覽器會拒絕 `*`。
   - `Access-Control-Allow-Credentials: true`（`includeCredentials: true` 時必填；若你的 Codec Server 不使用 cookie 且回應 `*`，請把 `temporal.codec.includeCredentials` 設為 `false`）。
   - `Access-Control-Allow-Methods`：`POST, OPTIONS`。
   - `Access-Control-Allow-Headers`：`Content-Type`（若覆寫 `temporalCodecApiRef` 送出額外認證標頭，也一併允許）。

3. 若 Backstage 站台收緊了 Content Security Policy，請把 Codec Server 來源加入 `backend.csp.connect-src`：

   ```yaml
   backend:
     csp:
       connect-src: ["'self'", 'http:', 'https:', 'https://codec.example.com']
   ```

4. _（選用）_ 若 Codec Server 需要自訂 Bearer Token 或標頭而非 cookie，請在前端 App 覆寫 `temporalCodecApiRef`。預設的 `TemporalCodecClient` 絕不會把 Backstage 的 `Authorization` token 傳給 Codec Server。

5. 打開一筆使用加密 Payload Codec（例如 `binary/encrypted`）的流程執行，點選步驟節點打開右側抽屜，或執行回傳加密內容的 Query／Update。

<!-- screenshot-id: ug-17-codec-decoded -->

![加密的 example-codec 執行中 reserveStock 的步驟面板。編號 5 標示瀏覽器透過 Codec Server 解密後的 Input 與 Output。](../../images/user-guide/ug-17-codec-decoded.excalidraw.svg)

## 結果

- Backstage 後端不持有解密金鑰，也不會解密加密 Payload。
- 打開加密步驟時，瀏覽器會先向 `GET /api/temporal/.../events/:eventId/payloads` 懶載入原始 base64 密文（限前 5,000 筆歷史事件內），再直接送至 `POST <endpoint>/decode` 解密。
- 加密的 Query 與 Update 結果會直接以回應內嵌的 `raw` 密文呼叫 Codec Server 解密。
- 解密後的明文只留在瀏覽器記憶體中。

## 出問題時

| 現象                             | 原因與排法                                                                                                                   |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| 瀏覽器主控台出現 CORS 錯誤       | 確認 `Access-Control-Allow-Origin` 與 Backstage 來源一致（`includeCredentials: true` 時不能為 `*`）並回傳 credentials 標頭。 |
| 請求被 CSP（`connect-src`）擋下  | 在 `app-config.yaml` 的 `backend.csp.connect-src` 加入 Codec Server 來源。                                                   |
| 步驟抽屜仍只顯示原始加密中繼資料 | 確認 `temporal.codec.endpoint` 為合法的 `http:` 或 `https:` 網址，且瀏覽器可直接連線。                                       |
| 步驟抽屜顯示 Codec 解密錯誤      | 檢查 Codec Server 是否回傳 401／403（缺少 cookie 或自訂 `temporalCodecApiRef` 標頭），或查無對應解密金鑰。                   |
| 超過第 5,000 筆事件無法解密      | 點選 **Open in Temporal UI** 前往 Temporal Web UI 檢視；懶載入原始密文端點最多掃描前 5,000 筆歷史事件。                      |

上一篇：[16. 看不到資料時：權限不足、無法解碼的 Payload、External Storage](16-troubleshoot-missing-data.md) ｜ 下一篇：[18. 在 `/temporal-approvals` 審核與簽核流程](18-approve-workflows.md)
