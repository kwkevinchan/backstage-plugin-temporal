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
registers that factory can still start this plugin and serve its routes. In that
case, the plugin does not record the metrics below. A failure while recording a
metric never changes the Temporal call or the HTTP response.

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
record its own HTTP server metrics. HTTP request metrics come from Backstage
and OpenTelemetry auto-instrumentation when enabled.

### Why only three metrics

The metric set is intentionally small to stay low-cardinality and avoid
duplicating telemetry that the surrounding stack already emits:

- **HTTP traffic** (request rate, latency, 4xx/5xx ratios on `/api/temporal/*`)
  comes from Backstage and OpenTelemetry auto-instrumentation.
- **Temporal execution health** (workflow counts, task queue backlog, activity
  retries) belongs on the Temporal Server and Workers rather than being
  inferred from a read proxy.
- **`temporal.call.duration`** is a histogram carrying `operation`,
  `namespace`, and `error.type`, so one metric already yields RPC throughput
  (`_count`), error rate by gRPC status, and P50/P95/P99 latency.
- **`temporal.limiter.rejected`** and **`temporal.definition.reads`** expose
  plugin-internal guardrails (overview queue throttling and Zigflow definition
  limits) that neither HTTP metrics nor Temporal Server metrics can see.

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

### Warning and error logs

Every `warn` and `error` log emitted by the plugin packages is listed below.
The fields that the plugin adds hold names, references, and counts, not tokens
or workflow payloads. Some of these logs also carry the error that caused them,
with its message and stack trace as the failing call or library produced them.

#### Startup and configuration

