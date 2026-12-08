# @kwkevinchan/backstage-plugin-temporal-common

[![npm version](https://img.shields.io/npm/v/@kwkevinchan/backstage-plugin-temporal-common.svg)](https://www.npmjs.com/package/@kwkevinchan/backstage-plugin-temporal-common)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/LICENSE)
[![Socket Badge](https://socket.dev/api/badge/npm/package/@kwkevinchan/backstage-plugin-temporal-common)](https://socket.dev/npm/package/@kwkevinchan/backstage-plugin-temporal-common)

Shared definitions for the unofficial Backstage Temporal plugin:

- `.` (`@kwkevinchan/backstage-plugin-temporal-common`): permissions and
  resource type constants, HTTP API types and path builders, catalog annotation
  constants, `TemporalWorkflow` entity and `spec.approval` helpers, and the
  hybrid `TemporalTemplate` transpiler (`transpileTemporalTemplate`,
  `translateTemplateExpressionsToJq`).
- `./alpha` (`@kwkevinchan/backstage-plugin-temporal-common/alpha`):
  experimental types (LLM calls, Event Groups) and internal helpers shared by
  the packages of this plugin. The internal helpers are not intended for
  external callers and may change without notice.

See the [repository README](https://github.com/kwkevinchan/backstage-plugin-temporal#readme) and
[public interfaces](https://github.com/kwkevinchan/backstage-plugin-temporal/blob/main/docs/public-interfaces.md) for usage.
