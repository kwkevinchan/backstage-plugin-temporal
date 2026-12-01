# @kwkevinchan/backstage-plugin-temporal-backend-module-zigflow

Unofficial module of the Backstage Temporal backend plugin
([`@kwkevinchan/backstage-plugin-temporal-backend`](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-backend/README.md))
for workflows written in the Serverless Workflow DSL and run by
[Zigflow](https://github.com/zigflow/zigflow).

## Purpose

Serves the definition file of a `TemporalWorkflow` entity
(`spec.definition`) for the **Definition** tab of
[`@kwkevinchan/backstage-plugin-temporal-module-zigflow`](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-module-zigflow/README.md):
`GET /api/temporal/entities/:kind/:namespace/:name/definition`, with the
`temporal.workflow.read` permission on the entity. The file is read with the
URL reader of the configured integrations and parsed as plain YAML, with the
lines of each task.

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

It is a module of the Temporal backend plugin: without that plugin in the
same backend, the backend skips the module and the route does not exist.
Without this module, the Definition tab says that the backend serves no
workflow definitions.

The entity, the reading rules and the configuration
(`temporal.definitions`) are described in the
[README of the frontend package](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/plugins/temporal-module-zigflow/README.md). On any
host backed by a Backstage integration, `temporal.definitions.allow` entries
must specify `paths` so reading is limited to intended repositories, noting that
the route reads only `.yaml` and `.yml` files and returns their text only when they are
valid definitions (a file with a parse error is answered without its content),
`file:` targets must be
regular files in the folder of the entity file after symlinks are resolved,
and HTTP redirects follow Backstage's
`UrlReader` rules (see the [Security section](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/docs/reference/security.md)).
