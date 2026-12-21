# 19. 使用 Keycloak 與 Backstage RBAC 設定 Temporal 審核角色

[English](../../user-guide/19-configure-rbac-with-keycloak.md) | 繁體中文

## 你要做的事

將 Keycloak 群組（Group）串接到 Backstage RBAC 角色（Role），無須撰寫客製 TypeScript Policy。管理員可控管誰能啟動、列出、審核 Temporal 流程，並鎖住隱藏的 `TemporalTemplate` 執行範本。

## 前提

- 已安裝 `@kwkevinchan/backstage-plugin-temporal-backend` 與 `@kwkevinchan/backstage-plugin-temporal`（見[任務 1](01-install-and-connect.md)）。
- 已有管理使用者與群組的 Keycloak Realm（例如 `developers` 與 `platform-approvers`）。
- Backstage 後端已安裝 Keycloak 組織同步（`@backstage-community/plugin-catalog-backend-module-keycloak`）與 Backstage RBAC（`@backstage-community/plugin-rbac-backend`）。
- 完整權限名稱見[權限參考（英文）](../../reference/permissions.md)，審核收件匣設定見[任務 18](18-approve-workflows.md)。

## 步驟

1. **在 Keycloak 建立群組並加入成員**：
   在 Keycloak Realm（例如 `my-company`）建立兩個 Group：

   - `developers`（一般開發者：可檢視流程與送出申請）
   - `platform-approvers`（審核人員：可檢視 `/temporal-approvals` 並送出核准／駁回）

2. **將 Keycloak 使用者與群組同步進 Backstage Catalog**（`app-config.yaml`）：

   ```yaml
   catalog:
     providers:
       keycloakOrg:
         default:
           baseUrl: https://keycloak.example.com/auth
           loginRealm: my-company
           realm: my-company
           clientId: ${KEYCLOAK_CLIENT_ID}
           clientSecret: ${KEYCLOAK_CLIENT_SECRET}
   ```

   同步完成後，審核者登入 Backstage 時，其身分（`ownershipEntityRefs`）會自動包含使用者參照（`user:default/alice`）與所屬群組參照（`group:default/platform-approvers`）。

3. **在 Backstage RBAC 將 Keycloak 群組綁定至 Role 與 Temporal 權限**（`rbac-policy.csv`，或於 Backstage RBAC 網頁介面設定）：

   ```csv
   # 將同步進來的 Keycloak Group 對應到 Backstage RBAC Role
   g, group:default/developers, role:default/temporal-developer
   g, group:default/platform-approvers, role:default/temporal-approver

   # 開發者 Role：可檢視流程、從範本啟動流程（不可核准、不可終止）
   p, role:default/temporal-developer, temporal.workflow.read, read, allow
   p, role:default/temporal-developer, temporal.workflow.start, create, allow

   # 審核者 Role：可開 /temporal-approvals 清單、看摘要、送出核准／駁回
   p, role:default/temporal-approver, temporal.workflow.list, read, allow
   p, role:default/temporal-approver, temporal.workflow.read, read, allow
   p, role:default/temporal-approver, temporal.workflow.query, read, allow
   p, role:default/temporal-approver, temporal.workflow.signal, update, allow
   p, role:default/temporal-approver, temporal.workflow.update, update, allow
   ```

4. **啟用 `temporal.templates.enabled: true` 前，授予帶排除條件的 `catalog.entity.read`（鎖住 `Template 2+`）**：
   Backstage RBAC 採**預設拒絕（default-deny）**。每個要讀取 Catalog 或打開 `/temporal-approvals` 的人類角色（含 `temporal-developer` 與 `temporal-approver`）都須設定 `catalog.entity.read`。該條件策略必須排除 `temporal.io/internal-execution-template: 'true'`。請務必使用具名寫法（`name: catalog.entity.read`、`action: read`），**不要**只寫 `- read`，否則同屬 `catalog-entity` + `read` 的 `temporal.workflow.read` 與 `temporal.workflow.query` 也會被一併放行：

   ```yaml
   # 所有要讀取 Catalog 的人類角色（包含 temporal-developer 與 temporal-approver）都要加這條
   result: CONDITIONAL
   roleEntityRef: role:default/temporal-developer
   pluginId: catalog
   resourceType: catalog-entity
   permissionMapping:
     - name: catalog.entity.read
       action: read
   conditions:
     not:
       rule: HAS_ANNOTATION
       resourceType: catalog-entity
       params:
         annotation: temporal.io/internal-execution-template
         value: 'true'
   ---
   result: CONDITIONAL
   roleEntityRef: role:default/temporal-approver
   pluginId: catalog
   resourceType: catalog-entity
   permissionMapping:
     - name: catalog.entity.read
       action: read
   conditions:
     not:
       rule: HAS_ANNOTATION
       resourceType: catalog-entity
       params:
         annotation: temporal.io/internal-execution-template
         value: 'true'
   ```

   _（若改用自寫 TypeScript `PermissionPolicy`，請直接呼叫 `@kwkevinchan/backstage-plugin-temporal-backend/alpha` 提供的 `restrictInternalTemporalTemplates(request, user)`，見[權限參考（英文）](../../reference/permissions.md#locking-internal-execution-templates)。）_

5. 確認上述權限規則生效後，再到 `app-config.yaml` 開啟混合式 `TemporalTemplate` 處理：

   ```yaml
   temporal:
     templates:
       enabled: true
   ```

## 結果

- Keycloak `developers` 群組成員可檢視流程與在 `/create` 送出申請。使用已棄用 `external-task` 模式的範本時，他們看不到也無法直接執行隱藏的 `internal-only` 執行範本（選用 `spec.scaffolderExecution: in-process` 則完全不產生隱藏範本）；開發者也無法送出核准／駁回。
- Keycloak `platform-approvers` 群組成員可讀取 `TemporalWorkflow` 實體、開啟 `/temporal-approvals` 審核並送出核准／駁回，且同樣無法透過 `Template 2+` 繞過審核。
- Service principal（例如在已棄用 `external-task` 模式下持 `backend.auth.externalAccess` token 的外部 Temporal Worker）不經過 `PermissionPolicy`，由 `ServerPermissionClient` 直接放行（仍受該 token 的 `accessRestrictions` 約束），因此可正常執行 `Template 2+`。改用 `spec.scaffolderExecution: in-process` 後不再需要靜態 `externalAccess` token。

## 出問題時

| 現象                                                   | 原因與排法                                                                                                                                                                       |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 審核者打開 `/temporal-approvals` 出現 403 或清單為空   | 確認該使用者的 Keycloak 群組已同步為 `group:default/platform-approvers`，且 `role:default/temporal-approver` 同時有 `temporal.workflow.list` 與 `catalog.entity.read` 條件策略。 |
| 抽屜裡的 Approve／Reject 按鈕為停用狀態                | 確認 `role:default/temporal-approver` 已授予對應 `spec.approval` 的 `temporal.workflow.signal` 或 `update`，且 `temporal.control.enabled` 未設為 `false`。                       |
| 開發者在 `/create` 仍然看得到 `Template 2+`            | 檢查是否有其他角色對人類使用者授予無條件的 `catalog.entity.read`（未排除 `HAS_ANNOTATION`）。                                                                                    |
| Catalog 顯示 `TemporalTemplate processing is disabled` | 先啟用上述 RBAC 條件或 `restrictInternalTemporalTemplates`，再到 `app-config.yaml` 設定 `temporal.templates.enabled: true`。                                                     |

上一篇：[18. 在 `/temporal-approvals` 審核與簽核流程](18-approve-workflows.md) ｜ 回到[使用手冊索引](README.md)
