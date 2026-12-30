# 3. 設定權限與開啟操作按鈕

[English](../../user-guide/03-configure-permissions-and-controls.md) | 繁體中文

## 你要做的事

設定 Backstage 權限政策與 `temporal.control` 選項，控制誰能檢視流程、誰能執行各項寫入操作。

## 前提

- 已完成[安裝後端與前端](01-install-and-connect.md)。
- Backstage 後端已啟用權限框架，並使用自訂權限政策（而非 allow-all 政策）。
- 完整 10 個權限名稱與條件規則見 [Permissions](../../reference/permissions.md#permissions) 與 [Workflow controls](../../reference/permissions.md#workflow-controls)。
- 權限範圍差異見[名詞表 — 權限的 read、list](../glossary.md#權限的-readlist)。

## 步驟

1. 若只要唯讀安裝、完全關閉所有變更流程的路由與按鈕，在 `app-config.yaml` 關閉控制項：

   ```yaml
   temporal:
     control:
       enabled: false
   ```

2. 若要開啟寫入操作並限制允許送出的 Signal 與 Update 名稱，設定白名單：

   ```yaml
   temporal:
     control:
       enabled: true
       allowedSignals:
         - approve
         - comment
       allowedUpdates:
         - setPriority
   ```

3. 若伺服器為 Temporal Server 1.30 以上且已開啟 `frontend.WorkflowPauseEnabled`，視需求啟用 Pause 與 Unpause：

   ```yaml
   temporal:
     control:
       pauseEnabled: true
   ```

4. 在後端套件加入 `@kwkevinchan/backstage-plugin-temporal-common` 以於權限政策匯入權限常數：

   ```sh
   yarn --cwd packages/backend add @kwkevinchan/backstage-plugin-temporal-common
   ```

5. 在權限政策中依權限回傳 `ALLOW`、`DENY` 或條件式決定。以下政策只列出 `default` Namespace 的 Workflow，並且只讓實體擁有者取消或終止：

   ```ts
   import {
     catalogConditions,
     createCatalogConditionalDecision,
   } from '@backstage/plugin-catalog-backend/alpha';
   import {
     AuthorizeResult,
     PolicyDecision,
     isPermission,
   } from '@backstage/plugin-permission-common';
   import {
     PermissionPolicy,
     PolicyQuery,
     PolicyQueryUser,
   } from '@backstage/plugin-permission-node';
   import {
     temporalWorkflowCancelPermission,
     temporalWorkflowListPermission,
     temporalWorkflowTerminatePermission,
   } from '@kwkevinchan/backstage-plugin-temporal-common';
   import {
     createTemporalWorkflowConditionalDecision,
     temporalWorkflowConditions,
   } from '@kwkevinchan/backstage-plugin-temporal-backend/alpha';

   export class TemporalPermissionPolicy implements PermissionPolicy {
     async handle(
       request: PolicyQuery,
       user?: PolicyQueryUser,
     ): Promise<PolicyDecision> {
       if (isPermission(request.permission, temporalWorkflowListPermission)) {
         return createTemporalWorkflowConditionalDecision(
           request.permission,
           temporalWorkflowConditions.inNamespace({ namespaces: ['default'] }),
         );
       }

       if (
         isPermission(
           request.permission,
           temporalWorkflowTerminatePermission,
         ) ||
         isPermission(request.permission, temporalWorkflowCancelPermission)
       ) {
         // 擁有者由 catalog 實體自己宣告：請限制誰能註冊或修改 catalog 實體。
         return createCatalogConditionalDecision(
           request.permission,
           catalogConditions.isEntityOwner({
             claims: user?.info.ownershipEntityRefs ?? [],
           }),
         );
       }

       return { result: AuthorizeResult.ALLOW };
     }
   }
   ```

6. `temporal.workflow.list` 使用 `temporal-workflow` 資源類型。可對它使用 `temporalWorkflowConditions`（例如 `inNamespace`）限制可見的 Namespace 或 Task Queue。上面政策的第一個 `if` 區塊就是這樣做。

7. 針對 `temporal.workflow.read` 與各項操作權限（資源類型 `catalog-entity`），使用 catalog 條件（例如 `isEntityOwner`）限制操作範圍。

8. 重新啟動後端，分別以唯讀與操作帳號登入。確認按鈕顯示符合政策。

<!-- screenshot-id: ug-03-controls-permissions -->

![執行中 approvalWorkflow 的詳細頁。編號 8 與橘色外框標示 Pause、Signal…、Update…、Cancel、Terminate 與 Query… 操作按鈕。](../../images/user-guide/ug-03-controls-permissions.excalidraw.svg)

## 結果

- 當 `temporal.control.enabled: false` 時，後端不掛載變更路由（回傳 404），前端隱藏所有寫入按鈕，但 **Query…** 仍可使用。
- 權限政策生效後，沒有對應操作權限的使用者無法執行該動作，且每次操作與 Query 都會寫入 Backstage auditor。
- `temporal.workflow.list` 的條件會直接轉成 Temporal Visibility 查詢條件。

## 出問題時

| 情況                                       | 原因與處理方式                                                                                    |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| 所有登入使用者都能取消或終止流程           | 檢查後端是否仍使用 allow-all 政策；`allowedSignals` 不會擋下 Cancel 與 Terminate                  |
| 呼叫操作路由回傳 403                       | 寫入操作會先檢查讀取權限，再檢查操作權限；若 `entityRef` 與 `matchedEntityRef` 不同，兩邊都要允許 |
| 畫面上看不到 **Pause** 或 **Unpause** 按鈕 | 確認 `temporal.control.pauseEnabled: true` 且使用者具備 `temporal.workflow.pause` 權限            |
| 執行 **Pause** 回傳 HTTP 501               | 確認 Temporal 伺服器為 1.30 以上，且已開啟 `frontend.WorkflowPauseEnabled`                        |

上一篇：[2. 把流程對應到 catalog 實體](02-map-workflows-to-entities.md) ｜ 下一篇：[4. 安裝選用模組：LLM、Zigflow、Scaffolder、Actions](04-install-optional-modules.md)
