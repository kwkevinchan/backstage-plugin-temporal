# 程式導讀 6：前端資料流

[English](../../code-tour/06-frontend-data.md) | 繁體中文

- **涵蓋路徑**：
  - `plugins/temporal/src/alpha.tsx`
  - `plugins/temporal/src/plugin.ts`
  - `plugins/temporal/src/api/TemporalClient.ts`
  - `plugins/temporal/src/api/TemporalCodecClient.ts`
  - `plugins/temporal-react/src/api.ts`
  - `plugins/temporal/src/components/useWorkflowData.ts`
  - `plugins/temporal/src/components/useDecodedPayloads.ts`
  - `plugins/temporal/src/components/feedback.tsx`
  - `plugins/temporal/src/components/detailState.ts`
  - `plugins/temporal/src/components/listState.ts`
  - `plugins/temporal/src/components/TemporalPage.tsx`
  - `plugins/temporal/src/components/WorkflowDetailPage.tsx`
- **對照 commit**：`df66215`
- **讀法等級**：`structure`（讀結構）

## 問題

一個頁面怎麼拿到資料、怎麼顯示錯誤？

## 結論

新舊前端系統掛載的是同一組頁面元件，統一透過 `temporalApiRef`（`TemporalClient`）存取後端，並透過 `temporalCodecApiRef`（`TemporalCodecClient`）與 `useDecodedPayload` 在瀏覽器端按需向選用 Codec Server 解碼加密 Payload。清單頁把篩選與分頁參數放在網址查詢字串，並將 Temporal 分頁憑據存在 `sessionStorage`。`TemporalClient` 把非 2xx 回應轉成 `ResponseError`（無錯誤 body 的 404 則標示缺少後端或關閉操作）。`ErrorAlert` 擷取後端固定錯誤訊息，且局部失敗時會保留既有資料與可用分頁。詳細頁 `useWorkflowData` 用 generation 丟棄過期回應，分頁可見時輪詢 `Running`／`Paused`，未變動圖快取至多 60 秒。

## 敘述

開發者在 Temporal 伺服器暫時無法連線、後端回傳 HTTP 503 時打開 Temporal 頁。預設的 **Workflows** 分頁仍會顯示從 catalog 讀出的 `TemporalWorkflow` 清單，只在表格上方呈現統計讀取失敗的警告橫幅。切到 **Executions** 分頁後，清單請求收到 503，畫面改顯示帶固定錯誤訊息的 `ErrorAlert`。待伺服器恢復並點開執行中流程後，`useWorkflowData` 依序抓取詳情與流程圖。分頁可見時每 10 秒自動更新，流程結束後停止輪詢。

## 流程圖

![前端抓取資料、網址狀態與 503 錯誤顯示流程](../images/code-tour-06-frontend-data.excalidraw.svg)

## 逐步解釋

1. **從新舊前端系統掛載共用頁面。**
   - **做什麼**：`alpha.tsx` 透過新前端系統 blueprint 註冊 `temporalApi`、`temporalCodecApi`、`temporalPage` 與 `temporalWorkflowExtensionsApi`；`plugin.ts` 綁定 `temporalApiRef` 與 `temporalCodecApiRef` 並以 `withControls` 包裝 `TemporalPageWithHeader`。兩者皆渲染 `TemporalPageContent`。
   - **為什麼**：兩套前端架構共用同一份資料流、Codec 解碼、控制按鈕與錯誤顯示邏輯。
   - **在哪裡**：
     - `plugins/temporal/src/alpha.tsx#TemporalControlActionBlueprint`
     - `plugins/temporal/src/plugin.ts#temporalPlugin`
     - `plugins/temporal/src/components/TemporalPage.tsx#TemporalPageContent`
2. **解析分頁與網址／session 狀態。**
   - **做什麼**：`TemporalPageContent` 將 `/` 導向 `WorkflowTypesList`（預設）或 `?tab=executions`（`AllWorkflowsList` + `SchedulesCard`），詳細網址導向 `WorkflowDetailPage`。`useWorkflowListState` 把篩選條件同步到網址（`replace: true`），將 `nextPageToken` 存於 `sessionStorage`。
   - **為什麼**：讓網址方便分享且不汙染瀏覽紀錄，也不把冗長分頁憑據塞進網址。
   - **在哪裡**：
     - `plugins/temporal/src/components/listState.ts#useWorkflowListState`
     - `plugins/temporal/src/components/WorkflowTypesList.tsx#WorkflowTypesList`
     - `plugins/temporal/src/components/AllWorkflowsList.tsx#AllWorkflowsList`
