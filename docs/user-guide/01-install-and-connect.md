# 1. Install the backend and frontend, and connect to Temporal

English | [繁體中文](../zh-TW/user-guide/01-install-and-connect.md)

## Goal

Install the core Temporal backend and frontend plugins in Backstage and connect them to your Temporal Service.

## Prerequisites

- Match the versions in the [Compatibility table](../../README.md#compatibility) (Backstage 1.56, Node.js 22 or 24).
- Enable the catalog and permission framework in your Backstage backend.
- Gather your Temporal Frontend address (such as `localhost:7233` or a Temporal Cloud endpoint) and auth settings.
- See [Installation](../../README.md#installation) and [Configuration](../reference/configuration.md#configuration) for all connection keys.
- See [Glossary — Architecture participants](../glossary.md#architecture-participants) for Temporal service terms.

## Steps

1. Add the core backend plugin to your backend package:

   ```sh
   yarn --cwd packages/backend add @kwkevinchan/backstage-plugin-temporal-backend
   ```

2. Register the backend plugin in `packages/backend/src/index.ts`:

   ```ts
   backend.add(import('@kwkevinchan/backstage-plugin-temporal-backend'));
   ```

3. Add your connection and allowed Namespaces in `app-config.yaml`. This example connects to a local unauthenticated server:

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

4. Add TLS and an API key under `temporal.connection` for Temporal Cloud or protected clusters:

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

5. Add the core frontend plugin to your app package:

   ```sh
   yarn --cwd packages/app add @kwkevinchan/backstage-plugin-temporal
   ```

6. For the **new frontend system**, register the `/alpha` feature in `packages/app/src/App.tsx`:

   ```ts
   import temporalPlugin from '@kwkevinchan/backstage-plugin-temporal/alpha';

   export default createApp({
     features: [temporalPlugin],
   });
   ```

7. For the **legacy frontend system**, mount `/temporal` in `App.tsx` and add the sidebar item in `Root.tsx`. Then add the entity tab and the `TemporalWorkflow` entity page in `EntityPage.tsx`:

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

8. Start the Backstage backend and frontend, then open **Temporal** in the sidebar to verify the connection.

<!-- screenshot-id: ug-01-temporal-page -->

![Workflows tab of the sidebar Temporal page, listing TemporalWorkflow entities and their run counts. Number 8 marks the Temporal link in the sidebar.](../images/user-guide/ug-01-temporal-page.excalidraw.svg)

## Language

The frontend plugins include English and Traditional Chinese (`zh-TW`) texts. You do not register the texts.
The plugins translate descriptions, empty states, errors and confirmation questions. These texts stay in English:

- Buttons, table headers and status values
- Temporal terms
- Approval notifications

Backstage shows only English until the app offers another language. Use the language code `zh-TW` exactly.

### Language in the new frontend system

Set the languages in `app-config.yaml`:

```yaml
app:
  extensions:
    - api:app/app-language:
        config:
          availableLanguages: [en, zh-TW]
          defaultLanguage: zh-TW
```

### Language in the legacy frontend system

Set the languages in `packages/app/src/App.tsx`:

```ts
const app = createApp({
  __experimentalTranslations: {
    availableLanguages: ['en', 'zh-TW'],
    defaultLanguage: 'zh-TW',
  },
  // ...
});
```

### Your own texts

Each frontend package exports its translation ref from `./alpha`, for example `temporalTranslationRef`.
If you register your own `zh-TW` messages for a ref, they replace the complete built-in set of that package.
Backstage does not merge the two sets. A text that you leave out is in English.

## Result

- The backend serves read, Query, and operation routes under `/api/temporal` and registers the `TemporalWorkflow` catalog kind.
- The frontend displays the standalone **Temporal** page and the **Temporal** tab on mapped catalog entities.
- If the backend has no catalog plugin, the catalog module skips registration without blocking other routes.

## Troubleshooting

| Symptom                                                               | Cause and fix                                                                                                                         |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Page reports missing `@kwkevinchan/backstage-plugin-temporal-backend` | Verify `backend.add(...)` is registered and restart the backend.                                                                      |
| HTTP 503 `Temporal is not reachable`                                  | Check `temporal.connection.address`, firewall rules, and `tls`.                                                                       |
| Need mTLS client certificates                                         | Supply a custom factory through `temporalServiceRef`; see [Own `temporalServiceRef`](../public-interfaces.md#own-temporalserviceref). |
| Catalog rejects `TemporalWorkflow` entities                           | Allow `TemporalWorkflow` in `catalog.rules`, and install `catalogModuleTemporalWorkflowKind` on split catalog backends.               |

Previous: [0. Try it locally](00-try-locally.md) | Next: [2. Map workflows to catalog entities](02-map-workflows-to-entities.md)
