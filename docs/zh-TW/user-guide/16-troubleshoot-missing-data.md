# 16. 看不到資料時：權限不足、無法解碼的 Payload、External Storage

[English](../../user-guide/16-troubleshoot-missing-data.md) | 繁體中文

## 你要做的事

快速診斷為什麼頁面顯示空清單、權限錯誤、無法解碼的 Payload 或只看到 External Storage 位置。

## 前提

- 已登入 Backstage 並嘗試檢視某個實體或流程詳細頁。
- 相關參考文件：[Permissions](../../reference/permissions.md#permissions)、[Payloads the plugin cannot decode](../../reference/screens-and-features.md#payloads-the-plugin-cannot-decode)、[Large payloads (External Storage)](../../reference/configuration.md#large-payloads-external-storage)。
- Payload Codec 與 External Storage 見[名詞表 — 資料](../glossary.md#資料)。

## 步驟

1. **情況 A：收到 403 或 404（看不到流程或無法開啟詳細頁）**

   - 若從網址開啟流程收到 404，確認該流程是否屬於網址的 `entityRef`。共用 Namespace 時，無權限一律回 404 防止探測。
   - 若收到 403，請平台團隊確認帳號是否具備 `temporal.workflow.read` 或 `temporal.workflow.list` 權限。
   - 若完全看不到 **Temporal** 頁的內容，請確認 `temporal.connection.namespaces` 包含該 Namespace。

2. **情況 B：輸入或結果顯示無法解碼（Undecodable Payload）**
   - 點選步驟方塊開啟右側步驟面板。檢視畫面顯示的編碼名稱（例如 `binary/encrypted`）與位元組大小。
   - 後端不持有解密金鑰，也不執行自訂 Data Converter。若要在 Backstage 內直接檢視明文，請設定 `temporal.codec.endpoint` 啟用瀏覽器端解密（見[任務 17](17-configure-codec-server.md)）。你也可點選 **Open in Temporal UI**，在已連接 Codec Server 的 Web UI 檢視。

<!-- screenshot-id: ug-16-undecodable-payload -->

![無法解碼的 Start 步驟面板。編號 2 標示 Encrypted（binary/encrypted）編碼名稱、位元組大小與 encryption-key-id。](../../images/user-guide/ug-16-undecodable-payload.excalidraw.svg)

3. **情況 C：輸入或結果顯示 `Stored in External Storage`**
   - 點選步驟方塊，在右側面板檢視大小、物件位置（例如 `s3://bucket/key`）與 SHA-256 雜湊值。
   - 使用各欄位旁的複製按鈕複製位置或雜湊值。
   - 若已設定 `temporal.externalStorage.objectUrl`，點選 **Open** 前往自家主控台。由主控台權限決定是否可讀取物件。

<!-- screenshot-id: ug-16-external-storage -->

![buildReport 的步驟面板。編號 3 標示 Stored in External Storage、大小、s3:// 位置、SHA-256、複製按鈕與 Open 連結。](../../images/user-guide/ug-16-external-storage.excalidraw.svg)

## 結果

- 你能分辨「資料真的不存在／已過保留期限」、「缺乏權限」、「使用加密 Codec」與「Payload 存在 External Storage」四種情況。
- 你知道每一種情況該找平台團隊補權限、調整設定，或切到 Temporal Web UI／自家物件主控台檢視。

## 出問題時

| 情況                                                    | 原因與處理方式                                                                                    |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| 沒有看到 **Open** 連結在 External Storage 旁            | 平台團隊尚未設定 `temporal.externalStorage.objectUrl`；請先複製 `s3://` 位置手動查詢              |
| 頁面回傳 503 且訊息為 `Temporal did not answer in time` | Temporal 伺服器回應超過期限（讀取 10 秒、清單 15 秒）或觸發限流（`RESOURCE_EXHAUSTED`）；稍後重試 |
| 按 **Open in Temporal UI** 沒有出現或連結錯誤           | 請平台團隊確認 `app-config.yaml` 的 `temporal.webUi.baseUrl` 是否正確                             |

上一篇：[15. 查看 YAML 流程定義與執行狀態（Zigflow）](15-view-yaml-definition.md) ｜ 下一篇：[17. 設定瀏覽器端 Codec Server 解密加密 Payload](17-configure-codec-server.md)