3. **透過 `TemporalClient` 發送請求並以 `TemporalCodecClient` 解碼 Payload。**
   - **做什麼**：`TemporalClient` 從 `discoveryApi` 取得 `'temporal'` 後端基址，使用 `temporal-common` 路徑建構器與 `fetchApi.fetch` 發請求。當畫面顯示無法解碼的 Payload 且設有 `temporal.codec.endpoint` 時，`useDecodedPayload` 向 `/events/:eventId/payloads` 抓取原始信封，再經由 `TemporalCodecClient` 直接傳給 Codec Server `/decode` 解密。
   - **為什麼**：集中處理後端身分憑證與路徑編碼，同時讓解密金鑰不進 Backstage 後端。
   - **在哪裡**：
     - `plugins/temporal-react/src/api.ts#temporalApiRef`
     - `plugins/temporal-react/src/api.ts#temporalCodecApiRef`
     - `plugins/temporal/src/api/TemporalClient.ts#TemporalClient`
     - `plugins/temporal/src/api/TemporalCodecClient.ts#TemporalCodecClient`
     - `plugins/temporal/src/components/useDecodedPayloads.ts#useDecodedPayload`
4. **區分 HTTP 503 與未掛載後端的 404。**
   - **做什麼**：收到非 2xx 回應時，若 404 沒有 Backstage 結構化 body（`hasErrorBody`），拋出 `BACKEND_MISSING_MESSAGE` 或 `OPERATION_NOT_SERVED_MESSAGE`。503 與外掛結構化錯誤（400、403、404、409、501）則轉成 `ResponseError.fromResponse`。
   - **為什麼**：讓使用者清楚分辨「沒裝後端／關閉控制」與「Temporal 暫時不可用」。
   - **在哪裡**：
     - `plugins/temporal/src/api/TemporalClient.ts#BACKEND_MISSING_MESSAGE`
     - `plugins/temporal/src/api/TemporalClient.ts#OPERATION_NOT_SERVED_MESSAGE`
     - `plugins/temporal-common/src/errorBody.ts#hasErrorBody`
5. **顯示錯誤並保留正常區塊。**
   - **做什麼**：`ErrorAlert` 優先取出後端固定錯誤訊息。`WorkflowTypesList` 在警告橫幅下保留實體列，`AllWorkflowsList` 顯示 `ErrorAlert`。`SchedulesCard` 遇 403 自動隱藏；`WorkflowProgress` 限制同時最多 4 筆進度請求，失敗顯示 `—`。
   - **為什麼**：避免單一局部失敗拖垮整個畫面，並防止清單頁一次打爆後端。
   - **在哪裡**：
     - `plugins/temporal/src/components/feedback.tsx#ErrorAlert`
     - `plugins/temporal/src/components/WorkflowProgress.tsx#WorkflowProgress`
     - `plugins/temporal/src/components/workflowTypes/useWorkflowTypeNumbers.ts#useWorkflowTypeNumbers`
6. **在詳細頁防範過期回應並隔離圖表錯誤。**
   - **做什麼**：`useWorkflowData` 每次載入遞增 generation ref，先取 `getWorkflow` 並丟棄過期回應，再取 `getWorkflowGraph`。`useDetailSelection` 透過 `detailState.ts` 同步 `?tab=` 與可連結的 `?step=`。重新整理失敗時保留原資料，僅圖表失敗時仍可使用 Details 分頁與操作列。
   - **為什麼**：避免快速切換 Run 或重複整理時，較慢回來的舊回應覆蓋新狀態。
   - **在哪裡**：
     - `plugins/temporal/src/components/WorkflowDetailPage.tsx#WorkflowDetailPage`
     - `plugins/temporal/src/components/useWorkflowData.ts#useWorkflowData`
     - `plugins/temporal/src/components/detail/useDetailSelection.ts#useDetailSelection`
     - `plugins/temporal/src/components/detailState.ts#resolveDetailTab`
