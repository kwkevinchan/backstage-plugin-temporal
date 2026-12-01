# 2. 把流程對應到 catalog 實體

[English](../../user-guide/02-map-workflows-to-entities.md) | 繁體中文

## 你要做的事

透過 `TemporalWorkflow` 實體、`temporal.io/*` 標註或 Search Attribute，讓外掛知道哪些流程屬於哪個實體。

## 前提

- 已完成[安裝後端與前端](01-install-and-connect.md)。
- 擁有編輯目標 catalog 實體 `catalog-info.yaml` 的權限。
- 知道流程所在的 Namespace、Task Queue 與 Workflow Type。
- 完整規則見 [Workflow entities](../../reference/configuration.md#workflow-entities)、[Annotations](../../reference/configuration.md#annotations) 與[流程和 catalog 的對應](../catalog-model.md)。
- Search Attribute 與篩選名詞見[名詞表 — 搜尋流程](../glossary.md#搜尋流程)。

## 步驟

1. 若想在 catalog 中為每個 Workflow Type 建立獨立文件與總覽卡片，在 `app-config.yaml` 允許 `TemporalWorkflow` kind：

   ```yaml
   catalog:
     rules:
       - allow: [Component, System, API, Resource, Location, TemporalWorkflow]
   ```

2. 建立 `TemporalWorkflow` 實體描述該流程類型：

   ```yaml
   apiVersion: temporal.io/v1alpha1
   kind: TemporalWorkflow
   metadata:
     name: order-workflow
     title: Order workflow
   spec:
     lifecycle: production
     owner: group:default/orders-team
     workflowType: orderWorkflow
     taskQueue: orders-queue
     namespace: default
   ```

3. 在擁有該流程的元件 `catalog-info.yaml` 用 `spec.dependsOn` 連結它：

   ```yaml
   apiVersion: backstage.io/v1alpha1
   kind: Component
   metadata:
     name: orders-service
   spec:
     type: service
     lifecycle: production
     owner: group:default/orders-team
     dependsOn:
       - temporalworkflow:default/order-workflow
   ```

4. 若不想建立 `TemporalWorkflow` 實體，改在元件上加 `temporal.io/*` 標註：

   ```yaml
   metadata:
     annotations:
       temporal.io/namespace: default
       temporal.io/task-queue: orders-queue
       temporal.io/workflow-type: orderWorkflow,paymentWorkflow
   ```

5. 若不同實體共用同一組 Task Queue 與 Workflow Type，在 `app-config.yaml` 設定 entity Search Attribute：

   ```yaml
   temporal:
     searchAttributes:
       entityRef: BackstageEntityRef
   ```

6. 在 Temporal 伺服器註冊該 Keyword Search Attribute，並在啟動流程時寫入對應的實體參照（例如 `component:default/orders-service`）。

7. 在 Backstage 開啟目標元件頁面，點選 **Temporal** 分頁確認流程已出現。

<!-- screenshot-id: ug-02-entity-mapping -->

![Example checkout service 的 Temporal 分頁。編號 7 標示 Temporal 分頁；橘色外框標示透過 dependsOn 合併的 Workflow types 卡片。](../../images/user-guide/ug-02-entity-mapping.excalidraw.svg)

## 結果

- `TemporalWorkflow` 實體頁顯示 **Workflow type** 卡片、**Temporal** 分頁與統計資訊。
- 透過 `dependsOn` 連結的元件顯示 **Workflow types** 卡片，並彙整最多 20 個相關流程類型的執行清單。
- 加上標註的任意 kind 實體（例如 `Component` 或 `Resource`）都會出現 **Temporal** 分頁。

## 出問題時

| 情況                                | 原因與處理方式                                                                           |
| ----------------------------------- | ---------------------------------------------------------------------------------------- |
| 實體頁沒有 **Temporal** 分頁        | 確認實體帶有 `temporal.io/task-queue` 標註，或透過 `dependsOn` 連結到 `TemporalWorkflow` |
| 合併清單沒有顯示超過 20 個流程類型  | 外掛單頁最多合併 20 個相關 `TemporalWorkflow`，請從 **Workflow types** 卡片點入各別實體  |
| 子實體的 `dependsOn` 沒有出現在清單 | 外掛只追一層 `dependsOn`，不展開間接相依                                                 |
| 標註的 Namespace 查不到流程         | 確認該 Namespace 已列在 `temporal.connection.namespaces` 中                              |

上一篇：[1. 安裝後端與前端，連線到 Temporal](01-install-and-connect.md) ｜ 下一篇：[3. 設定權限與開啟操作按鈕](03-configure-permissions-and-controls.md)
