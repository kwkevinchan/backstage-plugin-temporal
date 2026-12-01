# Observability

English | [繁體中文](zh-TW/observability.md)

Terminology follows the [Glossary](glossary.md).

This plugin records a few application-level metrics through Backstage's
`metricsServiceRef`. It does not create its own trace spans, and it does not
depend on `@opentelemetry/api` or Temporal's OpenTelemetry interceptors.

The plugin supports Backstage **1.56.x** only.

## Metrics

`@backstage/backend-defaults` `createBackend()` registers
`metricsServiceFactory` (exported from `@backstage/backend-defaults/alpha`).
A standard app that uses `createBackend()` therefore provides
`metricsServiceRef` to the plugin.

`metricsServiceRef` itself has no default factory. A custom backend that never
registers that factory can still start this plugin and serve its routes; the
metrics below are then not recorded. A failure while recording a metric never
changes the Temporal call or the HTTP response.

Attribute values are low-cardinality: operation names, namespaces, gRPC
status names or error names, and fixed result or reason labels. Workflow
IDs, run IDs, entity references, users, and error message text are never
used as attributes.

| Name                        | Type      | Unit | Attributes                                                                                                                                                                                                                                                   |
| --------------------------- | --------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `temporal.call.duration`    | histogram | `s`  | `operation` (the Temporal RPC category, such as `describeWorkflowExecution` or `schedule.list`), `namespace` (omitted when the call has none), `error.type` (`none` on success; otherwise a gRPC status name such as `DEADLINE_EXCEEDED`, or the error name) |
| `temporal.limiter.rejected` | counter   |      | `reason`: `queue_deadline` when a task's deadline expired while it waited for a concurrency slot or was already past its deadline; `rate_limit` when the deadline expired while it waited for the limiter's token bucket                                     |
| `temporal.definition.reads` | counter   |      | `result`: `ok`, `rate_limited`, `too_large`, `not_found`, or `error`. Recorded by the Zigflow backend module when it reads a `TemporalWorkflow` definition file.                                                                                             |

`temporal.call.duration` is recorded for every Temporal RPC that goes through
the plugin, including a connection that cannot be opened. The plugin does not
record its own HTTP server metrics; HTTP request metrics come from Backstage
and OpenTelemetry auto-instrumentation when enabled.

## Tracing and error logs

The plugin does not create its own spans. Enable OpenTelemetry
auto-instrumentation at the app layer, following the official Backstage
tutorial:

[Setup OpenTelemetry](https://backstage.io/docs/tutorials/setup-opentelemetry/)

With that in place, auto-instrumentation creates spans for HTTP requests
(including `/api/temporal/*`), gRPC calls to Temporal, and outbound fetch,
and backend logs can include `trace_id`. This plugin does not add those
spans or fields itself.

Backstage readiness (`/.backstage/health/v1/readiness`) does not reflect
whether the plugin can reach the Temporal server. A Temporal connection
failure is returned on the route that needed the call, not as a failed
readiness check.

When the plugin returns HTTP `503` (for example, Temporal unreachable, call
deadline exceeded, rate-limited, invalid backend credentials, or a workflow
query with no worker polling), the plugin itself logs the call failure at
`warn` or `debug`, and Backstage's default root HTTP error middleware logs
every `statusCode >= 500` response at `level=error` (`Request failed with
status 503`).