7. **自動輪詢未結束流程並預檢操作權限。**
   - **做什麼**：`useWorkflowData` 在 `usePageVisible` 為 `true` 時，對 `Running` 與 `Paused` 流程每 `AUTO_REFRESH_MS`（10 秒）輪詢一次。若狀態、`historyLength` 與 Pending Activity 關鍵欄位不變，最長 `GRAPH_MAX_AGE_MS`（60 秒）重用舊圖。操作按鈕透過 `useControlPermission` 預檢雙重實體權限，失敗顯示 `ControlErrorAlert`。
   - **為什麼**：節省背景分頁與無變更輪詢的流量，並讓按鈕灰掉時能提示原因。
   - **在哪裡**：
     - `plugins/temporal/src/components/useWorkflowData.ts#AUTO_REFRESH_MS`
     - `plugins/temporal/src/components/useWorkflowData.ts#GRAPH_MAX_AGE_MS`
     - `plugins/temporal/src/components/messages/shared.tsx#useControlPermission`
     - `plugins/temporal/src/components/messages/shared.tsx#ControlErrorAlert`

## 規則表

| 規則                                                                                                        | 守住它的測試                                                                                                                                    |
| ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `TemporalClient` 區分無 body 404（缺後端／關操作）與結構化 `ResponseError`                                  | `plugins/temporal/src/api/TemporalClient.test.ts`、`plugins/temporal/src/components/noBackend.test.tsx`                                         |
| `TemporalCodecClient` 與 `useDecodedPayload` 驗證 HTTP(S) 端點、帶上 Namespace 標頭，並去重瀏覽器端解碼請求 | `plugins/temporal/src/api/TemporalCodecClient.test.ts`、`plugins/temporal/src/components/useDecodedPayloads.test.tsx`                           |
| `useWorkflowData` 丟棄過期回應、未變動圖快取 `GRAPH_MAX_AGE_MS`、背景分頁暫停、僅輪詢 `Running` 與 `Paused` | `plugins/temporal/src/components/useWorkflowData.test.tsx`、`plugins/temporal/src/components/WorkflowDetailPage.test.tsx`                       |
| 初次載入失敗顯示 Refresh 與 `ErrorAlert`；重整或單純圖表失敗保留既有資料與操作                              | `plugins/temporal/src/components/EntityTemporalContent.test.tsx`、`plugins/temporal/src/components/WorkflowDetailPage.test.tsx`                 |
| 清單篩選採 `replace`；缺少 `sessionStorage` 分頁憑據時退回第 1 頁並顯示 `LostPageNotice`                    | `plugins/temporal/src/components/listState.test.tsx`                                                                                            |
| 詳細頁 `?tab=`／`?step=` 忽略無效、內部與暫時性 `waiting` 步驟；切換 Run 時重設群組檢視                     | `plugins/temporal/src/components/detailState.test.tsx`                                                                                          |
| `WorkflowProgress` 限制同時 4 筆請求；`useRefreshLock` 防連點 1 秒                                          | `plugins/temporal/src/components/WorkflowProgress.test.tsx`、`plugins/temporal/src/components/useRefreshLock.test.tsx`                          |
| 操作按鈕檢查雙重實體權限並遵守 `temporal.control.enabled` 與 `pauseEnabled`                                 | `plugins/temporal/src/control/controls.test.tsx`、`plugins/temporal/src/control/alpha.test.tsx`、`plugins/temporal/src/control/legacy.test.tsx` |
| `WorkflowTypesList` 在統計 API 回 503 時保留 catalog 實體列並顯示錯誤橫幅                                   | `plugins/temporal/src/components/WorkflowTypesList.test.tsx`、`plugins/temporal/src/components/TemporalPage.test.tsx`                           |

## 延伸

- [名詞表](../glossary.md)
- [程式導讀 2：讀取請求](02-read-request.md)
- [程式導讀 7：流程圖排版](07-graph-layout.md)
- [程式導讀 9：選用模組](09-modules.md)
