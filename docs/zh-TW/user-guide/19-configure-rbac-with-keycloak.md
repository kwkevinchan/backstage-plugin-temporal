# 19. 使用 Keycloak 與 Backstage RBAC 設定 Temporal 審核角色

[English](../../user-guide/19-configure-rbac-with-keycloak.md) | 繁體中文

## 目標

將 Keycloak 群組（Group）串接到 Backstage RBAC 角色（Role），讓管理員無須撰寫客製 TypeScript Policy 程式，即可控管誰能啟動、列出、審核 Temporal 流程，並鎖住隱藏的 `TemporalTemplate` 執行範本。

## 前置條件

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

4. **啟用 `temporal.templates.enabled: true` 前，先用 RBAC 條件鎖住隱藏執行範本（`Template 2+`）**：
   在 RBAC 條件策略（或 RBAC 介面條件編輯器）對一般使用者角色的 `catalog.entity.read` 排除標註 `temporal.io/internal-execution-template: 'true'` 的實體：

   ```yaml
   result: CONDITIONAL
   roleEntityRef: role:default/temporal-developer
   pluginId: catalog
   resourceType: catalog-entity
   permissionMapping:
     - read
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

## 預期結果

- Keycloak `developers` 群組成員可檢視流程與在 `/create` 送出申請，看不到也無法直接執行隱藏的 `internal-only` 執行範本，也無法送出核准／駁回。
- Keycloak `platform-approvers` 群組成員可開啟 `/temporal-approvals` 審核並送出核准／駁回。
- 使用外部 service token（`!user`）的 Temporal Worker 仍可正常讀取並執行 `Template 2+`。

## 排錯對照表

| 現象                                                   | 原因與排法                                                                                                                         |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| 審核者打開 `/temporal-approvals` 出現 403              | 確認該使用者的 Keycloak 群組已同步為 `group:default/platform-approvers`，且 Role 已授予 `temporal.workflow.list`。                 |
| 抽屜裡的 Approve／Reject 按鈕為停用狀態                | 確認審核 Role 已授予對應 `spec.approval` 的 `temporal.workflow.signal` 或 `update`，且 `temporal.control.enabled` 未設為 `false`。 |
| 開發者在 `/create` 仍然看得到 `Template 2+`            | 確認 `HAS_ANNOTATION` 反向條件已套用到所有人類使用者角色（包含不應繞過審核流程的角色）。                                           |
| Catalog 顯示 `TemporalTemplate processing is disabled` | 先啟用上述 RBAC 條件或 `restrictInternalTemporalTemplates`，再到 `app-config.yaml` 設定 `temporal.templates.enabled: true`。       |

上一篇：[18. 在 `/temporal-approvals` 審核與簽核流程](18-approve-workflows.md) | 回到[使用手冊](README.md)