| Level          | Package                           | Message                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Cause and what to do                                                                                                                                                                                                                                                                                                                                                           |
| -------------- | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `warn`         | `temporal-node`                   | `Ignoring temporal.webUi.baseUrl because it is not an http(s) URL`                                                                                                                                                                                                                                                                                                                                                                                                                        | `temporal.webUi.baseUrl` failed URL validation or used a non-`http(s)` scheme. Fix the URL in `app-config.yaml` or remove it.                                                                                                                                                                                                                                                  |
| `warn`         | `temporal-backend`                | `Ignoring a control action: temporal.control.enabled is false, so the routes that change workflows are not served`                                                                                                                                                                                                                                                                                                                                                                        | A backend module registered a custom control action (`actionId`) while `temporal.control.enabled` is `false`. Expected for read-only setups; remove the module or enable controls.                                                                                                                                                                                             |
| `warn`         | `temporal-backend`                | `TemporalTemplate processing is enabled (temporal.templates.enabled: true). For templates using the deprecated external-task mode (default), ensure your Backstage Permission Policy restricts 'temporal.io/internal-execution-template: true' entities to service principals (for example using restrictInternalTemporalTemplates from '@kwkevinchan/backstage-plugin-temporal-backend/alpha'). Templates with spec.scaffolderExecution: in-process emit no hidden execution templates.` | `temporal.templates.enabled` is `true`. Templates using `spec.scaffolderExecution: in-process` emit no hidden templates; for deprecated `external-task` templates, ensure your Permission Policy restricts `temporal.io/internal-execution-template: 'true'` entities to service principals; see [Permissions](reference/permissions.md#locking-internal-execution-templates). |
| `warn`         | `temporal-backend-module-zigflow` | `temporal.definitions.allow allows every path on an integration-backed host; set paths for this entry (see the Zigflow definition reading item in docs/reference/security.md)`                                                                                                                                                                                                                                                                                                            | A `temporal.definitions.allow` rule matched a configured Backstage SCM integration host without restricting `paths`. Add explicit `paths` prefixes so the integration token cannot read arbitrary repositories.                                                                                                                                                                |
| `console.warn` | `temporal` (browser)              | `Ignoring temporal.externalStorage.objectUrl because its hostname is controlled by {bucket} or {key} without at least two fixed domain labels.`                                                                                                                                                                                                                                                                                                                                           | The configured `objectUrl` template places `{bucket}` or `{key}` in the host without at least two fixed domain labels. Update the template to a fixed trusted console domain; see [Large payloads](reference/configuration.md#large-payloads-external-storage).                                                                                                                |

#### Temporal calls, overview, and graph enrichment

| Level  | Package                              | Message                                                                                                             | Cause and what to do                                                                                                                                                                                                                                                                                                    |
| ------ | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `warn` | `temporal-node` / `temporal-backend` | `Could not open the connection to Temporal`                                                                         | Opening the gRPC connection to `temporal.connection.address` failed (network, DNS, TLS, or server down). Check `address`, `tls`, firewall, and Temporal Frontend health. Logged with `address` (or `temporalCall`, `namespace`, `errorName`).                                                                           |
| `warn` | `temporal-backend`                   | `The overview of some entities was not read in time: its visibility calls waited in the queue until their deadline` | One or more rows in `POST /workflow-types/overview` waited more than 15 s in the per-Namespace limiter queue without calling Temporal (`entities`, `queueTimeouts`). Raise `temporal.overview.maxVisibilityCallsPerSecond` if your Temporal cluster allows higher Visibility QPS, or check `temporal.limiter.rejected`. |
| `warn` | `temporal-backend`                   | `The update did not finish within the polls`                                                                        | A workflow Update exceeded the backend polling window (`namespace`, `messageName`, `updateId`). Check that a Worker is polling the Task Queue and that the Update handler completes promptly.                                                                                                                           |
| `warn` | `temporal-backend`                   | `Graph enricher failed; returning unenriched graph`                                                                 | An optional `TemporalGraphEnricher` (such as `temporal-backend-module-llm`) threw during graph construction (`enricherId`, `errorName`). The core step graph still renders without that module's enrichment; inspect the enricher error.                                                                                |

#### Permissions and catalog

| Level  | Package            | Message                                                               | Cause and what to do                                                                                                                                                                                                                               |
| ------ | ------------------ | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `warn` | `temporal-backend` | `Skipping a TemporalWorkflow entity with an invalid spec`             | A catalog `TemporalWorkflow` entity failed runtime spec validation (`entityRef`, plus `field` or `errorName`) and was skipped when building entity workflow sources. Fix `spec.workflowType`, `spec.taskQueue`, or `spec.namespace` on the entity. |
| `warn` | `temporal-backend` | `A permission condition cannot be applied, so it allows nothing`      | A conditional decision for `temporal.workflow.list` could not be evaluated against a single workflow (`permission`, `errorName`). The plugin fails closed (denies access); check the permission policy's `temporalWorkflowConditions`.             |
| `warn` | `temporal-backend` | `A permission condition cannot be applied, so the list shows nothing` | A conditional decision for `temporal.workflow.list` could not be converted into a Temporal Visibility filter (`permission`, `errorName`). The plugin fails closed (returns an empty list); inspect the policy condition and logged error.          |

#### Zigflow definition reads

| Level  | Package                           | Message                                      | Cause and what to do                                                                                                                                                                                                                         |
| ------ | --------------------------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `warn` | `temporal-backend-module-zigflow` | `Too many definition files were read`        | The per-process rate limit `temporal.definitions.maxReadsPerMinute` was exceeded (`entityRef`, `targetType`). Also increments `temporal.definition.reads{result="rate_limited"}`. Wait for the minute window or raise the limit / cache TTL. |
| `warn` | `temporal-backend-module-zigflow` | `Could not read the definition of an entity` | Fetching a YAML definition via `UrlReader` or local `file:` location failed (`entityRef`, `targetType`, error). Check the target URL, `temporal.definitions.allow`, SCM credentials, or file existence.                                      |

#### Unexpected route errors

| Level   | Package                                            | Message                       | Cause and what to do                                                                                                                                                                                       |
| ------- | -------------------------------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `error` | `temporal-backend` / `temporal-backend-module-llm` | `Unexpected error in a route` | An unhandled error escaped a core or LLM route handler (`method`, `path`, error). The client receives a generic redacted message; inspect the backend stack trace to diagnose the bug or upstream failure. |
