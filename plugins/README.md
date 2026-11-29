# Packages

| Folder                                                                     | Package                                                            | Runs in           |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------ | ----------------- |
| [`temporal-common`](temporal-common)                                       | `@kwkevinchan/backstage-plugin-temporal-common`                    | Backend and app   |
| [`temporal-node`](temporal-node)                                           | `@kwkevinchan/backstage-plugin-temporal-node`                      | Backstage backend |
| [`temporal-react`](temporal-react)                                         | `@kwkevinchan/backstage-plugin-temporal-react`                     | Backstage app     |
| [`temporal-backend`](temporal-backend)                                     | `@kwkevinchan/backstage-plugin-temporal-backend`                   | Backstage backend |
| [`temporal`](temporal)                                                     | `@kwkevinchan/backstage-plugin-temporal`                           | Backstage app     |
| [`temporal-backend-module-zigflow`](temporal-backend-module-zigflow)       | `@kwkevinchan/backstage-plugin-temporal-backend-module-zigflow`    | Backstage backend |
| [`temporal-module-zigflow`](temporal-module-zigflow)                       | `@kwkevinchan/backstage-plugin-temporal-module-zigflow`            | Backstage app     |
| [`temporal-backend-module-actions`](temporal-backend-module-actions)       | `@kwkevinchan/backstage-plugin-temporal-backend-module-actions`    | Backstage backend |
| [`scaffolder-backend-module-temporal`](scaffolder-backend-module-temporal) | `@kwkevinchan/backstage-plugin-scaffolder-backend-module-temporal` | Backstage backend |
| [`scaffolder-module-temporal`](scaffolder-module-temporal)                 | `@kwkevinchan/backstage-plugin-scaffolder-module-temporal`         | Backstage app     |

`temporal-common` holds the shared types, permissions, annotations and paths;
`temporal-node` holds the backend service refs, HTTP client and extension
points; `temporal-react` holds the frontend API ref, extension types and
blueprints; the backend and the frontend package are the plugin; backend
modules build on `temporal-common` and `temporal-node`, and frontend modules on
`temporal-common` and `temporal-react` (and `temporal/ui` for companion UI
building blocks). See the
[repository README](../README.md#packages) for which ones to install.
