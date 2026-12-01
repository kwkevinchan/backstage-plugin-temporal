# Reference

Technical reference for configuring, securing, and operating the Backstage Temporal plugin. Terminology follows the [Glossary](../glossary.md).

| Reference                                           | What it covers                                                                                                                       |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| [Configuration](configuration.md)                   | All `app-config.yaml` keys, authentication, External Storage (`objectUrl`), `TemporalWorkflow` entities, and annotations.            |
| [Permissions and workflow controls](permissions.md) | All 10 permissions, conditional rules, `temporal.control` settings, pause/unpause, and approval notifications.                       |
| [Security](security.md)                             | Threat model, credential boundaries, SSRF/path protections, and safe defaults.                                                       |
| [Screens and features](screens-and-features.md)     | Detailed behavior of the Temporal page, workflow details, model calls, Event Groups, Zigflow definitions, Schedules, and Scaffolder. |
| [Public interfaces](../public-interfaces.md)        | Every npm entry point, extension point, blueprint, HTTP route, and extension example.                                                |
| [Observability](../observability.md)                | Metrics table and OpenTelemetry auto-instrumentation setup.                                                                          |

Back to [Documentation](../README.md).
