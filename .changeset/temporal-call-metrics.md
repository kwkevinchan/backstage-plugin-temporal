---
'@kwkevinchan/backstage-plugin-temporal-backend': patch
'@kwkevinchan/backstage-plugin-temporal-backend-module-zigflow': patch
---

The backend records low-cardinality Temporal call, limiter, and definition-read metrics through Backstage's `metricsServiceRef`. Metric failures never change a Temporal call or an HTTP response. The plugin still starts when the host has not registered the metrics service. Tracing stays with OpenTelemetry auto-instrumentation at the app layer; the plugin does not create its own spans.
