# @kwkevinchan/backstage-plugin-temporal-backend-module-zigflow

[![npm version](https://img.shields.io/npm/v/@kwkevinchan/backstage-plugin-temporal-backend-module-zigflow.svg)](https://www.npmjs.com/package/@kwkevinchan/backstage-plugin-temporal-backend-module-zigflow)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/LICENSE)
[![Socket Badge](https://socket.dev/api/badge/npm/package/@kwkevinchan/backstage-plugin-temporal-backend-module-zigflow)](https://socket.dev/npm/package/@kwkevinchan/backstage-plugin-temporal-backend-module-zigflow)

Unofficial module of the Backstage Temporal backend plugin ([`@kwkevinchan/backstage-plugin-temporal-backend`](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-backend/README.md)) for workflows written in the Serverless Workflow DSL and run by [Zigflow](https://github.com/zigflow/zigflow).

## Purpose

Serves the definition file of a `TemporalWorkflow` entity (`spec.definition`) for the **Definition** tab of [`@kwkevinchan/backstage-plugin-temporal-module-zigflow`](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-module-zigflow/README.md):

- **Route:** `GET /api/temporal/entities/:kind/:namespace/:name/definition`, protected by `temporal.workflow.read` on the entity.
- **Parsing:** Reads the file with the URL reader of the configured integrations and parses it as plain YAML with the line numbers of each task.

## Installation

```sh
yarn --cwd packages/backend add @kwkevinchan/backstage-plugin-temporal-backend-module-zigflow
```

```ts
backend.add(import('@kwkevinchan/backstage-plugin-temporal-backend'));
backend.add(
  import('@kwkevinchan/backstage-plugin-temporal-backend-module-zigflow'),
);
```

This package is a module of the Temporal backend plugin. Without that plugin in the same backend, Backstage skips the module and the route does not exist. Without this module, the **Definition** tab reports that the backend serves no workflow definitions.

## Reading rules and security

The entity shape, reading rules, and `temporal.definitions` configuration are documented in the [README of the frontend package](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-module-zigflow/README.md):

- **Integration hosts:** `temporal.definitions.allow` entries on hosts backed by a Backstage integration must specify `paths` so reads stay within intended repositories.
- **YAML validation:** The route reads only `.yaml` and `.yml` files. It returns file text only when the definition is valid (parse errors return without content).
- **Local files:** `file:` targets must resolve to regular files inside the folder of the entity file after symlinks are resolved.
- **Redirects:** HTTP redirects follow Backstage's `UrlReader` rules (see the [Security section](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/docs/reference/security.md)).
